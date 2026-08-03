"""
HealthChecker — verifica disponibilidade dos providers.
Providers locais (Ollama, LM Studio): testa conexão TCP.
Providers cloud: valida presença da chave de API.
"""
from __future__ import annotations
import asyncio
from datetime import datetime
from urllib.parse import urlparse
from typing import List, Optional

from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select

from ..models.provider import Provider, ProviderType, ProviderStatus, ProviderHealth

_LOCAL_PROVIDERS  = {ProviderType.ollama, ProviderType.lm_studio}
_REQUIRES_KEY     = {ProviderType.anthropic, ProviderType.openai, ProviderType.google, ProviderType.openrouter}


async def _tcp_reachable(host: str, port: int, timeout: float = 2.0) -> tuple[bool, Optional[int]]:
    t0 = datetime.now()
    try:
        _, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout=timeout)
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass
        return True, int((datetime.now() - t0).total_seconds() * 1000)
    except Exception:
        return False, None


async def _compute_health(provider: Provider) -> ProviderHealth:
    """Computa o status do provider sem tocar no banco."""
    checked_at = datetime.now().isoformat()

    if provider.provider_type in _LOCAL_PROVIDERS:
        url = provider.base_url or ""
        parsed = urlparse(url)
        host = parsed.hostname or "localhost"
        port = parsed.port or (11434 if provider.provider_type == ProviderType.ollama else 1234)
        reachable, latency_ms = await _tcp_reachable(host, port)
        return ProviderHealth(
            provider_id=provider.id, provider_name=provider.name,
            status=ProviderStatus.online if reachable else ProviderStatus.offline,
            latency_ms=latency_ms, checked_at=checked_at,
            message=f"Porta {port} {'aberta' if reachable else 'fechada'} em {host}",
        )

    if provider.provider_type in _REQUIRES_KEY:
        if not provider.api_key:
            return ProviderHealth(
                provider_id=provider.id, provider_name=provider.name,
                status=ProviderStatus.authentication_error,
                checked_at=checked_at, message="Chave de API não configurada.",
            )
        return ProviderHealth(
            provider_id=provider.id, provider_name=provider.name,
            status=ProviderStatus.online,
            checked_at=checked_at, message="Chave de API configurada.",
        )

    return ProviderHealth(
        provider_id=provider.id, provider_name=provider.name,
        status=ProviderStatus.unknown,
        checked_at=checked_at, message="Provider customizado — verifique manualmente.",
    )


async def check_provider(provider: Provider, session: AsyncSession) -> ProviderHealth:
    health = await _compute_health(provider)
    provider.status = health.status
    provider.last_checked_at = datetime.now()
    provider.latency_ms = health.latency_ms
    session.add(provider)
    await session.commit()
    return health


async def check_all_providers(session: AsyncSession) -> List[ProviderHealth]:
    result = await session.exec(select(Provider))
    providers = result.all()

    # Gather apenas as verificações de rede (sem DB) em paralelo
    healths = list(await asyncio.gather(*[_compute_health(p) for p in providers]))

    # Persistir resultados sequencialmente na mesma sessão
    now = datetime.now()
    for provider, health in zip(providers, healths):
        provider.status = health.status
        provider.last_checked_at = now
        provider.latency_ms = health.latency_ms
        session.add(provider)
    await session.commit()

    return healths
