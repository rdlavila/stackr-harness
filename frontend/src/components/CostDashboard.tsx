import type { CostSummary } from '../types'
import { formatTokens, formatUsd, plural } from '../lib/ui'
import { Card, CardHeader, Meter } from './ui'

interface Props { summary: CostSummary | null }

function Breakdown({ title, entries, total, mono }: { title: string; entries: [string, number][]; total: number; mono?: boolean }) {
  if (entries.length === 0) return null
  return (
    <div className="border-t border-border-subtle pt-4">
      <p className="mb-2.5 text-[13px] font-semibold text-text-strong">{title}</p>
      <ul className="flex flex-col gap-2.5">
        {entries.map(([name, cost]) => (
          <li key={name}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className={`min-w-0 truncate text-[13px] text-text-default ${mono ? 'font-mono' : ''}`}>{name}</span>
              <span className="shrink-0 text-[13px] font-medium text-text-strong tabular-nums">{formatUsd(cost)}</span>
            </div>
            <Meter value={total > 0 ? (cost / total) * 100 : 0} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Consumo da sessão: total, tokens e a divisão por provider e por agente. */
export function CostDashboard({ summary }: Props) {
  const total = summary?.session_total_usd ?? 0
  const providerEntries = Object.entries(summary?.by_provider ?? {}).sort((a, b) => b[1] - a[1])
  const agentEntries = Object.entries(summary?.by_agent ?? {}).sort((a, b) => b[1] - a[1])

  return (
    <Card>
      <CardHeader
        title="Custos da sessão"
        description="Consumo acumulado desde o início da sessão"
        actions={<span className="text-[13px] text-text-muted tabular-nums">{plural(summary?.task_costs.length ?? 0, 'tarefa', 'tarefas')}</span>}
      />
      <div className="flex flex-col gap-4 px-5 pt-3 pb-5">
        <div className="grid grid-cols-2 divide-x divide-border-subtle">
          <div className="pr-4">
            <p className="text-[13px] text-text-muted">Custo total</p>
            <p className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-text-strong tabular-nums">{formatUsd(total)}</p>
          </div>
          <div className="pl-4">
            <p className="text-[13px] text-text-muted">Tokens</p>
            <p className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-text-strong tabular-nums">{formatTokens(summary?.session_total_tokens ?? 0)}</p>
          </div>
        </div>
        <Breakdown title="Por provider" entries={providerEntries} total={total} />
        <Breakdown title="Por agente" entries={agentEntries} total={total} mono />
      </div>
    </Card>
  )
}
