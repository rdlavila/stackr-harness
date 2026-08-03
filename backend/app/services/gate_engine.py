"""
Gate engine — decide se uma etapa pode executar com base no resultado das anteriores.

Regra principal: qualquer etapa que falhou bloqueia todas as subsequentes.
Etapas bloqueadas são marcadas como 'skipped' com o motivo registrado em log.
"""
from __future__ import annotations
from dataclasses import dataclass

_STEP_ORDER = [
    "Planning",
    "Architecture",
    "Implementation",
    "Review",
    "QA",
    "Documentation",
]


@dataclass
class GateDecision:
    allowed: bool
    reason: str  # mensagem de log — vazia se allowed=True


def evaluate_gate(step_name: str, step_results: dict[str, dict]) -> GateDecision:
    """
    Avalia se step_name pode executar.

    step_results: {nome_etapa: {"failed": bool, "failure_reason": str}}

    Retorna GateDecision(allowed=False) se qualquer etapa anterior falhou.
    """
    try:
        current_idx = _STEP_ORDER.index(step_name)
    except ValueError:
        return GateDecision(allowed=True, reason="")

    for prev_name, result in step_results.items():
        try:
            prev_idx = _STEP_ORDER.index(prev_name)
        except ValueError:
            continue

        if prev_idx < current_idx and result.get("failed"):
            reason = result.get("failure_reason") or "erro desconhecido"
            return GateDecision(
                allowed=False,
                reason=f"[gate] {step_name} bloqueado: {prev_name} falhou — {reason}",
            )

    return GateDecision(allowed=True, reason="")


def evaluate_gate_with_artifacts(
    step_name: str,
    step_results: dict[str, dict],
    artifacts: dict,  # dict[str, StepArtifact] — tipagem genérica para evitar import circular
) -> GateDecision:
    """
    Gate semântico: verifica falhas de API (via step_results) E falhas de
    validação de output (via artifacts.failed ou artifacts.approval_status).

    Regras adicionais além do gate básico:
    - Qualquer artifact anterior com failed=True bloqueia o step atual
    - QA: bloqueado se Review tiver approval_status="rejected"
    """
    # Regra 1: gate básico por falha de API
    basic = evaluate_gate(step_name, step_results)
    if not basic.allowed:
        return basic

    try:
        current_idx = _STEP_ORDER.index(step_name)
    except ValueError:
        return GateDecision(allowed=True, reason="")

    # Regra 2: qualquer artifact anterior com failed=True bloqueia
    for prev_name, artifact in artifacts.items():
        try:
            prev_idx = _STEP_ORDER.index(prev_name)
        except ValueError:
            continue
        if prev_idx < current_idx and getattr(artifact, "failed", False):
            reason = getattr(artifact, "failure_reason", "") or "saída inválida"
            return GateDecision(
                allowed=False,
                reason=f"[gate] {step_name} bloqueado: {prev_name} produziu output inválido — {reason}",
            )

    # Regra 3: QA bloqueado se Review reprovou
    if step_name == "QA":
        review_artifact = artifacts.get("Review")
        if review_artifact and getattr(review_artifact, "approval_status", None) == "rejected":
            return GateDecision(
                allowed=False,
                reason="[gate] QA bloqueado: Review reprovou a implementação",
            )

    return GateDecision(allowed=True, reason="")
