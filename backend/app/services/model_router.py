from __future__ import annotations
from typing import Optional

from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.ai_model import AIModel
from ..models.provider import Provider, ProviderType
from ..models.agent_config import AgentConfig
from .runners.base import BaseRunner
from .runners.mock_runner import MockRunner
from .runners.anthropic_runner import AnthropicRunner
from .runners.openai_runner import OpenAIRunner
from .runners.google_runner import GoogleRunner
from .runners.openrouter_runner import OpenRouterRunner
from .runners.ollama_runner import OllamaRunner

_RUNNER_MAP: dict[ProviderType, type[BaseRunner]] = {
    ProviderType.anthropic:  AnthropicRunner,
    ProviderType.openai:     OpenAIRunner,
    ProviderType.google:     GoogleRunner,
    ProviderType.openrouter: OpenRouterRunner,
    ProviderType.ollama:     OllamaRunner,
    ProviderType.lm_studio:  OllamaRunner,
    ProviderType.custom:     MockRunner,
}


async def get_agent_config(agent_name: str, session: AsyncSession) -> Optional[AgentConfig]:
    return await session.get(AgentConfig, agent_name)


async def get_model(model_id: str, session: AsyncSession) -> Optional[AIModel]:
    return await session.get(AIModel, model_id)


async def get_provider(provider_id: str, session: AsyncSession) -> Optional[Provider]:
    return await session.get(Provider, provider_id)


async def build_runner(agent_name: str, session: AsyncSession) -> BaseRunner:
    """Sempre tenta executar com o runner real do provider configurado.
    Cai em MockRunner apenas se não houver provider, modelo ou chave de API."""
    cfg = await get_agent_config(agent_name, session)
    if not cfg:
        return MockRunner()

    model = await get_model(cfg.model_id, session)
    if not model:
        return MockRunner()

    provider = await get_provider(cfg.provider_id, session)
    if not provider:
        return MockRunner(model=model)

    runner_cls = _RUNNER_MAP.get(provider.provider_type, MockRunner)
    return runner_cls(model=model, provider=provider)


async def resolve_display_info(agent_name: str, session: AsyncSession) -> dict:
    cfg = await get_agent_config(agent_name, session)
    model = await get_model(cfg.model_id, session) if cfg else None
    provider = await get_provider(cfg.provider_id, session) if cfg else None
    return {
        "agent": agent_name,
        "provider": provider.name if provider else "—",
        "model": model.name if model else "—",
    }
