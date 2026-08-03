from __future__ import annotations
import asyncio
from datetime import datetime

from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select

from ..db.engine import async_session_factory
from ..models.task import TaskRow, TaskStepRow, TaskLogRow, TaskStatus
from .model_router import build_runner
from .cost_tracker import record_step_cost
from .gate_engine import evaluate_gate_with_artifacts
from .execution_memory import init_task_memory, record_step_output, clear_memory
from .artifact_store import StepArtifact, store_artifact, get_all_artifacts, clear_artifacts
from .validation_service import validate_output, extract_approval_status
from .agent_context_builder import build_context
from .orchestrator_log import emit as o_emit, suggest_next_action, next_step_name
from .task_queue import clear_running_task, maybe_start_next_task, consume_skip_auto_start
from .code_applier import parse_code_blocks, apply_to_workspace
from ..models.applied_file import AppliedFileRow

_INTERNAL_PREFIXES = (
    "[anthropic]", "[openai]", "[mock]", "[gate]",
    "[validator]", "[runner]", "[stderr]", "[ollama]",
    "[google]", "[openrouter]",
)


def _is_content_line(message: str) -> bool:
    return not message.startswith(_INTERNAL_PREFIXES)


async def run_simulation(task_id: str) -> None:
    async with async_session_factory() as session:
        task = await session.get(TaskRow, task_id)
        if not task:
            return

        task.status = TaskStatus.running
        task.started_at = datetime.now()
        session.add(task)
        await session.commit()

        init_task_memory(task_id, task.title, task.workspace_path)

        # Orchestrator: início
        await o_emit(session, task_id,
            type="orchestrator_started",
            title="Execução iniciada",
            message=f"Orchestrator iniciou o fluxo: {task.title}",
            status="info",
        )

        steps_result = await session.exec(
            select(TaskStepRow).where(TaskStepRow.task_id == task_id).order_by(TaskStepRow.order)
        )
        steps = steps_result.all()
        current_step: TaskStepRow | None = None
        step_results: dict[str, dict] = {}
        task_failed = False
        failed_step_name: str | None = None
        failed_reason: str | None = None

        try:
            for step in steps:
                # ── Skip steps já concluídos (cenário retry-from) ─────────
                if step.status == TaskStatus.success:
                    step_results[step.name] = {"failed": False}
                    continue

                # ── Gate check ────────────────────────────────────────────
                artifacts = get_all_artifacts(task_id)
                gate = evaluate_gate_with_artifacts(step.name, step_results, artifacts)

                if not gate.allowed:
                    now_str = datetime.now().strftime("%H:%M:%S")
                    step.status = TaskStatus.skipped
                    step.started_at = now_str
                    step.finished_at = now_str
                    session.add(step)
                    session.add(TaskLogRow(
                        task_id=task_id, step_id=step.id, level="warning",
                        message=gate.reason, time=now_str,
                    ))
                    await session.commit()

                    # Orchestrator: gate bloqueado
                    await o_emit(session, task_id,
                        type="orchestrator_gate_blocked",
                        title="Gate bloqueado",
                        message=f"{step.name} bloqueado — {failed_step_name or 'etapa anterior'} falhou.",
                        status="blocked",
                        step=step.name,
                        reason=failed_reason,
                    )
                    continue

                # ── Executar step ─────────────────────────────────────────
                current_step = step
                step.status = TaskStatus.running
                step.started_at = datetime.now().strftime("%H:%M:%S")
                session.add(step)
                await session.commit()

                # Orchestrator: agente chamado
                await o_emit(session, task_id,
                    type="orchestrator_agent_called",
                    title="Chamando agente",
                    message=f"Chamando {step.agent} com {step.engine} para {step.name}.",
                    status="info",
                    agent=step.agent,
                    engine=step.engine,
                    step=step.name,
                )

                context = build_context(task_id, step.name)
                runner = await build_runner(step.agent, session)

                output_text = ""
                async for entry in runner.run(
                    agent_name=step.agent,
                    step_name=step.name,
                    step_id=step.id,
                    task_title=task.title,
                    context=context,
                ):
                    if _is_content_line(entry.message):
                        output_text += entry.message + "\n"
                    session.add(TaskLogRow(
                        task_id=task_id, step_id=step.id,
                        level=entry.level, message=entry.message,
                        time=entry.time, id=entry.id,
                    ))
                    await session.commit()

                # ── Validação semântica ───────────────────────────────────
                if not runner.failed:
                    is_valid, validation_reason = validate_output(step.name, output_text)
                    if not is_valid:
                        runner.failed = True
                        runner.failure_reason = f"Validação: {validation_reason}"
                        now_str = datetime.now().strftime("%H:%M:%S")
                        session.add(TaskLogRow(
                            task_id=task_id, step_id=step.id, level="warning",
                            message=f"[validator] {step.name} marcado como falha — {validation_reason}",
                            time=now_str,
                        ))
                        await session.commit()

                # ── Salvar artifact e memória ─────────────────────────────
                approval = extract_approval_status(step.name, output_text)
                store_artifact(task_id, step.name, StepArtifact(
                    step_name=step.name, content=output_text,
                    failed=runner.failed, failure_reason=runner.failure_reason,
                    approval_status=approval,
                ))
                record_step_output(task_id, step.name, output_text, runner.failed, runner.failure_reason)

                await record_step_cost(
                    task_id=task_id, step_id=step.id, agent_name=step.agent,
                    input_tokens=runner.input_tokens, output_tokens=runner.output_tokens,
                    duration_ms=runner.duration_ms, session=session,
                )

                # ── Finalizar step ────────────────────────────────────────
                if runner.failed:
                    step.status = TaskStatus.failed
                    step.finished_at = datetime.now().strftime("%H:%M:%S")
                    session.add(step)
                    await session.commit()

                    step_results[step.name] = {"failed": True, "failure_reason": runner.failure_reason}
                    task_failed = True
                    failed_step_name = step.name
                    failed_reason = runner.failure_reason
                    current_step = None

                    # Orchestrator: agente falhou
                    await o_emit(session, task_id,
                        type="orchestrator_agent_failed",
                        title="Agente falhou",
                        message=f"{step.agent} falhou em {step.name}.",
                        status="error",
                        agent=step.agent,
                        engine=step.engine,
                        step=step.name,
                        reason=runner.failure_reason,
                    )

                    # Orchestrator: próxima ação recomendada
                    action_msg = suggest_next_action(step.name, runner.failure_reason)
                    await o_emit(session, task_id,
                        type="orchestrator_next_action",
                        title="Próxima ação recomendada",
                        message=action_msg,
                        status="warning",
                        step=step.name,
                        next_action="retry_step",
                    )
                    continue

                step.status = TaskStatus.success
                step.finished_at = datetime.now().strftime("%H:%M:%S")
                session.add(step)
                await session.commit()
                step_results[step.name] = {"failed": False}
                current_step = None

                # ── Aplicar código ao disco (apenas Implementation) ───────
                if step.name == "Implementation" and task.workspace_path:
                    blocks = parse_code_blocks(output_text)
                    now_str = datetime.now().strftime("%H:%M:%S")
                    if blocks:
                        apply_results = apply_to_workspace(task.workspace_path, blocks)
                        for res in apply_results:
                            session.add(AppliedFileRow(
                                task_id=task_id, step_id=step.id,
                                file_path=res.full_path, rel_path=res.rel_path,
                                action=res.action, size_bytes=res.size_bytes,
                                error_message=res.error_message or None,
                            ))
                            icon = "✓" if res.action != "error" else "✗"
                            level = "success" if res.action != "error" else "error"
                            msg = (
                                f"[apply] {icon} {res.action}: {res.rel_path} ({res.size_bytes}b)"
                                if res.action != "error"
                                else f"[apply] ✗ error: {res.rel_path} — {res.error_message}"
                            )
                            session.add(TaskLogRow(
                                task_id=task_id, step_id=step.id,
                                level=level, message=msg, time=now_str,
                            ))
                        await session.commit()
                    else:
                        session.add(TaskLogRow(
                            task_id=task_id, step_id=step.id,
                            level="warning",
                            message="[apply] Nenhum bloco de código com caminho de arquivo detectado no output.",
                            time=now_str,
                        ))
                        await session.commit()

                # Orchestrator: agente concluído
                await o_emit(session, task_id,
                    type="orchestrator_agent_completed",
                    title="Agente concluído",
                    message=f"{step.agent} concluiu {step.name} com sucesso.",
                    status="success",
                    agent=step.agent,
                    engine=step.engine,
                    step=step.name,
                )

                # Orchestrator: gate aprovado (se houver próxima etapa)
                nxt = next_step_name(step.name)
                if nxt:
                    await o_emit(session, task_id,
                        type="orchestrator_gate_validated",
                        title="Gate aprovado",
                        message=f"{step.name} validado. Próxima etapa: {nxt}.",
                        status="success",
                        step=step.name,
                    )

            # ── Finalizar task ────────────────────────────────────────────
            task.status = TaskStatus.failed if task_failed else TaskStatus.success
            task.finished_at = datetime.now()
            session.add(task)
            await session.commit()

            if task_failed:
                await o_emit(session, task_id,
                    type="orchestrator_failed",
                    title="Orchestrator: execução falhou",
                    message="A execução foi interrompida. Etapas subsequentes foram bloqueadas.",
                    status="error",
                )
            else:
                await o_emit(session, task_id,
                    type="orchestrator_completed",
                    title="Orchestrator: execução concluída",
                    message="Todas as etapas foram concluídas com sucesso.",
                    status="success",
                )

        except asyncio.CancelledError:
            now = datetime.now()
            task.status = TaskStatus.cancelled
            task.finished_at = now
            session.add(task)
            if current_step is not None:
                current_step.status = TaskStatus.cancelled
                current_step.finished_at = now.strftime("%H:%M:%S")
                session.add(current_step)
            await session.commit()
            raise

        except Exception:
            task.status = TaskStatus.failed
            task.finished_at = datetime.now()
            session.add(task)
            await session.commit()

        finally:
            clear_memory(task_id)
            clear_artifacts(task_id)
            clear_running_task(task_id)
            if not consume_skip_auto_start(task_id):
                await maybe_start_next_task(session)
