"""
Orchestrator Log — emite eventos estruturados para a tabela orchestrator_events.

Cada chamada faz commit imediato para que o Supabase Realtime propague o evento
ao frontend em tempo real.
"""
from __future__ import annotations
from typing import Optional

from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.orchestrator_event import OrchestratorEvent


_STEP_ORDER = ["Planning", "Architecture", "Implementation", "Review", "QA", "Documentation"]


async def emit(
    session: AsyncSession,
    task_id: str,
    type: str,
    title: str,
    message: str,
    status: str = "info",
    agent: Optional[str] = None,
    engine: Optional[str] = None,
    step: Optional[str] = None,
    reason: Optional[str] = None,
    next_action: Optional[str] = None,
) -> None:
    session.add(OrchestratorEvent(
        task_id=task_id, type=type, title=title, message=message,
        status=status, agent=agent, engine=engine, step=step,
        reason=reason, next_action=next_action,
    ))
    await session.commit()


def suggest_next_action(step_name: str, failure_reason: str) -> str:
    reason_lower = failure_reason.lower()
    if "validação:" in reason_lower or "validacao:" in reason_lower:
        return (
            f"O agente de {step_name} não produziu output válido. "
            f"Verifique o modelo configurado e reexecute a etapa."
        )
    if "chave de api" in reason_lower or "api key" in reason_lower or "api_key" in reason_lower:
        return f"Configurar a chave de API do provider e reexecutar {step_name}."
    if "model" in reason_lower or "modelo" in reason_lower or "endpoint" in reason_lower:
        return (
            f"Verifique a configuração do modelo/provider do agente de {step_name} "
            f"e reexecute a etapa."
        )
    return f"Corrigir a configuração do provider/modelo e reexecutar {step_name}."


def next_step_name(current_step: str) -> Optional[str]:
    try:
        idx = _STEP_ORDER.index(current_step)
        return _STEP_ORDER[idx + 1] if idx + 1 < len(_STEP_ORDER) else None
    except ValueError:
        return None
