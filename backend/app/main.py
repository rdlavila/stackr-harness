from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlmodel import SQLModel

from . import config
from .db.engine import engine, async_session_factory
from .db.seed import seed_if_empty
from .routes.tasks import router as tasks_router
from .routes.providers import router as providers_router
from .routes.models import router as models_router
from .routes.agent_configs import router as agent_configs_router
from .routes.costs import router as costs_router
from .routes.settings import router as settings_router
from .routes.orchestrator import router as orchestrator_router
from .routes.applied_files import router as applied_files_router

# Import models so SQLModel.metadata knows about them before create_all
from .models import orchestrator_event as _oe_models  # noqa: F401
from .models import applied_file as _af_models  # noqa: F401

_NEW_STATUS_VALUES = ("skipped", "blocked")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. PostgreSQL enum additions
    async with engine.connect() as conn:
        for value in _NEW_STATUS_VALUES:
            await conn.execute(
                text(f"ALTER TYPE task_status ADD VALUE IF NOT EXISTS '{value}'")
            )
        await conn.commit()

    # 2. Non-destructive column additions
    async with engine.connect() as conn:
        await conn.execute(text(
            "ALTER TABLE agent_configs ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE"
        ))
        await conn.execute(text(
            "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS workspace_path TEXT"
        ))
        await conn.execute(text(
            "ALTER TABLE global_settings ADD COLUMN IF NOT EXISTS workspace_root TEXT"
        ))
        await conn.commit()

    # 3. Create orchestrator_events table if not exists
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    # 4. Add orchestrator_events to Supabase Realtime publication
    async with engine.connect() as conn:
        try:
            await conn.execute(text(
                "ALTER PUBLICATION supabase_realtime ADD TABLE orchestrator_events"
            ))
            await conn.commit()
        except Exception:
            await conn.rollback()  # already in publication — safe to ignore

    # 5. Seed + upsert orchestrator_agent
    async with async_session_factory() as session:
        await seed_if_empty(session)
        from sqlmodel import select
        from .models.agent_config import AgentConfig
        existing = await session.get(AgentConfig, "orchestrator_agent")
        if not existing:
            session.add(AgentConfig(
                agent_name="orchestrator_agent",
                provider_id="anthropic",
                model_id="claude-sonnet",
            ))
            await session.commit()
    yield


app = FastAPI(title="Stackr Dev Harness", version="3.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tasks_router)
app.include_router(providers_router)
app.include_router(models_router)
app.include_router(agent_configs_router)
app.include_router(costs_router)
app.include_router(settings_router)
app.include_router(orchestrator_router)
app.include_router(applied_files_router)


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "version": "3.0.0"}
