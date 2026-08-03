"""
Agent Context Builder — monta o contexto acumulado para cada agente.

Cada agente recebe o output das etapas anteriores formatado em markdown,
truncado para evitar inflate de tokens. Agentes não ficam mais "cegos".
"""
from __future__ import annotations
import pathlib
import re
import subprocess
from .execution_memory import get_memory

_STEP_ORDER = ["Planning", "Architecture", "Implementation", "Review", "QA", "Documentation"]
_MAX_TOTAL_CHARS = 12000
_PER_STEP_CHARS = 2000
_MAX_TREE_LINES = 80
_MAX_FILE_READ_CHARS = 3000   # máx por arquivo existente injetado no contexto
_MAX_FILES_TO_INJECT = 6      # máx de arquivos a injetar

_INTERNAL_PREFIXES = ("[anthropic]", "[openai]", "[mock]", "[gate]", "[validator]", "[runner]", "[stderr]")


def _is_content_line(message: str) -> bool:
    return not message.startswith(_INTERNAL_PREFIXES)


def _build_file_tree(workspace_path: str) -> str:
    """Retorna uma representação da estrutura de arquivos do workspace."""
    root = pathlib.Path(workspace_path).expanduser()
    if not root.exists() or not root.is_dir():
        return f"[workspace_path não encontrado: {workspace_path}]"

    # Tenta usar `tree` se disponível, senão faz listagem manual
    try:
        result = subprocess.run(
            ["tree", "-L", "3", "--noreport", "-I",
             "__pycache__|node_modules|.git|.venv|venv|dist|build|*.pyc|.DS_Store"],
            cwd=str(root),
            capture_output=True, text=True, timeout=5,
        )
        if result.returncode == 0 and result.stdout.strip():
            lines = result.stdout.strip().splitlines()
            if len(lines) > _MAX_TREE_LINES:
                lines = lines[:_MAX_TREE_LINES] + [f"... ({len(lines) - _MAX_TREE_LINES} linhas omitidas)"]
            return "\n".join(lines)
    except (FileNotFoundError, subprocess.TimeoutExpired):
        pass

    # Fallback: listagem manual com profundidade 2
    lines: list[str] = [root.name + "/"]
    _walk_dir(root, "", lines, depth=0, max_depth=2)
    if len(lines) > _MAX_TREE_LINES:
        lines = lines[:_MAX_TREE_LINES] + [f"... ({len(lines) - _MAX_TREE_LINES} entradas omitidas)"]
    return "\n".join(lines)


def _walk_dir(path: pathlib.Path, prefix: str, lines: list[str], depth: int, max_depth: int) -> None:
    _IGNORE = {"__pycache__", "node_modules", ".git", ".venv", "venv", "dist", "build", ".DS_Store"}
    if depth >= max_depth:
        return
    try:
        entries = sorted(path.iterdir(), key=lambda e: (not e.is_dir(), e.name.lower()))
    except PermissionError:
        return
    for i, entry in enumerate(entries):
        if entry.name.startswith(".") or entry.name in _IGNORE:
            continue
        connector = "└── " if i == len(entries) - 1 else "├── "
        lines.append(f"{prefix}{connector}{entry.name}{'/' if entry.is_dir() else ''}")
        if entry.is_dir():
            extension = "    " if i == len(entries) - 1 else "│   "
            _walk_dir(entry, prefix + extension, lines, depth + 1, max_depth)


_FILE_PATH_RE = re.compile(r"[\w./\-]+\.(?:py|ts|tsx|js|jsx|json|yaml|yml|toml|sql|md|sh|css|html)")

