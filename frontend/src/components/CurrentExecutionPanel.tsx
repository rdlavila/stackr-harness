import type { ReactNode } from 'react'
import type { Task, StepCostInfo } from '../types'
import { formatMs, formatUsd, RUN_STATUS } from '../lib/ui'
import { Card, CardHeader, DetailList, RunStatus } from './ui'

interface Props {
  task: Task
  currentCost: StepCostInfo | null
}

/** A etapa em execução (ou a última concluída) e o consumo dela. */
export function CurrentExecutionPanel({ task, currentCost }: Props) {
  const runningStep = task.steps.find((s) => s.status === 'running')
  const lastCompleted = [...task.steps].reverse().find((s) => s.status === 'success')
  const active = runningStep ?? lastCompleted

  if (!active) return null

  const step: Array<[string, ReactNode]> = [
    ['Etapa', active.name],
    ['Agente', <span className="font-mono text-[13px]">{active.agent}</span>],
    ['Engine', active.engine],
    ['Situação', <RunStatus status={active.status} size="sm" />],
  ]
  const cost: Array<[string, ReactNode]> = currentCost
    ? [
        ['Provider', currentCost.provider],
        ['Modelo', currentCost.model],
        ['Tokens', <span className="tabular-nums">{currentCost.total_tokens.toLocaleString('pt-BR')}</span>],
        ['Entrada / saída', <span className="tabular-nums">{currentCost.input_tokens.toLocaleString('pt-BR')} / {currentCost.output_tokens.toLocaleString('pt-BR')}</span>],
        ['Custo', <span className="tabular-nums">{formatUsd(currentCost.estimated_cost_usd)}</span>],
        ['Duração', <span className="tabular-nums">{formatMs(currentCost.duration_ms)}</span>],
      ]
    : []

  return (
    <Card>
      <CardHeader
        title={runningStep ? 'Executando agora' : 'Última etapa'}
        description={runningStep ? `${RUN_STATUS.running.label} desde ${active.started_at ?? 'agora'}` : `Concluída às ${active.finished_at ?? '—'}`}
      />
      <div className="grid gap-x-8 gap-y-2.5 px-5 pt-3 pb-5 sm:grid-cols-2">
        <DetailList items={step} />
        {cost.length > 0 && <DetailList items={cost} />}
      </div>
    </Card>
  )
}
