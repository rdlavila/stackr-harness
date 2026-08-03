from __future__ import annotations
from datetime import datetime
from typing import Optional
from sqlmodel import SQLModel, Field
import uuid


class OrchestratorEvent(SQLModel, table=True):
    __tablename__ = "orchestrator_events"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    task_id: str = Field(index=True)
    type: str
    title: str
    message: str
    agent: Optional[str] = None
    engine: Optional[str] = None
    step: Optional[str] = None
    status: str = "info"          # info | success | warning | error | blocked
    reason: Optional[str] = None
    next_action: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
