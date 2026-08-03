from fastapi import APIRouter, HTTPException, Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func
from typing import List

from ..db.engine import get_session
from ..models.cost import StepCostRow, StepCost, TaskCost, CostSummary
from ..models.task import TaskRow

router = APIRouter(prefix="/costs", tags=["costs"])


def _dt(v) -> str:
    return v.isoformat() if v else ""

async def _build_task_cost(task: TaskRow, session: AsyncSession) -> TaskCost:
    result = await session.exec(select(StepCostRow).where(StepCostRow.task_id == task.id))
    rows = result.all()
    step_costs = [StepCost(**r.model_dump()) for r in rows]
    return TaskCost(
        task_id=task.id,
        task_title=task.title,
        step_costs=step_costs,
        total_input_tokens=sum(s.input_tokens for s in step_costs),
        total_output_tokens=sum(s.output_tokens for s in step_costs),
        total_tokens=sum(s.total_tokens for s in step_costs),
        total_cost_usd=round(sum(s.estimated_cost_usd for s in step_costs), 8),
        started_at=_dt(task.started_at or task.created_at),
        finished_at=_dt(task.finished_at) or None,
    )


@router.get("/summary", response_model=CostSummary)
async def get_summary(session: AsyncSession = Depends(get_session)) -> CostSummary:
    tasks = (await session.exec(select(TaskRow))).all()
    task_costs = [await _build_task_cost(t, session) for t in tasks]

    summary = CostSummary(
        session_total_usd=round(sum(tc.total_cost_usd for tc in task_costs), 8),
        session_total_tokens=sum(tc.total_tokens for tc in task_costs),
        task_costs=task_costs,
    )
    all_costs = (await session.exec(select(StepCostRow))).all()
    for sc in all_costs:
        summary.by_provider[sc.provider_name] = round(
            summary.by_provider.get(sc.provider_name, 0.0) + sc.estimated_cost_usd, 8)
        summary.by_agent[sc.agent_name] = round(
            summary.by_agent.get(sc.agent_name, 0.0) + sc.estimated_cost_usd, 8)
        summary.by_model[sc.model_name] = round(
            summary.by_model.get(sc.model_name, 0.0) + sc.estimated_cost_usd, 8)
    return summary


@router.get("/tasks", response_model=List[TaskCost])
async def list_task_costs(session: AsyncSession = Depends(get_session)) -> List[TaskCost]:
    tasks = (await session.exec(select(TaskRow))).all()
    return [await _build_task_cost(t, session) for t in tasks]


@router.get("/tasks/{task_id}", response_model=TaskCost)
async def get_task_cost(task_id: str, session: AsyncSession = Depends(get_session)) -> TaskCost:
    task = await session.get(TaskRow, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task cost not found")
    return await _build_task_cost(task, session)
