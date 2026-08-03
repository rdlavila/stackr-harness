"""
Code Applier — extrai blocos de código do output do developer_agent e os escreve no disco.

Dois formatos aceitos (testados em ordem de prioridade):

  Formato A — path como 1ª linha dentro do fence (comportamento natural de GPT/Claude):
    ```tsx
    // frontend/src/components/Foo.tsx
    import ...
    ```

  Formato B — header markdown antes do fence (formato solicitado no prompt):
    ### frontend/src/components/Foo.tsx
    ```tsx
    import ...
    ```
"""
from __future__ import annotations
import pathlib
import re
from dataclasses import dataclass


@dataclass
class ParsedBlock:
    rel_path: str
    code: str


@dataclass
class ApplyResult:
    rel_path: str
    full_path: str
    action: str          # "created" | "updated" | "error"
    size_bytes: int = 0
    error_message: str = ""


# Regex para path válido dentro de um cabeçalho
_PATH_RE = r"([\w./\-]+\.[\w]{1,10})"

# Estratégia A: ``` fence com // path/file como 1ª linha (natural em GPT/Claude)
_FENCE_WITH_INLINE_PATH = re.compile(
    r"```[\w]*\n(?://|#)\s+" + _PATH_RE + r"\n(.*?)```",
    re.DOTALL,
)

# Estratégia B: header markdown (### / ** / backtick) fora do fence
_HEADER_RE = re.compile(
    r"^(?:#{1,4}\s+`?|\*{1,2}`?)" + _PATH_RE + r"`?(?:\*{1,2})?\s*$",
    re.MULTILINE,
)
_FENCE_RE = re.compile(r"```[\w]*\n(.*?)```", re.DOTALL)

# Extensões que o agente pode escrever
_ALLOWED_EXTENSIONS = {
    "py", "ts", "tsx", "js", "jsx", "mjs", "cjs",
    "json", "yaml", "yml", "toml", "env", "env.example",
    "md", "txt", "sh", "bash", "sql",
    "css", "scss", "html", "htm",
    "go", "rs", "java", "kt", "swift", "c", "cpp", "h",
    "prisma", "graphql", "proto",
    "dockerfile", "gitignore", "prettierrc", "eslintrc",
}


def _is_safe_path(rel_path: str) -> bool:
    try:
        resolved = pathlib.PurePosixPath("/workspace") / rel_path
        resolved.relative_to("/workspace")
        return True
    except ValueError:
        return False


def _allowed_ext(rel_path: str) -> bool:
    parts = rel_path.rsplit(".", 1)
    if len(parts) < 2:
        return False
    ext = parts[1].lower()
    filename = pathlib.PurePosixPath(rel_path).name.lower()
    if filename in {"dockerfile", ".gitignore", ".env", ".prettierrc", ".eslintrc"}:
        return True
    return ext in _ALLOWED_EXTENSIONS


def _valid(rel_path: str) -> bool:
    return bool(rel_path) and _is_safe_path(rel_path) and _allowed_ext(rel_path)


def parse_code_blocks(output_text: str) -> list[ParsedBlock]:
    """
    Extrai pares (caminho, código) do output do developer_agent.

    Tenta Estratégia A primeiro (// path como 1ª linha do fence).
    Se não encontrar nada, tenta Estratégia B (### path antes do fence).
    O arquivo com maior código vence se o mesmo path aparecer duas vezes.
    """
    seen: dict[str, ParsedBlock] = {}

    # ── Estratégia A ────────────────────────────────────────────────────────
    for m in _FENCE_WITH_INLINE_PATH.finditer(output_text):
        rel_path = m.group(1).strip().lstrip("/")
        code = m.group(2).rstrip()
        if not _valid(rel_path) or not code:
            continue
        if rel_path not in seen or len(code) > len(seen[rel_path].code):
            seen[rel_path] = ParsedBlock(rel_path=rel_path, code=code)

    if seen:
        return list(seen.values())

    # ── Estratégia B ────────────────────────────────────────────────────────
    for hm in _HEADER_RE.finditer(output_text):
        rel_path = hm.group(1).strip().lstrip("/")
        if not _valid(rel_path):
            continue
        fm = _FENCE_RE.search(output_text, hm.end())
        if not fm:
            continue
        raw = fm.group(1)
        # Remove eventual // path/file na 1ª linha (evita duplicar o path)
        lines = raw.splitlines()
        if lines and re.match(r"^(?://|#)\s+[\w./\-]+\.[\w]{1,10}\s*$", lines[0]):
            raw = "\n".join(lines[1:])
        code = raw.rstrip()
        if not code:
            continue
        if rel_path not in seen or len(code) > len(seen[rel_path].code):
            seen[rel_path] = ParsedBlock(rel_path=rel_path, code=code)

    return list(seen.values())


def apply_to_workspace(workspace_path: str, blocks: list[ParsedBlock]) -> list[ApplyResult]:
    """Escreve os blocos no disco. Retorna resultado por arquivo."""
    results: list[ApplyResult] = []
    root = pathlib.Path(workspace_path).expanduser().resolve()

    for block in blocks:
        target = (root / block.rel_path).resolve()

        # Segurança: garantir que está dentro do workspace
        try:
            target.relative_to(root)
        except ValueError:
            results.append(ApplyResult(
                rel_path=block.rel_path, full_path=str(target),
                action="error", error_message="Path fora do workspace",
            ))
            continue

        action = "updated" if target.exists() else "created"
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            content = block.code
            # Garante newline final
            if content and not content.endswith("\n"):
                content += "\n"

            # Proteção contra regressão: se arquivo existente tem >1KB e o novo
            # conteúdo é <40% do original, o agente provavelmente gerou um stub.
            if action == "updated":
                original_size = target.stat().st_size
                new_size = len(content.encode())
                if original_size > 1024 and new_size < original_size * 0.40:
                    results.append(ApplyResult(
                        rel_path=block.rel_path, full_path=str(target),
                        action="error",
                        error_message=(
                            f"Regressão bloqueada: novo conteúdo ({new_size}b) é "
                            f"muito menor que o original ({original_size}b). "
                            "O agente gerou um stub incompleto."
                        ),
                    ))
                    continue

            target.write_text(content, encoding="utf-8")
            results.append(ApplyResult(
                rel_path=block.rel_path, full_path=str(target),
                action=action, size_bytes=len(content.encode()),
            ))
        except Exception as exc:
            results.append(ApplyResult(
                rel_path=block.rel_path, full_path=str(target),
                action="error", error_message=str(exc),
            ))

    return results
