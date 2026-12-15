from dataclasses import asdict
from datetime import datetime, timezone
from typing import List, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from omnisdk.omnitron.models import Product
from sqlalchemy.orm import Session

from channel_app.database import models
from channel_app.reports.services import DashboardService, ReportService
from channel_app_template.api import queries, schemas
from channel_app_template.api.alarms import build_alarm_service
from channel_app_template.api.database import get_db
from channel_app_template.api.enums import ExportType
from channel_app_template.api.exports import (
    ExportNotFound,
    InvalidExportPath,
    read_export,
    save_export,
)
from channel_app_template.api.helpers import (
    get_task_info_list,
    get_task_map,
    get_task_status,
)
from channel_app_template.api.pagination import PaginationParams
from channel_app_template.celery_app import app as celery_app

router = APIRouter()

# Built at import time so an invalid ALARM_* env stops the app at startup.
alarm_service = build_alarm_service()

# Routes that block on Omnitron or the DB are plain `def`: FastAPI runs them
# in a thread pool instead of blocking the event loop.


@router.get("/flows", response_model=schemas.LogFlowsResponse)
def get_flows(
    transaction_id: Optional[UUID] = Query(None),
    flow_name: Optional[str] = Query(None),
    flow_author: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    pagination: PaginationParams = Depends(),
    db: Session = Depends(get_db),
):
    query = queries.flows_query(
        db,
        transaction_id=transaction_id,
        flow_name=flow_name,
        flow_author=flow_author,
        status=status,
    )
    total = query.order_by(None).count()
    flows = query.offset(pagination.offset).limit(pagination.limit).all()
    return {"total": total, "items": flows}


@router.get("/flows/{flow_id}", response_model=schemas.LogFlowRead)
def get_flow(flow_id: UUID, db: Session = Depends(get_db)):
    flow = db.get(models.LogFlowModel, flow_id)
    if flow is None:
        raise HTTPException(status_code=404, detail="Flow not found")
    return flow


@router.get("/flows/{flow_id}/steps", response_model=List[schemas.LogStepRead])
def get_flow_steps(flow_id: UUID, db: Session = Depends(get_db)):
    return queries.steps_query(db, flow_id).all()


@router.get("/flows/{flow_id}/events", response_model=schemas.LogEntityEventsResponse)
def get_flow_events(
    flow_id: UUID,
    kind: Literal["failed", "sent"] = Query("failed"),
    # 250 matches the largest page size the frontend table offers.
    limit: int = Query(20, ge=1, le=250),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    query = queries.flow_events_query(db, flow_id, kind)
    total = query.order_by(None).count()
    return {"total": total, "items": query.offset(offset).limit(limit).all()}


@router.get(
    "/steps/{step_id}/exceptions", response_model=List[schemas.LogStepExceptionRead]
)
def get_step_exceptions(step_id: UUID, db: Session = Depends(get_db)):
    return queries.step_exceptions_query(db, step_id).all()


@router.get("/task-list")
async def list_registered_task():
    return get_task_info_list()


@router.post("/trigger-task")
async def trigger_task(request: schemas.TriggerTaskRequest):
    task_map = get_task_map()

    task_func = task_map.get(request.task_name)
    if not task_func:
        raise HTTPException(status_code=400, detail="Unknown task name")

    try:
        task = task_func.delay(**request.params)
    except TypeError as e:
        raise HTTPException(status_code=400, detail=f"Parameter mismatch: {str(e)}")

    return {"task_id": task.id, "status": "queued"}


@router.get("/task-status/{task_id}")
def task_status(task_id: str):
    return get_task_status(task_id)


@router.get(
    "/reports/not-for-sale-products", response_model=List[schemas.ReportProductResponse]
)
def get_product_report(limit: int = Query(10, ge=1, le=100)):
    # An empty report is a valid answer: 200 with [].
    return ReportService.get_not_for_sale_products(limit=limit)


def _export_or_list(products, export_type: ExportType, export: bool, async_export: bool):
    if not export:
        return products
    if async_export:
        # Use the template's Celery app explicitly: this route runs in a worker
        # thread where Celery's thread-local current_app is the default (amqp)
        # app. Send the enum by name: Celery's JSON turns an IntEnum into an int.
        task_result = celery_app.send_task(
            "export_differences_to_csv", args=(products, export_type.name)
        )
        return get_task_status(task_result.id)
    return {"file_path": save_export(export_type, products)}


@router.post("/reports/differences/price")
def get_price_difference_report(
    request: schemas.ReportPriceDifferenceRequest,
    export: Optional[bool] = Query(False),
    async_export: Optional[bool] = Query(False),
):
    marketplace_products = [
        Product(pk=product.pk, price=product.price, sku=product.sku)
        for product in request.items
    ]
    products = ReportService.get_price_differences_from_products(marketplace_products)
    return _export_or_list(products, ExportType.PRICE, export, async_export)


@router.post("/reports/differences/stock")
def get_stock_difference_report(
    request: schemas.ReportStockDifferenceRequest,
    export: Optional[bool] = Query(False),
    async_export: Optional[bool] = Query(False),
):
    marketplace_products = [
        Product(pk=product.pk, stock=product.stock, sku=product.sku)
        for product in request.items
    ]
    products = ReportService.get_stock_differences_from_products(marketplace_products)
    return _export_or_list(products, ExportType.STOCK, export, async_export)


@router.get("/exports/{export_type}/{filename:path}")
def download_export(export_type: str, filename: str):
    try:
        content = read_export(export_type, filename)
    except InvalidExportPath:
        raise HTTPException(status_code=400, detail="Invalid export path")
    except ExportNotFound:
        raise HTTPException(status_code=404, detail="Export not found")
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/dashboard", response_model=schemas.DashboardResponse)
def dashboard():
    return DashboardService.get_summary()


@router.get("/alarms", response_model=schemas.AlarmsResponse)
def get_alarms(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    alarms = alarm_service.get_active_alarms(db, now=now)
    return {
        "items": [asdict(alarm) for alarm in alarms],
        "counts": alarm_service.count_by_severity(alarms),
        "evaluated_at": now,
    }
