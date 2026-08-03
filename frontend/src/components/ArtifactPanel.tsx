import { useState } from 'react'
import type { Step, LogEntry } from '../types'

interface Props {
  steps: Step[]
}

const STATUS_STYLE: Record<string, React.CSSProperties> = {
  success: { color: 'hsl(142 71% 52%)', background: 'hsl(142 71% 45% / 0.1)', border: '1px solid hsl(142 71% 45% / 0.3)' },
  failed:  { color: 'hsl(var(--destructive))', background: 'hsl(var(--destructive) / 0.08)', border: '1px solid hsl(var(--destructive) / 0.25)' },
  skipped: { color: 'hsl(215 20% 48%)', background: 'hsl(222 30% 14%)', border: '1px solid hsl(222 30% 22%)' },
}

function getArtifactContent(step: Step): string {
  return (step.logs as LogEntry[])
    .filter((l) => !l.message.startsWith('['))
    .map((l) => l.message)
    .join('\n')
    .trim()
}

export function ArtifactPanel({ steps }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const relevant = steps.filter((s) =>
    s.status === 'success' || s.status === 'failed'
  )
  if (relevant.length === 0) return null

  return (
    <div className="panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
      <p className="panel-title">Artifacts das Etapas</p>

      {relevant.map((step) => {
        const isOpen = !!expanded[step.id]
        const content = getArtifactContent(step)
        const statusStyle = STATUS_STYLE[step.status] ?? STATUS_STYLE.skipped

        return (
          <div
            key={step.id}
            style={{
              borderRadius: '8px',
              border: '1px solid hsl(222 30% 18%)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <button
              onClick={() => setExpanded((prev) => ({ ...prev, [step.id]: !prev[step.id] }))}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.625rem 0.875rem',
                background: 'hsl(222 30% 13%)',
                border: 'none', cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                <span style={{
                  fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', borderRadius: '100px',
                  ...statusStyle,
                }}>
                  {step.status}
                </span>
                <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'hsl(210 40% 88%)' }}>
                  {step.name}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'hsl(215 20% 45%)', fontFamily: 'JetBrains Mono, monospace' }}>
                  {step.agent}
                </span>
              </div>
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="hsl(215 20% 45%)" strokeWidth="2" strokeLinecap="round"
                style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {/* Content */}
            {isOpen && (
              <div style={{ borderTop: '1px solid hsl(222 30% 16%)' }}>
                {content ? (
                  <pre style={{
                    margin: 0, padding: '0.875rem',
                    fontSize: '0.7rem', fontFamily: 'JetBrains Mono, monospace',
                    color: 'hsl(210 40% 78%)', lineHeight: 1.6,
                    maxHeight: '320px', overflowY: 'auto',
                    whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                    background: 'hsl(222 30% 10%)',
                  }}>
                    {content}
                  </pre>
                ) : (
                  <p style={{ padding: '0.875rem', fontSize: '0.75rem', color: 'hsl(215 20% 40%)', margin: 0 }}>
                    Sem conteúdo registrado para esta etapa.
                  </p>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
