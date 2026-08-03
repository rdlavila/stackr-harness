from __future__ import annotations
import asyncio
import random
from datetime import datetime
from typing import AsyncIterator, Optional

from ...models.task import LogEntry, LogLevel
from ...models.ai_model import AIModel
from ...models.provider import Provider
from .base import BaseRunner

_MOCK_LOGS: dict[str, list[tuple[str, LogLevel]]] = {
    "Planning": [
        ("Analisando requisitos do projeto...", LogLevel.info),
        ("Mapeando dependências e restrições...", LogLevel.info),
        ("Criando plano técnico detalhado...", LogLevel.info),
        ("Validando escopo com critérios de aceite...", LogLevel.info),
        ("Plano técnico finalizado com sucesso.", LogLevel.success),
    ],
    "Architecture": [
        ("Definindo arquitetura de componentes...", LogLevel.info),
        ("Gerando diagrama de dependências...", LogLevel.info),
        ("Validando padrões arquiteturais...", LogLevel.info),
        ("Avaliando trade-offs de design...", LogLevel.info),
        ("Arquitetura definida e aprovada.", LogLevel.success),
    ],
    "Implementation": [
        ("Inicializando estrutura de arquivos...", LogLevel.info),
        ("Gerando código base dos módulos...", LogLevel.info),
        ("Integrando dependências externas...", LogLevel.info),
        ("Aplicando padrões de qualidade...", LogLevel.info),
        ("Implementação concluída com sucesso.", LogLevel.success),
    ],
    "Review": [
        ("Analisando qualidade do código...", LogLevel.info),
        ("Verificando padrões e convenções...", LogLevel.info),
        ("Identificando melhorias potenciais...", LogLevel.warning),
        ("Aplicando sugestões de refatoração...", LogLevel.info),
        ("Revisão aprovada sem bloqueadores.", LogLevel.success),
    ],
    "QA": [
        ("Executando suite de testes unitários...", LogLevel.info),
        ("Executando testes de integração...", LogLevel.info),
        ("Verificando cobertura de código...", LogLevel.info),
        ("Validando edge cases críticos...", LogLevel.info),
        ("Todos os testes passaram. ✓", LogLevel.success),
    ],
    "Documentation": [
        ("Gerando documentação técnica...", LogLevel.info),
        ("Atualizando changelog e API docs...", LogLevel.info),
        ("Gerando exemplos de uso...", LogLevel.info),
        ("Revisando clareza e completude...", LogLevel.info),
        ("Documentação publicada com sucesso.", LogLevel.success),
    ],
}

_DEFAULT_LOGS: list[tuple[str, LogLevel]] = [
    ("Processando etapa...", LogLevel.info),
    ("Etapa concluída.", LogLevel.success),
]

# Tokens simulados por tipo de etapa (min_in, max_in, min_out, max_out)
_MOCK_TOKENS: dict[str, tuple[int, int, int, int]] = {
    "Planning":       (600, 1200, 400, 800),
    "Architecture":   (800, 1600, 600, 1200),
    "Implementation": (1000, 2000, 800, 2000),
    "Review":         (700, 1400, 500, 1000),
    "QA":             (600, 1200, 400, 800),
    "Documentation":  (500, 1000, 400, 800),
}


class MockRunner(BaseRunner):
    """Execução simulada — sem processos externos. Fallback padrão seguro."""

    DELAY_PER_LOG: float = 0.65

    def __init__(self, model: Optional[AIModel] = None, provider: Optional[Provider] = None) -> None:
        super().__init__(model=model, provider=provider)

    async def run(
        self,
        agent_name: str,
        step_name: str,
        step_id: str,
        task_title: str = "",
        context: str = "",
        **_kwargs,
    ) -> AsyncIterator[LogEntry]:
        start = datetime.now()
        model_tag = f" [{self.model.name}]" if self.model else ""
        yield LogEntry(
            message=f"[mock{model_tag}] Iniciando simulação de {agent_name}...",
            level=LogLevel.info,
            step_id=step_id,
        )

        lines = _MOCK_LOGS.get(step_name, _DEFAULT_LOGS)
        for message, level in lines:
            await asyncio.sleep(self.DELAY_PER_LOG)
            yield LogEntry(message=message, level=level, step_id=step_id)

        # Simular consumo de tokens
        tok = _MOCK_TOKENS.get(step_name, (400, 800, 300, 600))
        self.input_tokens = random.randint(tok[0], tok[1])
        self.output_tokens = random.randint(tok[2], tok[3])
        self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
