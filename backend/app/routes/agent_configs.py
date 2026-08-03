from fastapi import APIRouter, HTTPException, Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import List

from ..db.engine import get_session
from ..models.agent_config import AgentConfig, AgentConfigCreate, AgentConfigUpdate
from ..services.model_router import resolve_display_info

router = APIRouter(prefix="/agent-configs", tags=["agent-configs"])


@router.get("", response_model=List[AgentConfig])
async def list_configs(session: AsyncSession = Depends(get_session)) -> List[AgentConfig]:
    result = await session.exec(select(AgentConfig))
    return result.all()


@router.get("/{agent_name}", response_model=AgentConfig)
async def get_config(agent_name: str, session: AsyncSession = Depends(get_session)) -> AgentConfig:
    c = await session.get(AgentConfig, agent_name)
    if not c:
        raise HTTPException(status_code=404, detail="Agent config not found")
    return c


@router.post("", response_model=AgentConfig, status_code=201)
async def create_config(body: AgentConfigCreate, session: AsyncSession = Depends(get_session)) -> AgentConfig:
    existing = await session.get(AgentConfig, body.agent_name)
    if existing:
        raise HTTPException(status_code=409, detail="Agent config already exists")
    c = AgentConfig(**body.model_dump())
    session.add(c)
    await session.commit()
    await session.refresh(c)
    return c


@router.patch("/{agent_name}", response_model=AgentConfig)
async def update_config(agent_name: str, body: AgentConfigUpdate, session: AsyncSession = Depends(get_session)) -> AgentConfig:
    c = await session.get(AgentConfig, agent_name)
    if not c:
        raise HTTPException(status_code=404, detail="Agent config not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(c, field, value)
    session.add(c)
    await session.commit()
    await session.refresh(c)
    return c


@router.delete("/{agent_name}", status_code=204)
async def delete_config(agent_name: str, session: AsyncSession = Depends(get_session)) -> None:
    c = await session.get(AgentConfig, agent_name)
    if not c:
        raise HTTPException(status_code=404, detail="Agent config not found")
    await session.delete(c)
    await session.commit()


@router.get("/{agent_name}/info")
async def agent_info(agent_name: str, session: AsyncSession = Depends(get_session)) -> dict:
    return await resolve_display_info(agent_name, session)
