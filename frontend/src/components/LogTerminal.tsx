import { useEffect, useRef } from 'react'
import type { LogEntry } from '../types'

interface Props {
  logs: LogEntry[]
  connected: boolean
}

const levelColor: Record<string, string> = {
  info:    'hsl(var(--foreground) / 0.75)',
  success: 'hsl(var(--success))',
  error:   'hsl(var(--destructive))',
  warning: 'hsl(var(--warning))',
}

const levelPrefix: Record<string, string> = {
  info: '›', success: '✓', error: '✗', warning: '⚠',
}

export function LogTerminal({ logs, connected }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [logs.length])

  return (
    <div
      className="scanlines animate-fade-in"
      style={{
        display: 'flex', flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
        borderRadius: 'var(--radius)',
        background: 'hsl(220 47% 4%)',
        border: '1px solid hsl(var(--border))',
        animationDelay: '240ms',
      }}
    >
      {/* Terminal header */}
      <div
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', borderBottom: '1px solid hsl(var(--border))', flexShrink: 0 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'hsl(0 72% 51% / 0.6)', display: 'block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'hsl(38 92% 50% / 0.6)', display: 'block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'hsl(142 71% 45% / 0.6)', display: 'block' }} />
          <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))', marginLeft: '0.5rem' }}>harness.log</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span
            className={connected ? 'animate-pulse-dot' : ''}
            style={{ width: 6, height: 6, borderRadius: '50%', background: connected ? 'hsl(var(--success))' : 'hsl(var(--muted-foreground))', display: 'block' }}
          />
          <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))' }}>
            {connected ? 'supabase realtime' : 'desconectado'}
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          padding: '1rem',
        }}
      >
        {logs.length === 0 ? (
          <p style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground) / 0.5)' }}>
            Aguardando logs<span className="cursor-blink" />
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            {logs.map((log) => (
              <div
                key={log.id}
                style={{ display: 'flex', gap: '0.625rem', fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', lineHeight: 1.6, color: levelColor[log.level] ?? levelColor.info }}
              >
                <span style={{ flexShrink: 0, color: 'hsl(var(--muted-foreground) / 0.4)' }}>[{log.time}]</span>
                <span style={{ flexShrink: 0, color: 'hsl(var(--muted-foreground) / 0.6)' }}>{levelPrefix[log.level]}</span>
                <span style={{ wordBreak: 'break-all' }}>{log.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
