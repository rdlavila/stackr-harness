"""Interface base para todos os runners de agentes."""
from __future__ import annotations
from abc import ABC, abstractmethod
from typing import AsyncIterator, Optional

from ...models.task import LogEntry
from ...models.ai_model import AIModel
from ...models.provider import Provider


class BaseRunner(ABC):
    """
    Contrato que todos os runners devem implementar.

    Após a chamada a `run()`, os atributos `input_tokens`, `output_tokens`
    e `duration_ms` ficam disponíveis para cálculo de custo.
    """

    input_tokens: int = 0
    output_tokens: int = 0
    duration_ms: int = 0
    failed: bool = False
    failure_reason: str = ""

    def __init__(
        self,
        model: Optional[AIModel] = None,
        provider: Optional[Provider] = None,
    ) -> None:
        self.model = model
        self.provider = provider
        self.input_tokens = 0
        self.output_tokens = 0
        self.duration_ms = 0
        self.failed = False
        self.failure_reason = ""

    @abstractmethod
    async def run(
        self,
        agent_name: str,
        step_name: str,
        step_id: str,
        task_title: str = "",
        context: str = "",
        **kwargs,
    ) -> AsyncIterator[LogEntry]:
        """Executa o agente e gera LogEntries em streaming."""
        ...

    def calculate_cost_usd(self) -> float:
        """Calcula custo estimado com base nos tokens consumidos e na tabela do modelo."""
        if not self.model:
            return 0.0
        input_cost = (self.input_tokens / 1_000_000) * self.model.input_cost_per_1m
        output_cost = (self.output_tokens / 1_000_000) * self.model.output_cost_per_1m
        return round(input_cost + output_cost, 8)
