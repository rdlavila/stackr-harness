from __future__ import annotations

import asyncio
from datetime import datetime

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from ..models.task import TaskRow, TaskStatus

_running: dict[str, asyncio.Task] = {}
_skip_auto_start: set[str] = set()


def is_task_running(task_id: str) -> bool:
    task = _running.get(task_id)
    return bool(task and not task.done())


def has_any_running_task() -> bool:
    return any(task and not task.done() for task in _running.values())


def register_running_task(task_id: str, task: asyncio.Task) -> None:
    _running[task_id] = task


def clear_running_task(task_id: str) -> None:
    _running.pop(task_id, None)


def request_skip_auto_start(task_id: str) -> None:
    _skip_auto_start.add(task_id)


def consume_skip_auto_start(task_id: str) -> bool:
    if task_id in _skip_auto_start:
        _skip_auto_start.remove(task_id)
        return True
    return False


async def start_task(task_id: str, session: AsyncSession) -> bool:
    task_row = await session.get(TaskRow, task_id)
    if not task_row or is_task_running(task_id) or has_any_running_task():
        return False

    task_row.status = TaskStatus.running
    task_row.started_at = task_row.started_at or datetime.now()
    session.add(task_row)
    await session.commit()

    from .simulation import run_simulation

    register_running_task(task_id, asyncio.create_task(run_simulation(task_id)))
    return True


async def maybe_start_next_task(session: AsyncSession) -> TaskRow | None:
    if has_any_running_task():
        return None

    result = await session.exec(
        select(TaskRow)
        .where(TaskRow.status == TaskStatus.pending)
        .order_by(TaskRow.created_at.asc())
    )
    for task_row in result.all():
        if is_task_running(task_row.id):
            continue

        task_row.status = TaskStatus.running
        task_row.started_at = task_row.started_at or datetime.now()
        session.add(task_row)
        await session.commit()

        from .simulation import run_simulation

        register_running_task(task_row.id, asyncio.create_task(run_simulation(task_row.id)))
        return task_row

    return None