def _extract_files_to_modify(architecture_output: str, workspace_path: str) -> list[pathlib.Path]:
    """
    Varre o output da Architecture buscando arquivos marcados como 'modificar'/'modify'.
    Retorna apenas os que existem de fato no workspace.
    """
    root = pathlib.Path(workspace_path).expanduser().resolve()
    candidates: list[pathlib.Path] = []
    seen: set[str] = set()

    for line in architecture_output.splitlines():
        lower = line.lower()
        if not any(kw in lower for kw in ("modif", "update", "altera", "registr")):
            continue
        for m in _FILE_PATH_RE.finditer(line):
            rel = m.group(0).lstrip("/")
            if rel in seen:
                continue
            seen.add(rel)
            target = (root / rel).resolve()
            try:
                target.relative_to(root)
            except ValueError:
                continue
            if target.is_file():
                candidates.append(target)

    return candidates[:_MAX_FILES_TO_INJECT]


def _build_existing_files_section(files: list[pathlib.Path], workspace_root: pathlib.Path) -> str:
    """Retorna seção markdown com o conteúdo atual dos arquivos a modificar."""
    if not files:
        return ""
    parts = ["## Conteúdo atual dos arquivos a modificar\n"]
    parts.append(
        "> Estes arquivos já existem no workspace. "
        "Você DEVE incluir todo o conteúdo original mais as suas alterações. "
        "Nunca escreva um stub — reescreva o arquivo completo.\n"
    )
    for f in files:
        try:
            content = f.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        rel = str(f.relative_to(workspace_root))
        ext = f.suffix.lstrip(".")
        if len(content) > _MAX_FILE_READ_CHARS:
            content = content[:_MAX_FILE_READ_CHARS] + f"\n... (truncado, {len(content)} chars total)"
        parts.append(f"### {rel}\n```{ext}\n{content}\n```")
    return "\n\n".join(parts)


def build_context(task_id: str, step_name: str) -> str:
    """
    Retorna string markdown com a tarefa original, workspace, e outputs das etapas anteriores.
    Retorna "" se não houver memória inicializada para o task_id.
    """
    memory = get_memory(task_id)
    if not memory:
        return ""

    task_title = memory.get("task_title", "")
    workspace_path = memory.get("workspace_path")
    steps_data = memory.get("steps", {})

    try:
        current_idx = _STEP_ORDER.index(step_name)
    except ValueError:
        current_idx = len(_STEP_ORDER)

    prior_steps = _STEP_ORDER[:current_idx]
    sections: list[str] = []

    # Bloco de workspace — sempre presente se configurado
    workspace_section = ""
    if workspace_path:
        tree = _build_file_tree(workspace_path)
        workspace_section = (
            f"## Workspace\n"
            f"Diretório do projeto: `{workspace_path}`\n\n"
            f"### Estrutura de arquivos\n"
            f"```\n{tree}\n```"
        )

    for prior_name in prior_steps:
        step_info = steps_data.get(prior_name)
        if not step_info:
            continue

        raw_output = step_info.get("output", "")
        content_lines = [
            line for line in raw_output.splitlines()
            if _is_content_line(line.strip()) and line.strip()
        ]
        content = "\n".join(content_lines)

        if len(content) > _PER_STEP_CHARS:
            content = "...\n" + content[-_PER_STEP_CHARS:]

        if content.strip():
            sections.append(f"### {prior_name}\n{content.strip()}")

    parts: list[str] = [f"## Tarefa\n{task_title}"]
    if workspace_section:
        parts.append(workspace_section)

    # Para Implementation: injeta conteúdo real dos arquivos marcados como "modificar"
    if step_name == "Implementation" and workspace_path:
        arch_output = steps_data.get("Architecture", {}).get("output", "")
        if arch_output:
            root = pathlib.Path(workspace_path).expanduser().resolve()
            files_to_modify = _extract_files_to_modify(arch_output, workspace_path)
            existing_section = _build_existing_files_section(files_to_modify, root)
            if existing_section:
                parts.append(existing_section)

    # Trunca histórico individualmente antes de montar, mas não trunca workspace
    if sections:
        history = "## Histórico de Execução\n\n" + "\n\n".join(sections)
        fixed = "\n\n".join(parts)
        remaining = _MAX_TOTAL_CHARS - len(fixed) - 4  # 4 = "\n\n" separador
        if remaining > 200 and len(history) > remaining:
            history = history[-remaining:]
        parts.append(history)

    return "\n\n".join(parts)
