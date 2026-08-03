from __future__ import annotations
import asyncio
from datetime import datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import delete as sa_delete
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select

from ..db.engine import get_session
from ..models.task import (
    Task, TaskRow, TaskStepRow, TaskLogRow, TaskStatus,
    CreateTaskRequest, Step, LogEntry, STEP_DEFINITIONS,
)
from ..services.task_queue import start_task as queue_start_task, request_skip_auto_start

router = APIRouter(prefix="/tasks", tags=["tasks"])


async def _build_task_response(task_row: TaskRow, session: AsyncSession) -> Task:
    steps_result = await session.exec(
        select(TaskStepRow).where(TaskStepRow.task_id == task_row.id).order_by(TaskStepRow.order)
    )
    step_rows = steps_result.all()

    logs_result = await session.exec(
        select(TaskLogRow).where(TaskLogRow.task_id == task_row.id).order_by(TaskLogRow.created_at)
    )
    log_rows = logs_result.all()

    logs_by_step: Dict[str, List[LogEntry]] = {}
    all_logs: List[LogEntry] = []
    for lr in log_rows:
        entry = LogEntry(id=lr.id, time=lr.time, level=lr.level, message=lr.message, step_id=lr.step_id)
        all_logs.append(entry)
        if lr.step_id:
            logs_by_step.setdefault(lr.step_id, []).append(entry)

    steps = [
        Step(
            id=sr.id, name=sr.name, agent=sr.agent, engine=sr.engine,
            status=sr.status, started_at=sr.started_at, finished_at=sr.finished_at,
            logs=logs_by_step.get(sr.id, []),
        )
        for sr in step_rows
    ]

    def _dt(v) -> Optional[str]:
        return v.isoformat() if v else None

    return Task(
        id=task_row.id, title=task_row.title, workspace_path=task_row.workspace_path,
        status=task_row.status,
        created_at=task_row.created_at.isoformat(),
        started_at=_dt(task_row.started_at),
        finished_at=_dt(task_row.finished_at),
        steps=steps, logs=all_logs,
    )


@router.post("", response_model=Task, status_code=201)
async def create_task(body: CreateTaskRequest, session: AsyncSession = Depends(get_session)) -> Task:
    task_row = TaskRow(title=body.title, workspace_path=body.workspace_path)
    session.add(task_row)
    await session.flush()

    for defn in STEP_DEFINITIONS:
        session.add(TaskStepRow(task_id=task_row.id, **defn))

    await session.commit()
    await session.refresh(task_row)
    return await _build_task_response(task_row, session)


@router.get("", response_model=List[Task])
async def list_tasks(session: AsyncSession = Depends(get_session)) -> List[Task]:
    result = await session.exec(select(TaskRow).order_by(TaskRow.created_at.asc()))
    return [await _build_task_response(t, session) for t in result.all()]


@router.get("/{task_id}", response_model=Task)
async def get_task(task_id: str, session: AsyncSession = Depends(get_session)) -> Task:
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")
    return await _build_task_response(task_row, session)


@router.post("/{task_id}/start", response_model=Task)
async def start_task(task_id: str, session: AsyncSession = Depends(get_session)) -> Task:
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")
    started = await queue_start_task(task_id, session)
    if not started:
        if task_row.status == TaskStatus.running:
            raise HTTPException(status_code=409, detail="Task is already running")
        raise HTTPException(status_code=409, detail="Another task is already running")
    return await _build_task_response(task_row, session)


@router.post("/{task_id}/cancel", response_model=Task)
async def cancel_task(task_id: str, session: AsyncSession = Depends(get_session)) -> Task:
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")
    from ..services.task_queue import _running
    bg = _running.get(task_id)
    if bg and not bg.done():
        request_skip_auto_start(task_id)
        bg.cancel()
        try:
            await bg
        except asyncio.CancelledError:
            pass
    elif task_row.status == TaskStatus.running:
        task_row.status = TaskStatus.cancelled
        task_row.finished_at = datetime.now()
        session.add(task_row)
        await session.commit()
    await session.refresh(task_row)
    return await _build_task_response(task_row, session)


@router.delete("/{task_id}", response_model=dict)
async def delete_task(task_id: str, session: AsyncSession = Depends(get_session)) -> dict:
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")
    if task_row.status == TaskStatus.running:
        raise HTTPException(status_code=409, detail="Cancel and stop the task before deleting it")

    await session.exec(sa_delete(TaskLogRow).where(TaskLogRow.task_id == task_id))
    await session.exec(sa_delete(TaskStepRow).where(TaskStepRow.task_id == task_id))
    await session.exec(sa_delete(TaskRow).where(TaskRow.id == task_id))
    await session.commit()
    return {"deleted": True, "task_id": task_id}


@router.post("/{task_id}/restart", response_model=Task)
async def restart_task(task_id: str, session: AsyncSession = Depends(get_session)) -> Task:
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")
    from ..services.task_queue import _running
    bg = _running.get(task_id)
    if bg and not bg.done():
        request_skip_auto_start(task_id)
        bg.cancel()
        try:
            await bg
        except asyncio.CancelledError:
            pass

    # Delete old steps (cascades to logs) and reset task
    steps = (await session.exec(select(TaskStepRow).where(TaskStepRow.task_id == task_id))).all()
    for s in steps:
        await session.delete(s)

    task_row.status = TaskStatus.pending
    task_row.started_at = None
    task_row.finished_at = None
    session.add(task_row)
    await session.flush()

    for defn in STEP_DEFINITIONS:
        session.add(TaskStepRow(task_id=task_id, **defn))

    await session.commit()
    await session.refresh(task_row)

    await queue_start_task(task_id, session)
    return await _build_task_response(task_row, session)


@router.post("/{task_id}/retry-from/{step_name}", response_model=Task)
async def retry_from_step(
    task_id: str, step_name: str, session: AsyncSession = Depends(get_session)
) -> Task:
    """Reexecuta a partir de um step específico, preservando os steps anteriores bem-sucedidos."""
    task_row = await session.get(TaskRow, task_id)
    if not task_row:
        raise HTTPException(status_code=404, detail="Task not found")

    # Cancelar execução em curso se houver
    from ..services.task_queue import _running
    bg = _running.get(task_id)
    if bg and not bg.done():
        request_skip_auto_start(task_id)
        bg.cancel()
        try:
            await bg
        except asyncio.CancelledError:
            pass

    # Buscar steps em ordem
    steps_result = await session.exec(
        select(TaskStepRow)
        .where(TaskStepRow.task_id == task_id)
        .order_by(TaskStepRow.order)
    )
    steps = steps_result.all()

    # Encontrar índice do step alvo
    target_idx = next((i for i, s in enumerate(steps) if s.name == step_name), None)
    if target_idx is None:
        raise HTTPException(status_code=404, detail=f"Step '{step_name}' not found in task")

    # Resetar step alvo e todos os posteriores
    for step in steps[target_idx:]:
        await session.exec(sa_delete(TaskLogRow).where(TaskLogRow.step_id == step.id))
        step.status = TaskStatus.pending
        step.started_at = None
        step.finished_at = None
        session.add(step)

    # Resetar task
    task_row.status = TaskStatus.pending
    task_row.finished_at = None
    session.add(task_row)
    await session.commit()
    await session.refresh(task_row)

    await queue_start_task(task_id, session)
    return await _build_task_response(task_row, session)
