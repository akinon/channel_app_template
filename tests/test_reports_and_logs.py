"""Report, log, dashboard and alarm API behaviour."""
from datetime import datetime, timezone

import pytest
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

from channel_app.alarms.config import AlarmConfig
from channel_app.alarms.rules import Alarm
from channel_app.omnitron.exceptions import OmnitronReadError
from channel_app_template.api import database, queries, routes
from conftest import AUTH


def _sql(query) -> str:
    return str(query.statement.compile(dialect=postgresql.dialect()))


# --- empty results / read errors --------------------------------

@pytest.mark.parametrize(
    "method, url, service_attr, body",
    [
        ("get", "/api/reports/not-for-sale-products", "get_not_for_sale_products", None),
        ("post", "/api/reports/differences/price", "get_price_differences_from_products",
         {"items": [{"pk": 1, "price": 1, "sku": "A"}]}),
        ("post", "/api/reports/differences/stock", "get_stock_differences_from_products",
         {"items": [{"pk": 1, "stock": 1, "sku": "A"}]}),
    ],
)
def test_empty_report_is_200_with_empty_list(client, monkeypatch, method, url,
                                             service_attr, body):
    monkeypatch.setattr(routes.ReportService, service_attr,
                        staticmethod(lambda *a, **k: []))
    kwargs = {"json": body} if body is not None else {}
    response = getattr(client, method)(url, headers=AUTH, **kwargs)
    assert response.status_code == 200
    assert response.json() == []


def test_omnitron_read_error_is_502(client, monkeypatch):
    def boom(*args, **kwargs):
        raise OmnitronReadError("GetProductStocksReadOnly: down")

    monkeypatch.setattr(routes.ReportService, "get_not_for_sale_products",
                        staticmethod(boom))
    response = client.get("/api/reports/not-for-sale-products", headers=AUTH)
    assert response.status_code == 502
    assert "Omnitron" in response.json()["detail"]


# --- ordering -------------------------------------------------

def test_flows_are_newest_first():
    sql = _sql(queries.flows_query(Session(), flow_name="Insert"))
    assert "ORDER BY log_flows.started_at DESC" in sql
    assert "log_flows.flow_name ILIKE" in sql


def test_steps_and_exceptions_are_chronological():
    import uuid
    flow_id = uuid.uuid4()
    assert "ORDER BY log_steps.start_time ASC" in _sql(queries.steps_query(Session(), flow_id))
    assert "ORDER BY log_step_exceptions.created_at ASC" in _sql(
        queries.step_exceptions_query(Session(), flow_id)
    )


def test_db_engine_is_created_once(monkeypatch):
    """One engine (and pool) per process, not per request."""
    created = []

    class FakeService:
        def create_engine(self):
            created.append(1)
            return object()

    monkeypatch.setattr(database.services, "DatabaseService", FakeService)
    monkeypatch.setattr(database, "_engine", None)
    for _ in range(3):
        generator = database.get_db()
        next(generator)
        generator.close()
    assert created == [1]


# --- dashboard ----------------------------------------------------------

def test_dashboard_returns_summary_without_limits(client, monkeypatch):
    summary = {"total_sku": 8, "total_sku_on_sale": 7, "total_product_stocks": 8}
    monkeypatch.setattr(routes.DashboardService, "get_summary",
                        staticmethod(lambda: summary))
    response = client.get("/api/dashboard?total_sku_limit=9999", headers=AUTH)
    assert response.status_code == 200
    assert response.json() == summary


# --- alarms -------------------------------------------------------------

EVALUATED_AT = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)


class FakeAlarmService:
    def __init__(self, alarms):
        self.alarms = alarms
        self.sessions = []

    def get_active_alarms(self, session, now=None):
        self.sessions.append(session)
        return self.alarms

    count_by_severity = staticmethod(
        lambda alarms: {
            "critical": sum(a.severity == "critical" for a in alarms),
            "warning": sum(a.severity == "warning" for a in alarms),
        }
    )


def test_alarms_endpoint(client, monkeypatch, fake_db):
    alarms = [
        Alarm(type="failing", severity="critical", flow_name="Insert Products",
              message="The last run of Insert Products failed.",
              last_run_at=EVALUATED_AT, transaction_id="tx-1"),
        Alarm(type="rejected_rows", severity="warning", flow_name="Update Stocks",
              message="2 rows rejected", details={"rejected_count": 2}),
    ]
    service = FakeAlarmService(alarms)
    monkeypatch.setattr(routes, "alarm_service", service)
    monkeypatch.setattr(routes, "OmnitronIntegration",
                        lambda *a, **k: pytest.fail("alarms must not call Omnitron"),
                        raising=False)

    response = client.get("/api/alarms", headers=AUTH)

    assert response.status_code == 200
    body = response.json()
    assert body["counts"] == {"critical": 1, "warning": 1}
    assert [i["type"] for i in body["items"]] == ["failing", "rejected_rows"]
    assert body["items"][0]["transaction_id"] == "tx-1"
    assert body["items"][1]["details"] == {"rejected_count": 2}
    assert "evaluated_at" in body
    assert service.sessions == [fake_db]


