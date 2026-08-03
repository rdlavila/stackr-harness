import type { Task } from '../types'

interface Props {
  task: Task
}

const statusLabel: Record<string, string> = {
  pending:   'Aguardando',
  running:   'Em execução',
  success:   'Concluído',
  failed:    'Falhou',
  cancelled: 'Cancelado',
}

type StatusStyle = { dot: string; pill: React.CSSProperties }

const statusStyles: Record<string, StatusStyle> = {
  pending: {
    dot:  'hsl(var(--muted-foreground))',
    pill: { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' },
  },
  running: {
    dot:  'hsl(var(--primary))',
    pill: { background: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', border: '1px solid hsl(var(--primary) / 0.35)' },
  },
  success: {
    dot:  'hsl(var(--success))',
    pill: { background: 'hsl(var(--success) / 0.1)', color: 'hsl(var(--success))', border: '1px solid hsl(var(--success) / 0.35)' },
  },
  failed: {
    dot:  'hsl(var(--destructive))',
    pill: { background: 'hsl(var(--destructive) / 0.1)', color: 'hsl(var(--destructive))', border: '1px solid hsl(var(--destructive) / 0.35)' },
  },
  cancelled: {
    dot:  'hsl(var(--muted-foreground))',
    pill: { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' },
  },
}

export function TaskHeader({ task }: Props) {
  const s = statusStyles[task.status] ?? statusStyles.pending

  return (
    <div className="animate-fade-in" style={{ animationDelay: '0ms' }}>
      <div className="flex items-center gap-2 mb-2">
        <img src="/logo-resumido-claro.png" alt="Stackr" style={{ height: '14px', width: 'auto' }} />
        <span style={{ color: 'hsl(var(--border))' }}>·</span>
        <span className="text-xs font-mono" style={{ color: 'var(--color-muted)' }}>{task.id.slice(0, 8)}</span>
      </div>

      <div className="flex items-start justify-between gap-4">
        <p
          style={{ fontSize: '0.875rem', fontWeight: 400, color: 'hsl(var(--foreground))', lineHeight: 1.5 }}
        >
          {task.title}
        </p>

        <span
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.75rem',
            fontWeight: 500,
            padding: '0.25rem 0.75rem',
            borderRadius: '999px',
            whiteSpace: 'nowrap',
            ...s.pill,
          }}
        >
          <span
            className={task.status === 'running' ? 'animate-pulse-dot' : ''}
            style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, display: 'block', flexShrink: 0 }}
          />
          {statusLabel[task.status]}
        </span>
      </div>

      <p className="text-sm mt-1.5 font-mono" style={{ color: 'var(--color-muted)' }}>
        Orquestração local · Claude + Codex
      </p>
    </div>
  )
}
