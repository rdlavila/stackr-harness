from __future__ import annotations
from datetime import datetime
from typing import AsyncIterator

import anthropic

from ...models.task import LogEntry, LogLevel
from .base import BaseRunner
from .mock_runner import MockRunner
from ..prompt_assembly import assemble_system_prompt


class AnthropicRunner(BaseRunner):
    """Runner real para Anthropic Claude — faz chamadas à API."""

    async def run(
        self,
        agent_name: str,
        step_name: str,
        step_id: str,
        task_title: str = "",
        context: str = "",
        **kwargs,
    ) -> AsyncIterator[LogEntry]:
        if not self.provider or not self.provider.api_key:
            yield LogEntry(message="[anthropic] Chave de API não configurada.", level=LogLevel.warning, step_id=step_id)
            mock = MockRunner(model=self.model, provider=self.provider)
            async for entry in mock.run(agent_name, step_name, step_id, task_title=task_title):
                yield entry
            self.input_tokens = mock.input_tokens
            self.output_tokens = mock.output_tokens
            self.duration_ms = mock.duration_ms
            return

        model_id = self.model.api_model_id if self.model else "claude-sonnet-4-6"
        system = assemble_system_prompt(agent_name)

        # Montar mensagem do usuário com contexto acumulado
        user_content = ""
        if context:
            user_content += context + "\n\n---\n\n"
        user_content += f"## Instrução atual\nEtapa: {step_name}\n\nExecute sua função como {agent_name} para esta tarefa."

        yield LogEntry(
            message=f"[anthropic] {self.model.name if self.model else model_id} · iniciando {step_name}...",
            level=LogLevel.info, step_id=step_id,
        )

        start = datetime.now()
        client = anthropic.AsyncAnthropic(api_key=self.provider.api_key)

        accumulated = ""
        try:
            async with client.messages.stream(
                model=model_id,
                max_tokens=4096,
                system=system,
                messages=[{"role": "user", "content": user_content}],
            ) as stream:
                async for text in stream.text_stream:
                    accumulated += text
                    if "\n" in accumulated:
                        lines = accumulated.split("\n")
                        for line in lines[:-1]:
                            line = line.strip()
                            if line:
                                yield LogEntry(message=line, level=LogLevel.info, step_id=step_id)
                        accumulated = lines[-1]

                if accumulated.strip():
                    yield LogEntry(message=accumulated.strip(), level=LogLevel.info, step_id=step_id)

                final = await stream.get_final_message()
                self.input_tokens = final.usage.input_tokens
                self.output_tokens = final.usage.output_tokens

            self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
            yield LogEntry(message=f"[anthropic] {step_name} concluído em {self.duration_ms}ms.", level=LogLevel.success, step_id=step_id)

        except Exception as exc:
            self.failed = True
            self.failure_reason = str(exc)
            self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
            yield LogEntry(message=f"[anthropic] Erro: {exc}", level=LogLevel.error, step_id=step_id)
