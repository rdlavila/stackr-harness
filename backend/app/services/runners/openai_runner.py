from __future__ import annotations
from datetime import datetime
from typing import AsyncIterator

from openai import AsyncOpenAI

from ...models.task import LogEntry, LogLevel
from .base import BaseRunner
from .mock_runner import MockRunner
from ..prompt_assembly import assemble_system_prompt

_RESPONSES_API_KEYWORDS = ("codex",)


def _uses_responses_api(model_id: str) -> bool:
    lower = model_id.lower()
    return any(kw in lower for kw in _RESPONSES_API_KEYWORDS)


def _flush_buffer(text: str, buf: list[str]) -> tuple[list[str], str]:
    buf[0] += text
    if "\n" not in buf[0]:
        return [], buf[0]
    parts = buf[0].split("\n")
    buf[0] = parts[-1]
    return [p.strip() for p in parts[:-1] if p.strip()], buf[0]


class OpenAIRunner(BaseRunner):
    """Runner real para OpenAI — usa Chat Completions ou Responses API conforme o modelo."""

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
            yield LogEntry(message="[openai] Chave de API não configurada.", level=LogLevel.warning, step_id=step_id)
            mock = MockRunner(model=self.model, provider=self.provider)
            async for entry in mock.run(agent_name, step_name, step_id, task_title=task_title):
                yield entry
            self.input_tokens = mock.input_tokens
            self.output_tokens = mock.output_tokens
            self.duration_ms = mock.duration_ms
            return

        model_id = self.model.api_model_id if self.model else "gpt-4o-mini"
        system = assemble_system_prompt(agent_name)

        user_msg = ""
        if context:
            user_msg += context + "\n\n---\n\n"
        user_msg += f"## Instrução atual\nEtapa: {step_name}\n\nExecute sua função como {agent_name}."

        yield LogEntry(
            message=f"[openai] {self.model.name if self.model else model_id} · iniciando {step_name}...",
            level=LogLevel.info, step_id=step_id,
        )

        start = datetime.now()
        client = AsyncOpenAI(api_key=self.provider.api_key)

        try:
            if _uses_responses_api(model_id):
                async for entry in self._run_responses_api(client, model_id, system, user_msg, step_id):
                    yield entry
            else:
                async for entry in self._stream_chat_completions(client, model_id, system, user_msg, step_id):
                    yield entry

            self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
            yield LogEntry(
                message=f"[openai] {step_name} concluído em {self.duration_ms}ms.",
                level=LogLevel.success, step_id=step_id,
            )

        except Exception as exc:
            self.failed = True
            self.failure_reason = str(exc)
            self.duration_ms = int((datetime.now() - start).total_seconds() * 1000)
            yield LogEntry(message=f"[openai] Erro: {exc}", level=LogLevel.error, step_id=step_id)

    async def _stream_chat_completions(
        self, client: AsyncOpenAI, model_id: str, system: str, user_msg: str, step_id: str
    ) -> AsyncIterator[LogEntry]:
        buf = [""]
        stream = await client.chat.completions.create(
            model=model_id,
            max_tokens=4096,
            stream=True,
            stream_options={"include_usage": True},
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_msg},
            ],
        )
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                lines, buf[0] = _flush_buffer(chunk.choices[0].delta.content, buf)
                for line in lines:
                    yield LogEntry(message=line, level=LogLevel.info, step_id=step_id)
            if chunk.usage:
                self.input_tokens = chunk.usage.prompt_tokens
                self.output_tokens = chunk.usage.completion_tokens

        if buf[0].strip():
            yield LogEntry(message=buf[0].strip(), level=LogLevel.info, step_id=step_id)

    async def _run_responses_api(
        self, client: AsyncOpenAI, model_id: str, system: str, user_msg: str, step_id: str
    ) -> AsyncIterator[LogEntry]:
        # Responses API (Codex/o-series): usa chamada não-streaming para evitar
        # edge cases do SDK — AsyncResponseStream.text_stream não existe e
        # get_final_response() falha quando response.completed não é emitido.
        # Response.output_text é uma property estável e testada no SDK.
        response = await client.responses.create(
            model=model_id,
            instructions=system,
            input=user_msg,
            max_output_tokens=4096,
            timeout=120,
        )

        text = response.output_text or ""
        for line in text.splitlines():
            stripped = line.strip()
            if stripped:
                yield LogEntry(message=stripped, level=LogLevel.info, step_id=step_id)

        if response.usage:
            self.input_tokens = response.usage.input_tokens
            self.output_tokens = response.usage.output_tokens
