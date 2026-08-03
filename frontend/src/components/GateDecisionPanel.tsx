import type { Step, LogEntry } from '../types'

interface Props {
  steps: Step[]
}

type DecisionEntry = {
  stepName: string
  type: 'gate' | 'validator'
  message: string
}

function extractDecisions(steps: Step[]): DecisionEntry[] {
  const decisions: DecisionEntry[] = []
  for (const step of steps) {
    for (const log of step.logs as LogEntry[]) {
      if (log.message.startsWith('[gate]')) {
        decisions.push({ stepName: step.name, type: 'gate', message: log.message })
      } else if (log.message.startsWith('[validator]')) {
        decisions.push({ stepName: step.name, type: 'validator', message: log.message })
      }
    }
  }
  return decisions
}

export function GateDecisionPanel({ steps }: Props) {
  const decisions = extractDecisions(steps)
  if (decisions.length === 0) return null

  return (
    <div
      className="panel animate-fade-in"
      style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
    >
      <p className="panel-title" style={{ marginBottom: '0.25rem' }}>Decisões do Gate</p>

      {decisions.map((d, i) => (
        <div
          key={i}
          style={{
            display: 'flex', alignItems: 'flex-start', gap: '0.625rem',
            padding: '0.625rem 0.875rem',
            borderRadius: '6px',
            background: d.type === 'gate'
              ? 'hsl(38 92% 50% / 0.07)'
              : 'hsl(25 95% 53% / 0.07)',
            border: `1px solid ${d.type === 'gate' ? 'hsl(38 92% 50% / 0.25)' : 'hsl(25 95% 53% / 0.25)'}`,
          }}
        >
          {/* Icon */}
          <span style={{ flexShrink: 0, marginTop: '1px' }}>
            {d.type === 'gate' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="hsl(38 92% 58%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="hsl(25 95% 62%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            )}
          </span>

          {/* Message */}
          <p style={{
            fontSize: '0.75rem',
            fontFamily: 'JetBrains Mono, monospace',
            color: d.type === 'gate' ? 'hsl(38 92% 65%)' : 'hsl(25 95% 68%)',
            lineHeight: 1.5,
            wordBreak: 'break-word',
            margin: 0,
          }}>
            {d.message}
          </p>
        </div>
      ))}
    </div>
  )
}
