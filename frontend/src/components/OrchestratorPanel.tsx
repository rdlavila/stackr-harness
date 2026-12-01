import { useEffect, useRef } from 'react'
import { ArrowRightIcon, CircleCheckIcon, CircleDotIcon, CircleXIcon, LockIcon, TriangleAlertIcon } from 'lucide-react'
import type { OrchestratorEvent, Task } from '../types'
import { useOrchestratorEvents } from '../services/orchestratorRealtime'
import { cn } from '../lib/ui'
import { Card, CardHeader, RunStatus } from './ui'

interface Props {
  task: Task
}

const EVENT: Record<OrchestratorEvent['status'], { icon: typeof CircleDotIcon; className: string; label: string }> = {
  info: { icon: CircleDotIcon, className: 'text-brand-600', label: 'Informação' },
  success: { icon: CircleCheckIcon, className: 'text-success', label: 'Sucesso' },
  warning: { icon: TriangleAlertIcon, className: 'text-warning', label: 'Atenção' },
  error: { icon: CircleXIcon, className: 'text-danger', label: 'Erro' },
  blocked: { icon: LockIcon, className: 'text-text-muted', label: 'Bloqueado' },
}

/** Decisões do orquestrador em ordem, com a próxima ação em destaque. */
export function OrchestratorPanel({ task }: Props) {
  const { events, loading } = useOrchestratorEvents(task.id)
  const scrollRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [events.length])

  const nextActionEvent = [...events].reverse().find((e) => e.type === 'orchestrator_next_action')

  return (
    <Card>
      <CardHeader title="Orquestrador" description="Controle da execução: gates, agentes chamados e próxima ação" actions={<RunStatus status={task.status} />} />

      <div className="px-5 pt-3 pb-5">
        {loading && events.length === 0 ? (
          <p className="text-[13px] text-text-muted">Aguardando eventos…</p>
        ) : events.length === 0 ? (
          <p className="text-[13px] text-text-muted">Nenhum evento registrado.</p>
        ) : (
          <ol ref={scrollRef} className="flex max-h-72 flex-col overflow-y-auto pr-1">
            {events.map((ev) => {
              const cfg = EVENT[ev.status] ?? EVENT.info
              const Icon = cfg.icon
              return (
                <li key={ev.id} className="flex items-start gap-2.5 py-1.5">
                  <Icon className={cn('mt-0.5 size-4 shrink-0 stroke-[1.9]', cfg.className)} aria-label={cfg.label} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-[13.5px] leading-5', ev.status === 'blocked' ? 'text-text-muted' : 'text-text-default')}>{ev.message}</p>
                    {ev.reason && ev.status === 'error' && (
                      <p className="mt-0.5 font-mono text-xs leading-5 text-danger">
                        {ev.reason.length > 120 ? ev.reason.slice(0, 120) + '…' : ev.reason}
                      </p>
                    )}
                  </div>
                  <span className="mt-0.5 shrink-0 font-mono text-xs text-text-muted tabular-nums">
                    {new Date(ev.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </li>
              )
            })}
          </ol>
        )}

        {nextActionEvent && (
          <div className="mt-4 flex items-start gap-3 rounded-md border border-border-subtle bg-surface-subtle px-4 py-3">
            <ArrowRightIcon className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-text-strong">Próxima ação</p>
              <p className="mt-0.5 text-[13.5px] leading-5 text-text-default">{nextActionEvent.message}</p>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
