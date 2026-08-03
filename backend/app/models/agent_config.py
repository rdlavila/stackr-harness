from __future__ import annotations
from typing import Optional
from sqlmodel import SQLModel, Field


class AgentConfig(SQLModel, table=True):
    __tablename__ = "agent_configs"

    agent_name: str = Field(primary_key=True)
    provider_id: str = Field(foreign_key="providers.id")
    model_id: str = Field(foreign_key="ai_models.id")
    temperature: float = 0.7
    max_tokens: Optional[int] = None
    system_prompt: Optional[str] = None
    enabled: bool = True


class AgentConfigCreate(SQLModel):
    agent_name: str
    provider_id: str
    model_id: str
    temperature: float = 0.7
    max_tokens: Optional[int] = None
    system_prompt: Optional[str] = None
    enabled: bool = True


class AgentConfigUpdate(SQLModel):
    provider_id: Optional[str] = None
    model_id: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    system_prompt: Optional[str] = None
    enabled: Optional[bool] = None
