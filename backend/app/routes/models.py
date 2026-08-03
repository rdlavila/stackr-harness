from fastapi import APIRouter, HTTPException, Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import List

from ..db.engine import get_session
from ..models.ai_model import AIModel, AIModelCreate, AIModelUpdate

router = APIRouter(prefix="/ai-models", tags=["models"])


@router.get("", response_model=List[AIModel])
async def list_models(session: AsyncSession = Depends(get_session)) -> List[AIModel]:
    result = await session.exec(select(AIModel))
    return result.all()


@router.get("/{model_id}", response_model=AIModel)
async def get_model(model_id: str, session: AsyncSession = Depends(get_session)) -> AIModel:
    m = await session.get(AIModel, model_id)
    if not m:
        raise HTTPException(status_code=404, detail="Model not found")
    return m


@router.post("", response_model=AIModel, status_code=201)
async def create_model(body: AIModelCreate, session: AsyncSession = Depends(get_session)) -> AIModel:
    m = AIModel(**body.model_dump())
    session.add(m)
    await session.commit()
    await session.refresh(m)
    return m


@router.patch("/{model_id}", response_model=AIModel)
async def update_model(model_id: str, body: AIModelUpdate, session: AsyncSession = Depends(get_session)) -> AIModel:
    m = await session.get(AIModel, model_id)
    if not m:
        raise HTTPException(status_code=404, detail="Model not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(m, field, value)
    session.add(m)
    await session.commit()
    await session.refresh(m)
    return m


@router.delete("/{model_id}", status_code=204)
async def delete_model(model_id: str, session: AsyncSession = Depends(get_session)) -> None:
    m = await session.get(AIModel, model_id)
    if not m:
        raise HTTPException(status_code=404, detail="Model not found")
    await session.delete(m)
    await session.commit()
