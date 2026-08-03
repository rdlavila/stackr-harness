"""
Artifact Store — armazena os artifacts estruturados de cada step por task.

Thread-safe pelas mesmas razões de execution_memory.py.
Limpar ao fim de cada task com clear_artifacts().
"""
from __future__ import annotations
from dataclasses import dataclass, field

_artifacts: dict[str, dict[str, "StepArtifact"]] = {}


@dataclass
class StepArtifact:
    step_name: str
    content: str
    failed: bool
    failure_reason: str
    approval_status: str | None = field(default=None)
    # "approved" | "approved_with_warnings" | "rejected" | None


def store_artifact(task_id: str, step_name: str, artifact: StepArtifact) -> None:
    if task_id not in _artifacts:
        _artifacts[task_id] = {}
    _artifacts[task_id][step_name] = artifact


def get_artifact(task_id: str, step_name: str) -> StepArtifact | None:
    return _artifacts.get(task_id, {}).get(step_name)


def get_all_artifacts(task_id: str) -> dict[str, StepArtifact]:
    return _artifacts.get(task_id, {})


def clear_artifacts(task_id: str) -> None:
    _artifacts.pop(task_id, None)
