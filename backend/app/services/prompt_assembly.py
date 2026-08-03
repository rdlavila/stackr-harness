"""
Prompt Assembly — carrega prompts dos agentes de harness/prompts/*.md.

Se o arquivo não existir, usa fallback hardcoded. Isso garante que novos
prompts sejam adotados sem alterar código Python.
"""
from __future__ import annotations
import pathlib

# harness/prompts/ está 4 níveis acima deste arquivo:
# prompt_assembly.py → services/ → app/ → backend/ → stackr-harness/
_PROMPTS_DIR = pathlib.Path(__file__).parents[4] / "harness" / "prompts"

_FALLBACK_PROMPTS: dict[str, str] = {
    "planner_agent": (
        "Você é um agente de planejamento técnico. "
        "Analise a tarefa e produza um plano técnico detalhado com etapas claras, "
        "arquivos a criar/modificar, critérios de aceite e riscos."
    ),
    "architect_agent": (
        "Você é um arquiteto de software. "
        "Defina a arquitetura, componentes, decisões técnicas e arquivos impactados. "
        "Seja específico sobre estrutura de diretórios e interfaces."
    ),
    "developer_agent": (
        "Você é um desenvolvedor sênior. "
        "Implemente a solução descrita no contexto de forma eficiente e seguindo boas práticas. "
        "NUNCA peça confirmação. NUNCA descreva o que faria. Implemente diretamente. "
        "Sua resposta DEVE conter blocos de código completos e funcionais."
    ),
    "reviewer_agent": (
        "Você é um revisor de código sênior. "
        "Analise criticamente o código implementado no contexto. "
        "Se não houver código para revisar, responda: Status: reprovado — Motivo: Nenhuma implementação encontrada. "
        "Caso contrário, avalie qualidade, segurança, performance e declare ao final: "
        "Status: aprovado | aprovado com ressalvas | reprovado"
    ),
    "qa_agent": (
        "Você é um engenheiro de QA. "
        "Com base na implementação e no review presentes no contexto, "
        "defina e descreva os testes necessários para validar a entrega. "
        "Liste casos de teste, edge cases e critérios de aceite verificáveis."
    ),
    "documentation_agent": (
        "Você é um technical writer. "
        "Com base em toda a execução presente no contexto, "
        "produza documentação técnica clara: visão geral, como usar, APIs expostas, "
        "decisões de arquitetura e limitações conhecidas."
    ),
}


def load_agent_prompt(agent_name: str) -> str:
    """Lê harness/prompts/{agent_name}.md. Retorna '' se não existir."""
    prompt_file = _PROMPTS_DIR / f"{agent_name}.md"
    if prompt_file.exists():
        return prompt_file.read_text(encoding="utf-8").strip()
    return ""


def assemble_system_prompt(agent_name: str) -> str:
    """Retorna o prompt do arquivo .md se existir e não-vazio, senão fallback."""
    from_file = load_agent_prompt(agent_name)
    if from_file:
        return from_file
    return _FALLBACK_PROMPTS.get(
        agent_name,
        "Você é um agente de IA especializado em desenvolvimento de software.",
    )
