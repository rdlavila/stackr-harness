from fastapi import APIRouter, Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import List

from ..db.engine import get_session
from ..models.orchestrator_event import OrchestratorEvent

router = APIRouter(prefix="/orchestrator-events", tags=["orchestrator"])


@router.get("", response_model=List[OrchestratorEvent])
async def list_events(
    task_id: str,
    session: AsyncSession = Depends(get_session),
) -> List[OrchestratorEvent]:
    result = await session.exec(
        select(OrchestratorEvent)
        .where(OrchestratorEvent.task_id == task_id)
        .order_by(OrchestratorEvent.created_at)
    )
    return result.all()
