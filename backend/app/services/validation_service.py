"""
Validation Service — valida semanticamente o output de cada step do agente.

Detecta "falhas polidas": o agente retornou HTTP 200 mas produziu texto descritivo
em vez de entregável real (e.g. Implementation descreveu o que faria, não fez).
"""
from __future__ import annotations

# Frases que indicam que o agente está pedindo confirmação em vez de executar
_EVASION_PT = [
    "quer que eu", "gostaria de", "quer que eu detalhe",
    "posso ajudar", "devo implementar", "devo criar",
    "quer que eu implemente", "gostaria que eu",
]
_EVASION_EN = [
    "shall i", "would you like", "should i implement",
    "do you want me to", "want me to detail",
]

# Frases que indicam que o Review não recebeu código
_NO_CODE_REVIEW = [
    "não há código", "no code to review", "nada para revisar",
    "nenhum código", "preciso receber", "sem código",
    "nenhuma implementação", "no implementation",
]

# Padrões que indicam código real no output
_CODE_SIGNALS = [
    "```",
    "def ", "class ", "const ", "function ", "import ",
    "file:", "# file", "// file",
]


def _has_evasion(text: str) -> bool:
    lower = text.lower()
    return any(p in lower for p in _EVASION_PT + _EVASION_EN)


def _has_code(text: str) -> bool:
    lower = text.lower()
    return any(p in lower for p in _CODE_SIGNALS)


def _has_no_code_review_signal(text: str) -> bool:
    lower = text.lower()
    return any(p in lower for p in _NO_CODE_REVIEW)


def validate_output(step_name: str, output_text: str) -> tuple[bool, str]:
    """
    Retorna (is_valid, failure_reason).
    failure_reason é '' quando is_valid=True.
    """
    text = output_text.strip()

    if step_name == "Implementation":
        if _has_evasion(text):
            return False, "Agente pediu confirmação em vez de implementar"
        if not _has_code(text):
            return False, "Nenhum código encontrado no output (sem blocos ```, def, class, const, etc.)"
        return True, ""

    if step_name == "Review":
        if _has_no_code_review_signal(text):
            return False, "Review executou sem código para revisar"
        if len(text) < 50:
            return False, "Output do Review muito curto para ser válido"
        return True, ""

    if step_name in ("Planning", "Architecture"):
        if len(text) < 200:
            return False, f"Output de {step_name} muito curto (< 200 chars)"
        return True, ""

    if step_name in ("QA", "Documentation"):
        if len(text) < 100:
            return False, f"Output de {step_name} muito curto (< 100 chars)"
        return True, ""

    # Step desconhecido — não bloquear
    return True, ""


def extract_approval_status(step_name: str, output_text: str) -> str | None:
    """
    Para steps Review e QA: extrai status de aprovação do texto.
    Retorna "approved" | "approved_with_warnings" | "rejected" | None.
    Ordem importa: verificar compound antes de simples.
    """
    if step_name not in ("Review", "QA"):
        return None

    lower = output_text.lower()

    if any(p in lower for p in ("aprovado com ressalvas", "approved with warnings", "approved_with_warnings")):
        return "approved_with_warnings"

    if any(p in lower for p in ("reprovado", "rejected", "não aprovado", "not approved")):
        return "rejected"

    if any(p in lower for p in ("aprovado", "approved", "lgtm", "looks good")):
        return "approved"

    return None
