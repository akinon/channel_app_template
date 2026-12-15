"""CSV export: shared storage, authenticated download, async task by type name."""
import csv
import io
from datetime import datetime
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from starlette.routing import Mount

from channel_app_template.api import exports, helpers, routes
from channel_app_template.api.enums import ExportType
from channel_app_template.api.main import app
from channel_app_template.app import tasks
from conftest import AUTH

PRICE_ROWS = [
    {
        "product_pk": 1,
        "product_sku": "SKU-1",
        "price_difference": Decimal("8.99"),
        "updated_at": "2026-12-14T09:00:00Z",
    }
]


def _csv(content: bytes):
    return list(csv.reader(io.StringIO(content.decode("utf-8"))))


@pytest.mark.parametrize(
    "value, expected",
    [("PRICE", ExportType.PRICE), ("stock", ExportType.STOCK),
     (ExportType.PRICE, ExportType.PRICE), (2, ExportType.PRICE)],
)
def test_export_type_is_parsed_from_name(value, expected):
    """The task receives the name; ints stay accepted for queued jobs."""
    assert exports.parse_export_type(value) is expected


@pytest.mark.parametrize("value", ["BOGUS", 99, None, ""])
def test_unknown_export_type_has_a_clear_error(value):
    with pytest.raises(ValueError, match="export type"):
        exports.parse_export_type(value)


def test_save_export_writes_to_shared_storage(storage_path):
    path = exports.save_export(ExportType.PRICE, PRICE_ROWS,
                               now=datetime(2026, 12, 14, 12, 12, 48))
    assert path.startswith("/api/exports/price/price_differences_20261214_121248_")
    assert path.endswith(".csv")
    stored = list((storage_path / "exports" / "price").glob("*.csv"))
    assert len(stored) == 1
    rows = _csv(stored[0].read_bytes())
    assert rows[0] == ["Product PK", "Product SKU", "Price Difference", "Updated At"]
    assert rows[1] == ["1", "SKU-1", "8.99", "2026-12-14T09:00:00Z"]


def test_task_returns_download_path_and_accepts_name(storage_path, monkeypatch):
    """The async result carries file_path for the frontend."""
    monkeypatch.setattr(tasks, "LogService", MagicMock())
    result = tasks.export_differences_to_csv.run(PRICE_ROWS, "PRICE")
    assert result["file_path"].startswith("/api/exports/price/")


def test_download_route_serves_the_stored_file(client):
    """Sync export and download share storage and route."""
    path = exports.save_export(ExportType.STOCK, [
        {"product_pk": 1, "product_sku": "S", "stock_difference": 3, "updated_at": "x"}
    ])
    response = client.get(path, headers=AUTH)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"]
    assert _csv(response.content)[1] == ["1", "S", "3", "x"]


@pytest.mark.parametrize(
    "url, status",
    [
        ("/api/exports/price/missing_differences_20261214_121248_deadbeef.csv", 400),
        ("/api/exports/price/price_differences_20261214_121248_deadbeef.csv", 404),
        ("/api/exports/other/price_differences_20261214_121248_deadbeef.csv", 400),
        ("/api/exports/price/..%2F..%2Fsecrets.csv", 400),
        ("/api/exports/price/%2Fetc%2Fpasswd", 400),
        ("/api/exports/price/price_differences_20261214_121248_deadbeef.txt", 400),
    ],
)
def test_download_rejects_bad_paths(client, url, status):
    assert client.get(url, headers=AUTH).status_code == status


def test_download_requires_auth(client):
    path = exports.save_export(ExportType.PRICE, PRICE_ROWS)
    assert client.get(path).status_code == 401


def test_no_static_files_mount():
    """The API no longer needs an api/exports directory to start."""
    assert not [r for r in app.routes if isinstance(r, Mount)]


def test_sync_export_returns_download_path(client, monkeypatch):
    monkeypatch.setattr(
        routes.ReportService, "get_price_differences_from_products",
        staticmethod(lambda products: PRICE_ROWS),
    )
    body = {"items": [{"pk": 1, "price": 1, "sku": "SKU-1"}]}
    response = client.post("/api/reports/differences/price?export=true",
                           json=body, headers=AUTH)
    assert response.status_code == 200
    path = response.json()["file_path"]
    assert path.startswith("/api/exports/price/")
    assert client.get(path, headers=AUTH).status_code == 200


def test_async_export_sends_the_type_by_name(client, monkeypatch):
    """Sent through the template's Celery app explicitly: sync routes run
    in a worker thread where Celery's thread-local current_app is the default
    (amqp) app, so a shared_task proxy would publish to the wrong broker."""
    monkeypatch.setattr(
        routes.ReportService, "get_stock_differences_from_products",
        staticmethod(lambda products: [{"product_pk": 1}]),
    )
    send_task = MagicMock(return_value=MagicMock(id="task-1"))
    monkeypatch.setattr(routes.celery_app, "send_task", send_task)
    monkeypatch.setattr(routes, "get_task_status", lambda task_id: {"task_id": task_id})
    body = {"items": [{"pk": 1, "stock": 1, "sku": "S"}]}
    response = client.post(
        "/api/reports/differences/stock?export=true&async_export=true",
        json=body, headers=AUTH,
    )
    assert response.json() == {"task_id": "task-1"}
    send_task.assert_called_once_with(
        "export_differences_to_csv", args=([{"product_pk": 1}], "STOCK")
    )


def test_internal_tasks_are_hidden_from_trigger(monkeypatch):
    fake_tasks = {"celery.chord": object(), "fetch_orders": object(),
                  "export_differences_to_csv": object()}
    monkeypatch.setattr(helpers.app, "tasks", fake_tasks)
    assert set(helpers.get_task_map()) == {"fetch_orders"}
