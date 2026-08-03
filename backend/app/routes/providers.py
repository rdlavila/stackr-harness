from fastapi import APIRouter, HTTPException, Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import List

from ..db.engine import get_session
from ..models.provider import Provider, ProviderCreate, ProviderUpdate, ProviderHealth
from ..services.health_checker import check_all_providers, check_provider

router = APIRouter(prefix="/providers", tags=["providers"])


@router.get("", response_model=List[Provider])
async def list_providers(session: AsyncSession = Depends(get_session)) -> List[Provider]:
    result = await session.exec(select(Provider))
    return result.all()


@router.get("/{provider_id}", response_model=Provider)
async def get_provider(provider_id: str, session: AsyncSession = Depends(get_session)) -> Provider:
    p = await session.get(Provider, provider_id)
    if not p:
        raise HTTPException(status_code=404, detail="Provider not found")
    return p


@router.post("", response_model=Provider, status_code=201)
async def create_provider(body: ProviderCreate, session: AsyncSession = Depends(get_session)) -> Provider:
    p = Provider(**body.model_dump())
    session.add(p)
    await session.commit()
    await session.refresh(p)
    return p


@router.patch("/{provider_id}", response_model=Provider)
async def update_provider(provider_id: str, body: ProviderUpdate, session: AsyncSession = Depends(get_session)) -> Provider:
    p = await session.get(Provider, provider_id)
    if not p:
        raise HTTPException(status_code=404, detail="Provider not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(p, field, value)
    session.add(p)
    await session.commit()
    await session.refresh(p)
    return p


@router.get("/health/all", response_model=List[ProviderHealth])
async def health_all(session: AsyncSession = Depends(get_session)) -> List[ProviderHealth]:
    return await check_all_providers(session)


@router.get("/{provider_id}/health", response_model=ProviderHealth)
async def health_one(provider_id: str, session: AsyncSession = Depends(get_session)) -> ProviderHealth:
    p = await session.get(Provider, provider_id)
    if not p:
        raise HTTPException(status_code=404, detail="Provider not found")
    return await check_provider(p, session)
