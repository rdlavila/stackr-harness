import { useEffect, useRef } from 'react'
import type { OrchestratorEvent, Task } from '../types'
import { useOrchestratorEvents } from '../services/orchestratorRealtime'

interface Props {
  task: Task
}

// ── Status badge ─────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, { label: string; color: string; bg: string; border: string }> = {
  running:   { label: 'Running',   color: 'hsl(221 83% 70%)', bg: 'hsl(221 83% 53% / 0.12)', border: 'hsl(221 83% 53% / 0.35)' },
  failed:    { label: 'Blocked',   color: 'hsl(0 72% 65%)',   bg: 'hsl(0 72% 50% / 0.10)',   border: 'hsl(0 72% 50% / 0.3)'   },
  success:   { label: 'Completed', color: 'hsl(142 71% 52%)', bg: 'hsl(142 71% 45% / 0.12)', border: 'hsl(142 71% 45% / 0.3)' },
  cancelled: { label: 'Cancelled', color: 'hsl(215 20% 55%)', bg: 'hsl(222 30% 14%)',        border: 'hsl(222 30% 22%)'        },
  pending:   { label: 'Waiting',   color: 'hsl(215 20% 55%)', bg: 'hsl(222 30% 14%)',        border: 'hsl(222 30% 22%)'        },
}

// ── Event icon + color ────────────────────────────────────────────────────────

function EventIcon({ status }: { status: OrchestratorEvent['status'] }) {
  const cfg = {
    info:    { color: 'hsl(221 83% 65%)',  icon: '◉' },
    success: { color: 'hsl(142 71% 52%)',  icon: '✓' },
    warning: { color: 'hsl(38 92% 58%)',   icon: '⚡' },
    error:   { color: 'hsl(0 72% 62%)',    icon: '✕' },
    blocked: { color: 'hsl(215 20% 42%)',  icon: '🔒' },
  }[status] ?? { color: 'hsl(215 20% 50%)', icon: '·' }

  return (
    <span style={{
      fontSize: '0.75rem', color: cfg.color,
      width: '16px', textAlign: 'center', flexShrink: 0, lineHeight: 1,
    }}>
      {cfg.icon}
    </span>
  )
}

function eventTextColor(status: OrchestratorEvent['status']): string {
  return {
    info:    'hsl(210 40% 80%)',
    success: 'hsl(142 71% 60%)',
    warning: 'hsl(38 92% 65%)',
    error:   'hsl(0 72% 68%)',
    blocked: 'hsl(215 20% 45%)',
  }[status] ?? 'hsl(210 40% 80%)'
}

// ── Component ─────────────────────────────────────────────────────────────────

export function OrchestratorPanel({ task }: Props) {
  const { events, loading } = useOrchestratorEvents(task.id)
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to latest event
  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [events.length])

  const badge = STATUS_BADGE[task.status] ?? STATUS_BADGE.pending
  const nextActionEvent = [...events].reverse().find((e) => e.type === 'orchestrator_next_action')

  return (
    <div className="panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
        <div>
          <p className="panel-title" style={{ margin: 0 }}>Orchestrator</p>
          <p className="panel-desc" style={{ margin: '2px 0 0' }}>Controle inteligente da execução</p>
        </div>
        <span style={{
          fontSize: '0.7rem', fontWeight: 600, padding: '4px 10px', borderRadius: '100px',
          whiteSpace: 'nowrap', letterSpacing: '0.04em',
          color: badge.color, background: badge.bg, border: `1px solid ${badge.border}`,
        }}>
          {badge.label}
        </span>
      </div>

      {/* Event list */}
      {loading && events.length === 0 ? (
        <p style={{ fontSize: '0.8125rem', color: 'hsl(215 20% 45%)', margin: 0 }}>Aguardando eventos…</p>
      ) : events.length === 0 ? (
        <p style={{ fontSize: '0.8125rem', color: 'hsl(215 20% 45%)', margin: 0 }}>Nenhum evento registrado.</p>
      ) : (
        <div
          ref={scrollRef}
          style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}
        >
          {events.map((ev) => (
            <div
              key={ev.id}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: '8px',
                padding: '5px 8px', borderRadius: '6px',
                background: ev.status === 'blocked' ? 'hsl(222 30% 12%)' : 'transparent',
              }}
            >
              <EventIcon status={ev.status} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: '0.8125rem', color: eventTextColor(ev.status), lineHeight: 1.4 }}>
                  {ev.message}
                </span>
                {ev.reason && ev.status === 'error' && (
                  <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: 'hsl(0 72% 50%)', fontFamily: 'JetBrains Mono, monospace', lineHeight: 1.4 }}>
                    {ev.reason.length > 120 ? ev.reason.slice(0, 120) + '…' : ev.reason}
                  </p>
                )}
              </div>
              <span style={{ fontSize: '0.65rem', color: 'hsl(215 20% 35%)', fontFamily: 'JetBrains Mono, monospace', flexShrink: 0, marginTop: '2px' }}>
                {new Date(ev.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Next action card */}
      {nextActionEvent && (
        <div style={{
          padding: '10px 14px', borderRadius: '8px',
          background: 'hsl(38 92% 50% / 0.07)',
          border: '1px solid hsl(38 92% 50% / 0.25)',
          display: 'flex', alignItems: 'flex-start', gap: '8px',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="hsl(38 92% 58%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <div>
            <p style={{ margin: '0 0 2px', fontSize: '0.7rem', fontWeight: 600, color: 'hsl(38 92% 58%)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Próxima ação
            </p>
            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'hsl(38 92% 75%)', lineHeight: 1.5 }}>
              {nextActionEvent.message}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
