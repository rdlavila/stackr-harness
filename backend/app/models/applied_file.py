from __future__ import annotations
from typing import Optional
from sqlmodel import SQLModel, Field
from pydantic import BaseModel
import uuid


class AppliedFileRow(SQLModel, table=True):
    __tablename__ = "applied_files"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    task_id: str = Field(foreign_key="tasks.id", index=True)
    step_id: Optional[str] = Field(default=None, foreign_key="task_steps.id")
    file_path: str          # caminho absoluto no disco
    rel_path: str           # caminho relativo ao workspace_path
    action: str             # "created" | "updated" | "error"
    size_bytes: int = 0
    error_message: Optional[str] = None


class AppliedFile(BaseModel):
    id: str
    task_id: str
    step_id: Optional[str]
    file_path: str
    rel_path: str
    action: str
    size_bytes: int
    error_message: Optional[str]
