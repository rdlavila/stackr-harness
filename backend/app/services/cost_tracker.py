from __future__ import annotations
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.cost import StepCostRow
from .model_router import get_agent_config, get_model, get_provider


async def record_step_cost(
    task_id: str,
    step_id: str,
    agent_name: str,
    input_tokens: int,
    output_tokens: int,
    duration_ms: int,
    session: AsyncSession,
) -> StepCostRow:
    cfg     = await get_agent_config(agent_name, session)
    model   = await get_model(cfg.model_id, session) if cfg else None
    provider = await get_provider(cfg.provider_id, session) if cfg else None

    in_cost  = (input_tokens  / 1_000_000) * (model.input_cost_per_1m  if model else 0.0)
    out_cost = (output_tokens / 1_000_000) * (model.output_cost_per_1m if model else 0.0)

    row = StepCostRow(
        task_id=task_id,
        step_id=step_id,
        agent_name=agent_name,
        provider_name=provider.name if provider else "—",
        model_name=model.name if model else "—",
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        total_tokens=input_tokens + output_tokens,
        estimated_cost_usd=round(in_cost + out_cost, 8),
        duration_ms=duration_ms,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row
