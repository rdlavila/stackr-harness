import type { Task, StepCostInfo } from '../types'

interface Props {
  task: Task
  currentCost: StepCostInfo | null
}

function fmt(usd: number) {
  if (usd === 0) return 'US$ 0,00'
  if (usd < 0.001) return `US$ ${usd.toFixed(6)}`
  return `US$ ${usd.toFixed(4)}`
}

function fmtMs(ms: number) {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export function CurrentExecutionPanel({ task, currentCost }: Props) {
  const runningStep = task.steps.find((s) => s.status === 'running')
  const lastCompleted = [...task.steps].reverse().find((s) => s.status === 'success')
  const active = runningStep ?? lastCompleted

  if (!active) return null

  return (
    <div className="panel animate-fade-in" style={{ animationDelay: '160ms' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
        {runningStep && (
          <span className="animate-pulse-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'hsl(var(--primary))', flexShrink: 0 }} />
        )}
        <span style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'hsl(var(--muted-foreground))' }}>
          {runningStep ? 'Executando agora' : 'Última etapa'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
        <InfoCell label="Etapa"  value={active.name} />
        <InfoCell label="Agente" value={active.agent} dim />
        <InfoCell label="Engine" value={active.engine} accent />
        <InfoCell label="Status" value={active.status} />

        {currentCost && (
          <>
            <InfoCell label="Provider" value={currentCost.provider} />
            <InfoCell label="Modelo"   value={currentCost.model} dim />
            <InfoCell label="Tokens"   value={currentCost.total_tokens.toLocaleString()} />
            <InfoCell label="Custo"    value={fmt(currentCost.estimated_cost_usd)} accent />
            <InfoCell label="Duração"  value={fmtMs(currentCost.duration_ms)} />
            <InfoCell label="Entrada"  value={`${currentCost.input_tokens.toLocaleString()} tok`} dim />
            <InfoCell label="Saída"    value={`${currentCost.output_tokens.toLocaleString()} tok`} dim />
          </>
        )}
      </div>
    </div>
  )
}

function InfoCell({ label, value, accent, dim }: { label: string; value: string; accent?: boolean; dim?: boolean }) {
  const textColor = accent
    ? 'hsl(var(--success))'
    : dim
    ? 'hsl(var(--muted-foreground))'
    : 'hsl(var(--foreground))'

  return (
    <div style={{
      background: 'hsl(var(--background))',
      border: '1px solid hsl(var(--border) / 0.5)',
      borderRadius: 'calc(var(--radius) - 2px)',
      padding: '0.625rem 0.75rem',
    }}>
      <p style={{ fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'hsl(var(--muted-foreground))', marginBottom: '0.125rem' }}>
        {label}
      </p>
      <p style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: textColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value}
      </p>
    </div>
  )
}
