from __future__ import annotations
from typing import Optional
from sqlmodel import SQLModel, Field
import uuid


class AIModel(SQLModel, table=True):
    __tablename__ = "ai_models"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    name: str
    provider_id: str = Field(foreign_key="providers.id")
    api_model_id: str
    supports_vision: bool = False
    supports_tool_calling: bool = False
    supports_streaming: bool = True
    input_cost_per_1m: float = 0.0
    output_cost_per_1m: float = 0.0
    max_tokens: int = 4096
    context_window: int = 128_000
    active: bool = True


class AIModelCreate(SQLModel):
    name: str
    provider_id: str
    api_model_id: str
    supports_vision: bool = False
    supports_tool_calling: bool = False
    supports_streaming: bool = True
    input_cost_per_1m: float = 0.0
    output_cost_per_1m: float = 0.0
    max_tokens: int = 4096
    context_window: int = 128_000
    active: bool = True


class AIModelUpdate(SQLModel):
    name: Optional[str] = None
    provider_id: Optional[str] = None
    api_model_id: Optional[str] = None
    active: Optional[bool] = None
    supports_vision: Optional[bool] = None
    supports_tool_calling: Optional[bool] = None
    supports_streaming: Optional[bool] = None
    input_cost_per_1m: Optional[float] = None
    output_cost_per_1m: Optional[float] = None
    max_tokens: Optional[int] = None
    context_window: Optional[int] = None
