"""OpenRouterRunner — stub para OpenRouter (acesso unificado a múltiplos modelos)."""
from __future__ import annotations
from datetime import datetime
from typing import AsyncIterator

from ...models.task import LogEntry, LogLevel
from .base import BaseRunner
from .mock_runner import MockRunner


class OpenRouterRunner(BaseRunner):
    async def run(self, agent_name: str, step_name: str, step_id: str,
                  task_title: str = "", context: str = "", **kwargs) -> AsyncIterator[LogEntry]:
        model_name = self.model.name if self.model else "?"
        yield LogEntry(message=f"[openrouter] OpenRouter · {model_name} — stub. Usando mock.", level=LogLevel.warning, step_id=step_id)
        start = datetime.now()
        mock = MockRunner(model=self.model, provider=self.provider)
        async for entry in mock.run(agent_name, step_name, step_id, task_title=task_title):
            yield entry
        self.input_tokens = mock.input_tokens
        self.output_tokens = mock.output_tokens
        self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
