import { useEffect, useState } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import type { CostSummary, TaskCost } from '../types'
import { costsApi } from '../services/costs'
import { Brief, Card, CardHeader, EmptyState, KpiStrip, KpiTile, Loading, Meter, Notice, PageHeader, SheetBar } from '../components/ui'
import { cn, costDelta, formatMs, formatTokens, formatUsd, plural, td, tdNum, th, thRight } from '../lib/ui'

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function sortedEntries(record: Record<string, number> | undefined) {
  return Object.entries(record ?? {}).sort((a, b) => b[1] - a[1])
}

export function CostsPage() {
  const [summary, setSummary] = useState<CostSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    costsApi.summary()
      .then(setSummary)
      .catch(() => setLoadError('Não foi possível carregar os custos. Verifique se o backend está no ar.'))
      .finally(() => setLoading(false))
  }, [])

  const providerEntries = sortedEntries(summary?.by_provider)
  const agentEntries = sortedEntries(summary?.by_agent)
  const modelEntries = sortedEntries(summary?.by_model)
  const total = summary?.session_total_usd ?? 0
  const tasks = summary?.task_costs ?? []
  const chronological = [...tasks].sort((a, b) => a.started_at.localeCompare(b.started_at))
  const priciest = tasks.length ? tasks.reduce((a, b) => (b.total_cost_usd > a.total_cost_usd ? b : a)) : null
  const average = tasks.length ? total / tasks.length : 0
  const costSeries = chronological.map((t) => t.total_cost_usd)
  const tokenSeries = chronological.map((t) => t.total_tokens)

  const brief = tasks.length === 0
    ? 'Nenhuma tarefa executada nesta sessão. Os custos aparecem aqui assim que a primeira tarefa rodar.'
    : [
        `${plural(tasks.length, 'tarefa custou', 'tarefas custaram')} ${formatUsd(total)} nesta sessão, média de ${formatUsd(average)} por tarefa.`,
        providerEntries[0] && total > 0 && `${providerEntries[0][0]} responde por ${Math.round((providerEntries[0][1] / total) * 100)}% do gasto.`,
        priciest && tasks.length > 1 && `A mais cara foi “${priciest.task_title}”, com ${formatUsd(priciest.total_cost_usd)}.`,
      ].filter(Boolean).join(' ')

  return (
    <>
      <SheetBar section="Custos" />
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Custos"
          title="Custos e consumo"
          description="Tokens e custo estimado de cada tarefa, etapa, agente e modelo desde o início da sessão."
        />

        {loadError && <Notice>{loadError}</Notice>}
        {loading ? <Loading label="Carregando custos" /> : !loadError && (
          <>
            <Brief>{brief}</Brief>

            <KpiStrip>
              <KpiTile
                label="Custo total"
                value={formatUsd(total)}
                delta={costDelta(costSeries)}
                note={costSeries.length >= 2 ? 'última tarefa contra a média' : tasks.length ? `média de ${formatUsd(average)} por tarefa` : undefined}
                trend={costSeries}
              />
              <KpiTile
                label="Tokens"
                value={formatTokens(summary?.session_total_tokens ?? 0)}
                delta={costDelta(tokenSeries)}
                note={tokenSeries.length >= 2 ? 'última tarefa contra a média' : undefined}
                trend={tokenSeries}
              />
              <KpiTile label="Tarefas executadas" value={tasks.length} />
              <KpiTile label="Providers usados" value={providerEntries.length} note={providerEntries[0]?.[0]} />
            </KpiStrip>

            {chronological.length >= 2 && <CostTrend tasks={chronological} />}

            {(providerEntries.length > 0 || agentEntries.length > 0 || modelEntries.length > 0) && (
              <div className="grid gap-5 lg:grid-cols-3">
                <BreakdownCard title="Por provider" entries={providerEntries} total={total} />
                <BreakdownCard title="Por agente" entries={agentEntries} total={total} mono />
                <BreakdownCard title="Por modelo" entries={modelEntries} total={total} />
              </div>
            )}

            <Card className="overflow-hidden">
              <CardHeader title="Histórico por tarefa" description="Abra uma tarefa para ver o custo de cada etapa." />
              {tasks.length === 0 ? (
                <EmptyState>Nenhuma tarefa executada nesta sessão.</EmptyState>
              ) : (
                <ul className="mt-3">
                  {tasks.map((tc) => (
                    <TaskRow
                      key={tc.task_id}
                      tc={tc}
                      expanded={expanded === tc.task_id}
                      onToggle={() => setExpanded(expanded === tc.task_id ? null : tc.task_id)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </>
  )
}

/** Curva suave (Catmull-Rom convertida em Bézier) do custo de cada tarefa, na ordem em que rodaram. */
function CostTrend({ tasks }: { tasks: TaskCost[] }) {
  const W = 600
  const H = 160
  const max = Math.max(...tasks.map((t) => t.total_cost_usd)) || 1
  const points = tasks.map((t, i) => [(i / (tasks.length - 1)) * W, H - (t.total_cost_usd / max) * (H - 12)] as const)
  let line = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    line += ` C${c1[0]},${Math.min(H, c1[1])} ${c2[0]},${Math.min(H, c2[1])} ${p2[0]},${p2[1]}`
  }
  const area = `${line} L${W},${H} L0,${H} Z`
  const first = tasks[0]
  const last = tasks[tasks.length - 1]

  return (
    <Card>
      <CardHeader
        title="Custo por tarefa"
        description={`${plural(tasks.length, 'tarefa', 'tarefas')}, da mais antiga para a mais recente`}
        actions={<span className="text-[13px] text-text-muted tabular-nums">Máximo {formatUsd(max)}</span>}
      />
      <div className="px-5 pt-4 pb-4">
        <div className="relative h-40 border-b border-border-subtle">
          <div aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-border-subtle" />
          <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-border-subtle" />
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img" aria-label={`Custo por tarefa, de ${formatUsd(first.total_cost_usd)} a ${formatUsd(last.total_cost_usd)}`}>
            <defs>
              <linearGradient id="cost-trend-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#2E8BF0" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2E8BF0" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill="url(#cost-trend-fill)" />
            <path d={line} fill="none" stroke="#2E8BF0" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </div>
        <div className="mt-2 flex justify-between gap-4 text-[12.5px] text-text-muted tabular-nums">
          <span className="truncate">{formatDate(first.started_at)}</span>
          <span className="truncate">{formatDate(last.started_at)}</span>
        </div>
      </div>
    </Card>
  )
}

function BreakdownCard({ title, entries, total, mono }: { title: string; entries: [string, number][]; total: number; mono?: boolean }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="px-5 pt-3 pb-5">
        {entries.length === 0 ? (
          <p className="text-[13px] text-text-muted">Sem consumo registrado.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {entries.map(([name, cost]) => {
              const share = total > 0 ? (cost / total) * 100 : 0
              return (
                <li key={name}>
                  <div className="mb-1 flex items-baseline justify-between gap-3">
                    <span className={cn('min-w-0 truncate text-[13px] text-text-default', mono && 'font-mono')}>{name}</span>
                    <span className="shrink-0 text-[13px] tabular-nums">
                      <span className="font-medium text-text-strong">{formatUsd(cost)}</span>
                      <span className="ml-2 text-text-muted">{Math.round(share)}%</span>
                    </span>
                  </div>
                  <Meter value={share} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

function TaskRow({ tc, expanded, onToggle }: { tc: TaskCost; expanded: boolean; onToggle: () => void }) {
  return (
    <li className="border-t border-border-subtle">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-hover"
      >
        <ChevronRightIcon className={cn('size-4 shrink-0 text-text-muted transition-transform', expanded && 'rotate-90')} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-text-strong">{tc.task_title}</span>
          <span className="block text-[12.5px] text-text-muted tabular-nums">
            {formatDate(tc.started_at)} · {plural(tc.step_costs.length, 'etapa', 'etapas')}
          </span>
        </span>
        <span className="shrink-0 text-[13px] text-text-muted tabular-nums">{formatTokens(tc.total_tokens)} tokens</span>
        <span className="w-28 shrink-0 text-right text-[13.5px] font-semibold text-text-strong tabular-nums">{formatUsd(tc.total_cost_usd)}</span>
      </button>

      {expanded && (
        tc.step_costs.length === 0 ? (
          <p className="px-12 pb-4 text-[13px] text-text-muted">Nenhuma etapa com custo registrado.</p>
        ) : (
          <div className="overflow-x-auto px-6 pb-3">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={cn(th, 'pl-7')}>Etapa</th>
                  <th className={th}>Agente</th>
                  <th className={th}>Modelo</th>
                  <th className={thRight}>Entrada</th>
                  <th className={thRight}>Saída</th>
                  <th className={thRight}>Duração</th>
                  <th className={thRight}>Custo</th>
                </tr>
              </thead>
              <tbody>
                {tc.step_costs.map((sc) => (
                  <tr key={sc.id}>
                    <td className={cn(td, 'pl-7 font-medium text-text-strong')}>{sc.step_name}</td>
                    <td className={cn(td, 'font-mono text-[12.5px] text-text-muted')}>{sc.agent_name}</td>
                    <td className={td}>{sc.model_name}</td>
                    <td className={tdNum}>{formatTokens(sc.input_tokens)}</td>
                    <td className={tdNum}>{formatTokens(sc.output_tokens)}</td>
                    <td className={tdNum}>{formatMs(sc.duration_ms)}</td>
                    <td className={cn(tdNum, 'font-medium text-text-strong')}>{formatUsd(sc.estimated_cost_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </li>
  )
}
