from __future__ import annotations
from typing import List
from fastapi import APIRouter, Depends
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.engine import get_session
from ..models.applied_file import AppliedFileRow, AppliedFile

router = APIRouter(prefix="/tasks", tags=["applied-files"])


@router.get("/{task_id}/applied-files", response_model=List[AppliedFile])
async def list_applied_files(
    task_id: str,
    session: AsyncSession = Depends(get_session),
) -> List[AppliedFile]:
    result = await session.exec(
        select(AppliedFileRow)
        .where(AppliedFileRow.task_id == task_id)
        .order_by(AppliedFileRow.rel_path)
    )
    rows = result.all()
    return [
        AppliedFile(
            id=r.id, task_id=r.task_id, step_id=r.step_id,
            file_path=r.file_path, rel_path=r.rel_path,
            action=r.action, size_bytes=r.size_bytes,
            error_message=r.error_message,
        )
        for r in rows
    ]
