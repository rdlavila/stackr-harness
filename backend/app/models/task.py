from __future__ import annotations
from enum import Enum
from typing import List, Optional
from datetime import datetime
from sqlmodel import SQLModel, Field
from sqlalchemy import Column, Enum as SAEnum
from pydantic import BaseModel
import uuid


class TaskStatus(str, Enum):
    pending   = "pending"
    running   = "running"
    success   = "success"
    failed    = "failed"
    cancelled = "cancelled"
    skipped   = "skipped"
    blocked   = "blocked"


class LogLevel(str, Enum):
    info    = "info"
    success = "success"
    error   = "error"
    warning = "warning"


# ── DB table models ───────────────────────────────────────────

class TaskRow(SQLModel, table=True):
    __tablename__ = "tasks"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    title: str
    workspace_path: Optional[str] = Field(default=None)
    status: TaskStatus = Field(
        default=TaskStatus.pending,
        sa_column=Column("status", SAEnum(TaskStatus, name="task_status", create_type=False)),
    )
    created_at: datetime = Field(default_factory=datetime.now)
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None


class TaskStepRow(SQLModel, table=True):
    __tablename__ = "task_steps"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    task_id: str = Field(foreign_key="tasks.id")
    name: str
    agent: str
    engine: str
    status: TaskStatus = Field(
        default=TaskStatus.pending,
        sa_column=Column("status", SAEnum(TaskStatus, name="task_status", create_type=False)),
    )
    started_at: Optional[str] = None   # formatted time string "HH:MM:SS"
    finished_at: Optional[str] = None
    order: int = Field(default=0, sa_column_kwargs={"name": "order"})


class TaskLogRow(SQLModel, table=True):
    __tablename__ = "task_logs"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    task_id: str = Field(foreign_key="tasks.id")
    step_id: Optional[str] = Field(default=None, foreign_key="task_steps.id")
    level: str = Field(
        default="info",
        sa_column=Column("level", SAEnum("info", "success", "warning", "error", name="log_level", create_type=False)),
    )
    message: str
    time: str = Field(default_factory=lambda: datetime.now().strftime("%H:%M:%S"))
    created_at: datetime = Field(default_factory=datetime.now)


# ── API response models (Pydantic) ────────────────────────────

class LogEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    time: str = Field(default_factory=lambda: datetime.now().strftime("%H:%M:%S"))
    level: str
    message: str
    step_id: Optional[str] = None


class Step(BaseModel):
    id: str
    name: str
    agent: str
    engine: str
    status: TaskStatus
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    logs: List[LogEntry] = []


class Task(BaseModel):
    id: str
    title: str
    workspace_path: Optional[str] = None
    status: TaskStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    steps: List[Step] = []
    logs: List[LogEntry] = []


class CreateTaskRequest(BaseModel):
    title: str
    workspace_path: Optional[str] = None


# ── Step definitions ──────────────────────────────────────────

STEP_DEFINITIONS = [
    {"name": "Planning",       "agent": "planner_agent",       "engine": "Claude", "order": 0},
    {"name": "Architecture",   "agent": "architect_agent",     "engine": "Claude", "order": 1},
    {"name": "Implementation", "agent": "developer_agent",     "engine": "Codex",  "order": 2},
    {"name": "Review",         "agent": "reviewer_agent",      "engine": "Claude", "order": 3},
    {"name": "QA",             "agent": "qa_agent",            "engine": "Codex",  "order": 4},
    {"name": "Documentation",  "agent": "documentation_agent", "engine": "Claude", "order": 5},
]
