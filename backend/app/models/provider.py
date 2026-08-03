from __future__ import annotations
from enum import Enum
from typing import Optional
from datetime import datetime
from sqlmodel import SQLModel, Field
from sqlalchemy import Column, Enum as SAEnum
import uuid


class ProviderType(str, Enum):
    anthropic  = "anthropic"
    openai     = "openai"
    google     = "google"
    openrouter = "openrouter"
    ollama     = "ollama"
    lm_studio  = "lm_studio"
    custom     = "custom"


class ProviderStatus(str, Enum):
    online               = "online"
    offline              = "offline"
    rate_limited         = "rate_limited"
    authentication_error = "authentication_error"
    unknown              = "unknown"


class Provider(SQLModel, table=True):
    __tablename__ = "providers"

    id: str = Field(primary_key=True, default_factory=lambda: str(uuid.uuid4()))
    name: str
    provider_type: ProviderType = Field(
        sa_column=Column("provider_type", SAEnum(ProviderType, name="provider_type", create_type=False))
    )
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    active: bool = True
    status: ProviderStatus = Field(
        default=ProviderStatus.unknown,
        sa_column=Column("status", SAEnum(ProviderStatus, name="provider_status", create_type=False)),
    )
    last_checked_at: Optional[datetime] = None
    latency_ms: Optional[int] = None


class ProviderCreate(SQLModel):
    name: str
    provider_type: ProviderType
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    active: bool = True


class ProviderUpdate(SQLModel):
    name: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    active: Optional[bool] = None


class ProviderHealth(SQLModel):
    provider_id: str
    provider_name: str
    status: ProviderStatus
    latency_ms: Optional[int] = None
    checked_at: str
    message: Optional[str] = None
