import type { Task, Step } from '../types'

interface Props {
  task: Task
  progress: number
}

export function TaskProgress({ task, progress }: Props) {
  const currentStep = task.steps.find((s) => s.status === 'running')
  const isRunning = task.status === 'running'

  return (
    <div className="panel animate-fade-in" style={{ animationDelay: '120ms' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.25rem' }}>
        <StatCard label="Status"      value={statusText(task.status)} accent={statusAccent(task.status)} />
        <StatCard label="Progresso"   value={`${progress}%`} accent="hsl(var(--primary))" />
        <StatCard label="Etapa atual" value={currentStep?.name ?? '—'} />
        <StatCard label="Engine"      value={currentStep?.engine ?? '—'} mono />
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'hsl(var(--muted-foreground))' }}>
            Progresso
          </span>
          <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))' }}>
            {progress}%
          </span>
        </div>

        <div style={{ height: '6px', borderRadius: '999px', overflow: 'hidden', background: 'hsl(var(--muted))' }}>
          <div
            className={isRunning ? 'animate-shimmer' : ''}
            style={{
              height: '100%',
              borderRadius: '999px',
              width: `${progress}%`,
              transition: 'width 0.7s ease-out',
              ...(!isRunning ? { background: 'var(--gradient-primary)' } : {}),
            }}
          />
        </div>

        <div style={{ display: 'flex', marginTop: '0.5rem', gap: '2px' }}>
          {task.steps.map((step) => (
            <StepTick key={step.id} step={step} />
          ))}
        </div>
      </div>
    </div>
  )
}

function StepTick({ step }: { step: Step }) {
  const colors: Record<string, string> = {
    pending:   'hsl(var(--muted))',
    running:   'hsl(var(--primary))',
    success:   'hsl(var(--success))',
    failed:    'hsl(var(--destructive))',
    cancelled: 'hsl(var(--muted-foreground))',
    skipped:   'hsl(222 30% 28%)',
    blocked:   'hsl(38 92% 50%)',
  }
  return (
    <div
      title={step.name}
      style={{
        height: '4px', flex: 1, borderRadius: '2px',
        background: colors[step.status] ?? colors.pending,
        transition: 'background 0.5s',
      }}
    />
  )
}

function StatCard({ label, value, accent, mono }: { label: string; value: string; accent?: string; mono?: boolean }) {
  return (
    <div style={{
      background: 'hsl(var(--background))',
      border: '1px solid hsl(var(--border) / 0.6)',
      borderRadius: 'var(--radius)',
      padding: '0.875rem',
    }}>
      <p style={{ fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'hsl(var(--muted-foreground))', marginBottom: '0.25rem' }}>
        {label}
      </p>
      <p style={{
        fontSize: mono ? '0.8125rem' : '1rem',
        fontWeight: 600,
        fontFamily: mono ? 'JetBrains Mono, monospace' : 'inherit',
        color: accent ?? 'hsl(var(--foreground))',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>
        {value}
      </p>
    </div>
  )
}

function statusText(status: string) {
  const map: Record<string, string> = {
    pending:   'Aguardando',
    running:   'Em execução',
    success:   'Concluído',
    failed:    'Falhou',
    cancelled: 'Cancelado',
    skipped:   'Pulado',
    blocked:   'Bloqueado',
  }
  return map[status] ?? status
}

function statusAccent(status: string) {
  const map: Record<string, string> = {
    running:   'hsl(var(--primary))',
    success:   'hsl(var(--success))',
    failed:    'hsl(var(--destructive))',
    blocked:   'hsl(38 92% 58%)',
  }
  return map[status] ?? undefined
}
