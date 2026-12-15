from pydantic import BaseModel, UUID4
from typing import Any, Dict, List, Literal, Optional
from datetime import datetime
from channel_app.logs.enums import LogFlowAuthor, LogStepStatus


class LogStepExceptionRead(BaseModel):
    id: UUID4
    step_id: UUID4
    type: str
    message: Optional[str]
    traceback: Optional[str]
    created_at: datetime


class LogStepRead(BaseModel):
    id: UUID4
    flow_id: UUID4
    step_name: str
    status: LogStepStatus
    start_time: datetime
    end_time: Optional[datetime]
    duration_ms: Optional[int]
    error_message: Optional[str]
    step_metadata: Optional[dict]
    exceptions: List[LogStepExceptionRead] = []


class LogFlowRead(BaseModel):
    id: UUID4
    transaction_id: UUID4
    flow_name: str
    flow_author: LogFlowAuthor
    started_at: datetime
    ended_at: Optional[datetime]
    status: Optional[LogStepStatus]
    s3_key: Optional[str]
    # Rows the marketplace rejected in this run and why (reason -> count).
    failed_rows_count: int = 0
    reasons_summary: Optional[Dict[str, int]] = None


class LogFlowsResponse(BaseModel):
    total: int
    items: list[LogFlowRead]


class LogEntityEventRead(BaseModel):
    """One row a flow sent to (`sent`) or had rejected by (`failed`) the marketplace."""

    id: int
    entity_type: str
    entity_id: str
    step_name: str
    event_kind: Literal["sent", "failed"]
    summary: Optional[Dict[str, Any]] = None
    created_at: datetime


class LogEntityEventsResponse(BaseModel):
    total: int
    items: List[LogEntityEventRead]


class TriggerTaskRequest(BaseModel):
    task_name: str
    params: Dict[str, Any]


class ReportProductResponse(BaseModel):
    pk: int
    name: str
    sku: str
    created_date: datetime
    modified_date: datetime


class ReportMarketplaceProductPrice(BaseModel):
    pk: int
    price: float
    sku: str


class ReportMarketplaceProductStock(BaseModel):
    pk: int
    stock: int
    sku: str


class ReportPriceDifferenceRequest(BaseModel):
    items: List[ReportMarketplaceProductPrice]


class ReportStockDifferenceRequest(BaseModel):
    items: List[ReportMarketplaceProductStock]


class DashboardResponse(BaseModel):
    total_sku: int
    total_sku_on_sale: int
    total_product_stocks: int


class AlarmRead(BaseModel):
    type: Literal["stale", "never_ran", "failing", "rejected_rows"]
    severity: Literal["critical", "warning"]
    flow_name: str
    message: str
    last_run_at: Optional[datetime] = None
    transaction_id: Optional[str] = None
    details: Dict[str, Any] = {}


class AlarmCounts(BaseModel):
    critical: int
    warning: int


class AlarmsResponse(BaseModel):
    items: List[AlarmRead]
    counts: AlarmCounts
    evaluated_at: datetime
