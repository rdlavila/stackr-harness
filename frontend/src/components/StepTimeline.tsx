import { RotateCcwIcon } from 'lucide-react'
import type { Step, LogEntry } from '../types'
import { cn } from '../lib/ui'
import { Button, Card, CardHeader, RunStatus } from './ui'

interface Props {
  steps: Step[]
  onRerunStep: (step: Step) => void
}

function getGateReason(step: Step): string | null {
  const gateLog = step.logs.find((l: LogEntry) => l.level === 'warning' && l.message.startsWith('[gate]'))
  return gateLog?.message ?? null
}

function getFailureReason(step: Step): string | null {
  const errLog = step.logs.slice().reverse().find((l: LogEntry) => l.level === 'error')
  if (!errLog) return null
  // Tira o prefixo do runner, como "[openai] ", na exibição
  return errLog.message.replace(/^\[[\w-]+\]\s*/, '')
}

/** Etapas da tarefa em lista: nome, agente e engine, situação como ícone + texto. */
export function StepTimeline({ steps, onRerunStep }: Props) {
  const done = steps.filter((s) => s.status === 'success').length

  return (
    <Card>
      <CardHeader title="Etapas de execução" description={`${done} de ${steps.length} concluídas`} />
      <ol className="mt-3 px-2 pb-2">
        {steps.map((step) => {
          const gateReason = step.status === 'skipped' ? getGateReason(step) : null
          const failureReason = step.status === 'failed' ? getFailureReason(step) : null
          const subtitle = gateReason ?? failureReason
          const canRerun = step.status === 'success' || step.status === 'failed' || step.status === 'skipped'

          return (
            <li
              key={step.id}
              className={cn(
                'flex items-start gap-3 rounded-md px-3 py-3 [&+&]:border-t [&+&]:border-border-subtle',
                step.status === 'running' && 'bg-brand-50',
                step.status === 'skipped' && 'opacity-70',
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-text-strong">{step.name}</p>
                <p className="mt-0.5 truncate text-[12.5px] text-text-muted">
                  <span className="font-mono">{step.agent}</span> · {step.engine}
                </p>
                {subtitle && (
                  <p className={cn('mt-1 font-mono text-xs leading-5 break-words', step.status === 'failed' ? 'text-danger' : 'text-text-muted')}>
                    {subtitle}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {step.started_at && <span className="font-mono text-xs text-text-muted tabular-nums">{step.started_at}</span>}
                <RunStatus status={step.status} size="sm" />
                {canRerun && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onRerunStep(step)}
                    title={step.status === 'success' ? 'Reexecutar' : 'Reexecutar a partir daqui'}
                    aria-label={step.status === 'success' ? `Reexecutar ${step.name}` : `Reexecutar a partir de ${step.name}`}
                    className={step.status === 'failed' ? 'text-danger hover:text-danger' : undefined}
                  >
                    <RotateCcwIcon aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
