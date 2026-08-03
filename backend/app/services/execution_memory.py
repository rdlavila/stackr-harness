"""
Execution Memory — armazena o histórico de execução de cada task em memória.

Thread-safe: asyncio é single-threaded (single event loop), e o GIL do Python
protege operações atômicas em dicts. Não requer locks adicionais.

Memória é limpa ao fim de cada task para evitar vazamento de memória.
"""
from __future__ import annotations

_memory: dict[str, dict] = {}
# Estrutura: {
#   task_id: {
#     "task_title": str,
#     "steps": {
#       step_name: {
#         "output": str,
#         "failed": bool,
#         "failure_reason": str,
#       }
#     }
#   }
# }


def init_task_memory(task_id: str, task_title: str, workspace_path: str | None = None) -> None:
    _memory[task_id] = {"task_title": task_title, "workspace_path": workspace_path, "steps": {}}


def record_step_output(
    task_id: str,
    step_name: str,
    output_text: str,
    failed: bool,
    failure_reason: str,
) -> None:
    if task_id not in _memory:
        return
    _memory[task_id]["steps"][step_name] = {
        "output": output_text,
        "failed": failed,
        "failure_reason": failure_reason,
    }


def get_memory(task_id: str) -> dict:
    return _memory.get(task_id, {})


def get_step_output(task_id: str, step_name: str) -> str:
    mem = _memory.get(task_id, {})
    return mem.get("steps", {}).get(step_name, {}).get("output", "")


def clear_memory(task_id: str) -> None:
    _memory.pop(task_id, None)
