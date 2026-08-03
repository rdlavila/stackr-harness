"""
Seed inicial — roda apenas se as tabelas estiverem vazias.
Chaves de API são gerenciadas exclusivamente pelo banco de dados (via UI).
"""
from __future__ import annotations
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select

from ..models.provider import Provider, ProviderType
from ..models.ai_model import AIModel
from ..models.agent_config import AgentConfig


_PROVIDERS = [
    Provider(id="anthropic",  name="Anthropic",  provider_type=ProviderType.anthropic,
             base_url="https://api.anthropic.com"),
    Provider(id="openai",     name="OpenAI",     provider_type=ProviderType.openai,
             base_url="https://api.openai.com"),
    Provider(id="google",     name="Google",     provider_type=ProviderType.google,
             base_url="https://generativelanguage.googleapis.com"),
    Provider(id="openrouter", name="OpenRouter", provider_type=ProviderType.openrouter,
             base_url="https://openrouter.ai/api"),
    Provider(id="ollama",     name="Ollama",     provider_type=ProviderType.ollama,
             base_url="http://localhost:11434"),
    Provider(id="lm_studio",  name="LM Studio",  provider_type=ProviderType.lm_studio,
             base_url="http://localhost:1234"),
]

_MODELS = [
    AIModel(id="claude-opus",   name="Claude Opus 4",     provider_id="anthropic",
            api_model_id="claude-opus-4-8",           supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=15.0,  output_cost_per_1m=75.0,  max_tokens=32_000, context_window=200_000),
    AIModel(id="claude-sonnet", name="Claude Sonnet 4.6", provider_id="anthropic",
            api_model_id="claude-sonnet-4-6",         supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=3.0,   output_cost_per_1m=15.0,  max_tokens=16_000, context_window=200_000),
    AIModel(id="claude-haiku",  name="Claude Haiku 4.5",  provider_id="anthropic",
            api_model_id="claude-haiku-4-5-20251001", supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=0.80,  output_cost_per_1m=4.0,   max_tokens=8_192,  context_window=200_000),
    AIModel(id="gpt-4o",        name="GPT-4o",            provider_id="openai",
            api_model_id="gpt-4o",           supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=2.50,  output_cost_per_1m=10.0,  max_tokens=16_384, context_window=128_000),
    AIModel(id="gpt-4o-mini",   name="GPT-4o Mini",       provider_id="openai",
            api_model_id="gpt-4o-mini",      supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=0.15,  output_cost_per_1m=0.60,  max_tokens=16_384, context_window=128_000),
    AIModel(id="codex-mini",    name="Codex Mini Latest",  provider_id="openai",
            api_model_id="codex-mini-latest", supports_tool_calling=True,
            input_cost_per_1m=1.50,  output_cost_per_1m=6.0,   max_tokens=100_000, context_window=200_000),
    AIModel(id="gemini-2-5-pro", name="Gemini 2.5 Pro",   provider_id="google",
            api_model_id="gemini-2.5-pro",   supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=1.25,  output_cost_per_1m=10.0,  max_tokens=65_536,  context_window=1_000_000),
    AIModel(id="gemini-flash",   name="Gemini 2.0 Flash",  provider_id="google",
            api_model_id="gemini-2.0-flash", supports_vision=True, supports_tool_calling=True,
            input_cost_per_1m=0.075, output_cost_per_1m=0.30,  max_tokens=8_192,   context_window=1_000_000),
    AIModel(id="llama-3-1-openrouter", name="Llama 3.1 405B (OpenRouter)", provider_id="openrouter",
            api_model_id="meta-llama/llama-3.1-405b-instruct", supports_tool_calling=True,
            input_cost_per_1m=2.70,  output_cost_per_1m=2.70,  max_tokens=32_768, context_window=131_072),
    AIModel(id="llama-3-2-ollama",      name="Llama 3.2 (Ollama)",       provider_id="ollama",
            api_model_id="llama3.2",           supports_tool_calling=True,
            input_cost_per_1m=0.0,   output_cost_per_1m=0.0,   max_tokens=8_192,  context_window=131_072),
    AIModel(id="qwen-2-5-coder-ollama", name="Qwen 2.5 Coder (Ollama)",  provider_id="ollama",
            api_model_id="qwen2.5-coder:32b", supports_tool_calling=True,
            input_cost_per_1m=0.0,   output_cost_per_1m=0.0,   max_tokens=32_768, context_window=131_072),
    AIModel(id="deepseek-r1-ollama",    name="DeepSeek-R1 (Ollama)",     provider_id="ollama",
            api_model_id="deepseek-r1",        supports_tool_calling=False,
            input_cost_per_1m=0.0,   output_cost_per_1m=0.0,   max_tokens=32_768, context_window=65_536),
]

_AGENT_CONFIGS = [
    AgentConfig(agent_name="orchestrator_agent",  provider_id="anthropic", model_id="claude-sonnet"),
    AgentConfig(agent_name="planner_agent",       provider_id="anthropic", model_id="claude-sonnet"),
    AgentConfig(agent_name="architect_agent",     provider_id="anthropic", model_id="claude-opus"),
    AgentConfig(agent_name="developer_agent",     provider_id="openai",    model_id="gpt-4o"),
    AgentConfig(agent_name="reviewer_agent",      provider_id="anthropic", model_id="claude-sonnet"),
    AgentConfig(agent_name="qa_agent",            provider_id="openai",    model_id="gpt-4o-mini"),
    AgentConfig(agent_name="documentation_agent", provider_id="anthropic", model_id="claude-haiku"),
]


async def seed_if_empty(session: AsyncSession) -> None:
    existing = await session.exec(select(Provider))
    if existing.first():
        return

    for p in _PROVIDERS:
        session.add(p)
    await session.flush()

    for m in _MODELS:
        session.add(m)
    await session.flush()

    for a in _AGENT_CONFIGS:
        session.add(a)

    await session.commit()
