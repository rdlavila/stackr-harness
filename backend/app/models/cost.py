from __future__ import annotations
from typing import Dict, List, Optional
from sqlmodel import SQLModel, Field
from pydantic import BaseModel
import uuid


class StepCostRow(SQLModel, table=True):
    __tablename__ = "step_costs"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    task_id: str = Field(foreign_key="tasks.id")
    step_id: Optional[str] = Field(default=None, foreign_key="task_steps.id")
    agent_name: str
    provider_name: str
    model_name: str
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0
    duration_ms: int = 0


# ── API response models (Pydantic) ────────────────────────────

class StepCost(BaseModel):
    id: str
    task_id: str
    step_id: Optional[str]
    agent_name: str
    provider_name: str
    model_name: str
    input_tokens: int
    output_tokens: int
    total_tokens: int
    estimated_cost_usd: float
    duration_ms: int


class TaskCost(BaseModel):
    task_id: str
    task_title: str
    step_costs: List[StepCost] = []
    total_input_tokens: int = 0
    total_output_tokens: int = 0
    total_tokens: int = 0
    total_cost_usd: float = 0.0
    started_at: str = ""
    finished_at: Optional[str] = None


class CostSummary(BaseModel):
    session_total_usd: float = 0.0
    session_total_tokens: int = 0
    by_provider: Dict[str, float] = {}
    by_agent: Dict[str, float] = {}
    by_model: Dict[str, float] = {}
    task_costs: List[TaskCost] = []


class GlobalSettings(SQLModel, table=True):
    __tablename__ = "global_settings"

    id: int = Field(primary_key=True, default=1)
    workspace_root: Optional[str] = Field(default=None)
