import type { Step, LogEntry } from '../types'

interface Props {
  steps: Step[]
  onRerunStep: (step: Step) => void
}

const engineStyle: Record<string, React.CSSProperties> = {
  Claude: { color: 'hsl(262 83% 70%)', background: 'hsl(262 83% 53% / 0.1)', border: '1px solid hsl(262 83% 53% / 0.3)' },
  Codex:  { color: 'hsl(199 89% 58%)', background: 'hsl(199 89% 48% / 0.1)', border: '1px solid hsl(199 89% 48% / 0.3)' },
}

type StatusCfg = {
  labelColor: string
  bg: string
  border: string
  icon: React.ReactNode
}

const statusConfig: Record<string, StatusCfg> = {
  pending: {
    labelColor: 'hsl(var(--muted-foreground))',
    bg: 'transparent', border: 'hsl(var(--border))',
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 16 16" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <circle cx="8" cy="8" r="6" />
      </svg>
    ),
  },
  running: {
    labelColor: 'hsl(var(--primary))',
    bg: 'hsl(var(--primary) / 0.05)', border: 'hsl(var(--primary) / 0.3)',
    icon: (
      <span style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="animate-spin-ring" style={{ width: 12, height: 12, border: '2px solid hsl(var(--primary) / 0.3)', borderTopColor: 'hsl(var(--primary))', borderRadius: '50%', display: 'block' }} />
      </span>
    ),
  },
  success: {
    labelColor: 'hsl(var(--success))',
    bg: 'hsl(var(--success) / 0.05)', border: 'hsl(var(--success) / 0.2)',
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 16 16" style={{ color: 'hsl(var(--success))' }}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l3.5 3.5L13 5" />
      </svg>
    ),
  },
  failed: {
    labelColor: 'hsl(var(--destructive))',
    bg: 'hsl(var(--destructive) / 0.05)', border: 'hsl(var(--destructive) / 0.2)',
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 16 16" style={{ color: 'hsl(var(--destructive))' }}>
        <path strokeLinecap="round" d="M4 4l8 8M12 4l-8 8" />
      </svg>
    ),
  },
  cancelled: {
    labelColor: 'hsl(var(--muted-foreground))',
    bg: 'transparent', border: 'hsl(var(--border))',
    icon: (
      <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <rect x="4" y="7" width="8" height="2" rx="1" />
      </svg>
    ),
  },
  skipped: {
    labelColor: 'hsl(215 20% 48%)',
    bg: 'hsl(222 30% 13%)', border: 'hsl(222 30% 20%)',
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 16 16" style={{ color: 'hsl(215 20% 40%)' }}>
        <path strokeLinecap="round" d="M4 8h5M11 5l3 3-3 3" />
      </svg>
    ),
  },
  blocked: {
    labelColor: 'hsl(38 92% 58%)',
    bg: 'hsl(38 92% 50% / 0.06)', border: 'hsl(38 92% 50% / 0.25)',
    icon: (
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 16 16" style={{ color: 'hsl(38 92% 58%)' }}>
        <rect x="5" y="7" width="6" height="5" rx="1" />
        <path strokeLinecap="round" d="M6 7V5a2 2 0 014 0v2" />
      </svg>
    ),
  },
}

function getGateReason(step: Step): string | null {
  const gateLog = step.logs.find(
    (l: LogEntry) => l.level === 'warning' && l.message.startsWith('[gate]')
  )
  return gateLog?.message ?? null
}

function getFailureReason(step: Step): string | null {
  const errLog = step.logs.slice().reverse().find(
    (l: LogEntry) => l.level === 'error'
  )
  if (!errLog) return null
  // Strip runner prefix like "[openai] " for display
  return errLog.message.replace(/^\[[\w-]+\]\s*/, '')
}

export function StepTimeline({ steps, onRerunStep }: Props) {
  const done = steps.filter((s) => s.status === 'success').length

  return (
    <div className="panel animate-fade-in" style={{ animationDelay: '180ms' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div>
          <p className="panel-title">Etapas de Execução</p>
          <p className="panel-desc">{done} de {steps.length} concluídas</p>
        </div>
        <span style={{
          fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace',
          padding: '0.25rem 0.625rem', borderRadius: '999px',
          background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))',
        }}>
          {done}/{steps.length}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {steps.map((step) => {
          const cfg = statusConfig[step.status] ?? statusConfig.pending
          const eng = engineStyle[step.engine] ?? {}
          const gateReason = step.status === 'skipped' ? getGateReason(step) : null
          const failureReason = step.status === 'failed' ? getFailureReason(step) : null
          const subtitle = gateReason ?? failureReason

          return (
            <div
              key={step.id}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
                padding: '0.75rem 1rem',
                borderRadius: 'calc(var(--radius) - 2px)',
                background: cfg.bg,
                border: `1px solid ${cfg.border}`,
                transition: 'background 0.3s, border-color 0.3s',
                opacity: step.status === 'skipped' ? 0.65 : 1,
              }}
            >
              <div style={{ flexShrink: 0, width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: subtitle ? '2px' : 0 }}>
                {cfg.icon}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: cfg.labelColor }}>{step.name}</span>
                <p style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))', marginTop: '2px' }}>
                  {step.agent}
                </p>
                {subtitle && (
                  <p style={{
                    fontSize: '0.7rem',
                    marginTop: '5px',
                    color: step.status === 'failed' ? 'hsl(var(--destructive))' : 'hsl(215 20% 42%)',
                    fontFamily: 'JetBrains Mono, monospace',
                    lineHeight: 1.4,
                    wordBreak: 'break-word',
                  }}>
                    {subtitle}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                {step.started_at && (
                  <span style={{ fontSize: '0.6875rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))' }}>
                    {step.started_at}
                  </span>
                )}
                {(step.status === 'success' || step.status === 'failed' || step.status === 'skipped') && (
                  <button
                    onClick={() => onRerunStep(step)}
                    title={step.status === 'success' ? 'Reexecutar' : 'Reexecutar a partir daqui'}
                    className="btn btn-ghost btn-sm"
                    style={step.status === 'failed' ? {
                      color: 'hsl(var(--destructive))',
                      border: '1px solid hsl(var(--destructive) / 0.3)',
                      background: 'hsl(var(--destructive) / 0.08)',
                      padding: '2px 8px',
                      borderRadius: '6px',
                    } : undefined}
                  >
                    ↺
                  </button>
                )}
                <span style={{
                  fontSize: '0.6875rem', fontFamily: 'JetBrains Mono, monospace',
                  padding: '0.125rem 0.375rem', borderRadius: '4px',
                  minWidth: '52px', textAlign: 'center',
                  ...eng,
                }}>
                  {step.engine}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
