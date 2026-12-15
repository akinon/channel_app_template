"""Log queries used by the API: flows newest first, steps and exceptions in order."""
from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Query, Session

from channel_app.database import models


def flows_query(
    db: Session,
    transaction_id: Optional[UUID] = None,
    flow_name: Optional[str] = None,
    flow_author: Optional[str] = None,
    status: Optional[str] = None,
) -> Query:
    """Filtered flows, newest first."""
    query = db.query(models.LogFlowModel)
    if transaction_id:
        query = query.filter(models.LogFlowModel.transaction_id == transaction_id)
    if flow_name:
        query = query.filter(models.LogFlowModel.flow_name.ilike(f"%{flow_name}%"))
    if flow_author:
        query = query.filter(models.LogFlowModel.flow_author == flow_author)
    if status:
        query = query.filter(models.LogFlowModel.status == status)
    return query.order_by(
        models.LogFlowModel.started_at.desc(), models.LogFlowModel.id.desc()
    )


def steps_query(db: Session, flow_id: UUID) -> Query:
    """Steps of a flow in execution order."""
    return (
        db.query(models.LogStepModel)
        .filter(models.LogStepModel.flow_id == flow_id)
        .order_by(models.LogStepModel.start_time.asc())
    )


def step_exceptions_query(db: Session, step_id: UUID) -> Query:
    """Exceptions of a step in the order they were raised."""
    return (
        db.query(models.LogStepExceptionModel)
        .filter(models.LogStepExceptionModel.step_id == step_id)
        .order_by(models.LogStepExceptionModel.created_at.asc())
    )


def flow_events_query(db: Session, flow_id: UUID, kind: str) -> Query:
    """Entity events (sent / rejected rows) of a flow in the order recorded."""
    return (
        db.query(models.LogEntityEventModel)
        .filter(
            models.LogEntityEventModel.flow_id == flow_id,
            models.LogEntityEventModel.event_kind == kind,
        )
        .order_by(models.LogEntityEventModel.id.asc())
    )
