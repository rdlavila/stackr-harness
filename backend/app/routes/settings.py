from __future__ import annotations
import os
import pathlib
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.engine import get_session
from ..models.cost import GlobalSettings

router = APIRouter(prefix="/settings", tags=["settings"])


class UpdateSettingsRequest(BaseModel):
    workspace_root: Optional[str] = None
    per_task_limit_usd: Optional[float] = None
    daily_limit_usd: Optional[float] = None
    monthly_limit_usd: Optional[float] = None
    default_timeout_seconds: Optional[int] = None
    alert_on_provider_down: Optional[bool] = None
    alert_on_cost_threshold: Optional[bool] = None


class WorkspaceDir(BaseModel):
    name: str
    path: str


class CreateDirRequest(BaseModel):
    name: str


@router.get("", response_model=GlobalSettings)
async def get_settings(session: AsyncSession = Depends(get_session)) -> GlobalSettings:
    result = await session.exec(select(GlobalSettings))
    return result.one()


@router.patch("", response_model=GlobalSettings)
async def update_settings(
    body: UpdateSettingsRequest,
    session: AsyncSession = Depends(get_session),
) -> GlobalSettings:
    result = await session.exec(select(GlobalSettings))
    settings = result.one()

    for field, value in body.model_dump(exclude_none=True).items():
        setattr(settings, field, value)

    session.add(settings)
    await session.commit()
    await session.refresh(settings)
    return settings


@router.get("/workspace/dirs", response_model=List[WorkspaceDir])
async def list_workspace_dirs(session: AsyncSession = Depends(get_session)) -> List[WorkspaceDir]:
    result = await session.exec(select(GlobalSettings))
    settings = result.one()

    if not settings.workspace_root:
        return []

    root = pathlib.Path(settings.workspace_root).expanduser()
    if not root.exists() or not root.is_dir():
        raise HTTPException(status_code=400, detail=f"workspace_root não existe ou não é um diretório: {settings.workspace_root}")

    dirs = sorted(
        [WorkspaceDir(name=p.name, path=str(p)) for p in root.iterdir() if p.is_dir() and not p.name.startswith(".")],
        key=lambda d: d.name.lower(),
    )
    return dirs


@router.post("/workspace/dirs", response_model=WorkspaceDir, status_code=201)
async def create_workspace_dir(
    body: CreateDirRequest,
    session: AsyncSession = Depends(get_session),
) -> WorkspaceDir:
    result = await session.exec(select(GlobalSettings))
    settings = result.one()

    if not settings.workspace_root:
        raise HTTPException(status_code=400, detail="workspace_root não configurado")

    name = body.name.strip()
    if not name or "/" in name or "\\" in name or name in (".", ".."):
        raise HTTPException(status_code=422, detail="Nome de pasta inválido")

    root = pathlib.Path(settings.workspace_root).expanduser()
    new_dir = root / name
    if new_dir.exists():
        raise HTTPException(status_code=409, detail=f"Pasta '{name}' já existe")

    new_dir.mkdir(parents=True)
    return WorkspaceDir(name=name, path=str(new_dir))
