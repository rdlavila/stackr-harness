from __future__ import annotations
import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend/ root (parent of app/)
load_dotenv(Path(__file__).parent.parent / ".env", override=False)

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://postgres:postgres@127.0.0.1:54322/postgres",
)

# ---------------------------------------------------------------------------
# CLI commands — names only, never full paths constructed from user input.
# Validated against ALLOWED_COMMANDS whitelist before any subprocess call.
# ---------------------------------------------------------------------------
CLAUDE_CLI_COMMAND: str = os.getenv("CLAUDE_CLI_COMMAND", "claude")
CODEX_CLI_COMMAND: str = os.getenv("CODEX_CLI_COMMAND", "codex")

# Seconds before a real subprocess is killed (prevents runaway processes)
AGENT_TIMEOUT_SECONDS: int = int(os.getenv("AGENT_TIMEOUT_SECONDS", "120"))

# Map each agent name → CLI command key
AGENT_COMMAND_MAP: dict[str, str] = {
    "planner_agent": CLAUDE_CLI_COMMAND,
    "architect_agent": CLAUDE_CLI_COMMAND,
    "developer_agent": CODEX_CLI_COMMAND,
    "reviewer_agent": CLAUDE_CLI_COMMAND,
    "qa_agent": CODEX_CLI_COMMAND,
    "documentation_agent": CLAUDE_CLI_COMMAND,
}


# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
CORS_ALLOWED_ORIGINS: list[str] = os.getenv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
).split(",")

# ---------------------------------------------------------------------------
# CLI flags — flags passadas ao executável por nome de comando.
# Codex e outros CLIs não aceitam --print; lista vazia = sem flags extras.
# ---------------------------------------------------------------------------
CLI_FLAGS: dict[str, list[str]] = {
    "claude": ["--print"],
    "codex": [],
}


def get_cli_flags(exe_name: str) -> list[str]:
    """Retorna as flags CLI para o executável, usando prefixo como fallback."""
    exe_lower = exe_name.lower()
    for key, flags in CLI_FLAGS.items():
        if exe_lower.startswith(key):
            return flags
    return []