def test_alarms_endpoint_empty(client, monkeypatch):
    monkeypatch.setattr(routes, "alarm_service", FakeAlarmService([]))
    body = client.get("/api/alarms", headers=AUTH).json()
    assert body["items"] == []
    assert body["counts"] == {"critical": 0, "warning": 0}


def test_alarms_require_auth(client):
    assert client.get("/api/alarms").status_code == 401


def test_invalid_alarm_config_fails_at_startup(monkeypatch):
    """Bad env stops the app with a clear error."""
    from channel_app.alarms.config import AlarmConfigError
    from channel_app_template.api import alarms as api_alarms

    monkeypatch.setenv("ALARM_STALE_FLOWS", "{not json")
    with pytest.raises(AlarmConfigError, match="ALARM_STALE_FLOWS"):
        api_alarms.build_alarm_service()
    monkeypatch.setenv("ALARM_STALE_FLOWS", '{"Insert Products": 120}')
    assert isinstance(api_alarms.build_alarm_service().config, AlarmConfig)


# --- rejected rows on the log screen ---------------------------------------

class FakeQuery:
    def __init__(self, rows):
        self.rows = rows
        self.offset_value = self.limit_value = None

    def order_by(self, *args):
        return self

    def count(self):
        return len(self.rows)

    def offset(self, value):
        self.offset_value = value
        return self

    def limit(self, value):
        self.limit_value = value
        return self

    def all(self):
        start = self.offset_value or 0
        end = start + self.limit_value if self.limit_value else None
        return self.rows[start:end]


def _flow(**overrides):
    import uuid
    from types import SimpleNamespace
    values = dict(id=uuid.uuid4(), transaction_id=uuid.uuid4(), flow_name="Insert Products",
                  flow_author="System", started_at=EVALUATED_AT, ended_at=EVALUATED_AT,
                  status="SUCCESS", s3_key=None, failed_rows_count=1,
                  reasons_summary={"Barcode invalid": 1})
    values.update(overrides)
    return SimpleNamespace(**values)


def test_flows_include_rejected_row_counts(client, monkeypatch):
    """The flow list shows how many rows the marketplace rejected and why."""
    monkeypatch.setattr(queries, "flows_query", lambda db, **kw: FakeQuery([_flow()]))
    item = client.get("/api/flows", headers=AUTH).json()["items"][0]
    assert item["failed_rows_count"] == 1
    assert item["reasons_summary"] == {"Barcode invalid": 1}


def test_flow_events_lists_rejected_rows(client, monkeypatch):
    from types import SimpleNamespace
    import uuid
    flow_id = uuid.uuid4()
    rows = [SimpleNamespace(id=i, flow_id=flow_id, entity_type="sku", entity_id=f"SKU-{i}",
                            step_name="send_inserted_products", event_kind="failed",
                            summary={"reason": "Barcode invalid"}, created_at=EVALUATED_AT)
            for i in range(1, 4)]
    seen = {}

    def fake_events(db, flow_id_arg, kind):
        seen["args"] = (flow_id_arg, kind)
        return FakeQuery(rows)

    monkeypatch.setattr(queries, "flow_events_query", fake_events)
    body = client.get(f"/api/flows/{flow_id}/events?limit=2&offset=1", headers=AUTH).json()
    assert seen["args"] == (flow_id, "failed")
    assert body["total"] == 3
    assert [i["entity_id"] for i in body["items"]] == ["SKU-2", "SKU-3"]
    assert body["items"][0]["summary"] == {"reason": "Barcode invalid"}
    assert body["items"][0]["step_name"] == "send_inserted_products"


@pytest.mark.parametrize("query", ["kind=bogus", "limit=251", "limit=0", "offset=-1"])
def test_flow_events_validates_query(client, query):
    import uuid
    assert client.get(f"/api/flows/{uuid.uuid4()}/events?{query}",
                      headers=AUTH).status_code == 422


def test_flow_events_query_filters_and_orders():
    import uuid
    sql = _sql(queries.flow_events_query(Session(), uuid.uuid4(), "failed"))
    assert "log_entity_events.flow_id = " in sql
    assert "log_entity_events.event_kind = " in sql
    assert "ORDER BY log_entity_events.id ASC" in sql
