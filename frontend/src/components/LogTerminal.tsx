import { useEffect, useRef } from 'react'
import { CircleCheckIcon, CircleXIcon, ChevronRightIcon, TriangleAlertIcon } from 'lucide-react'
import type { LogEntry } from '../types'
import { cn } from '../lib/ui'
import { StatusIndicator } from './ui'

interface Props {
  logs: LogEntry[]
  connected: boolean
}

const LEVEL: Record<string, { icon: typeof ChevronRightIcon; className: string }> = {
  info: { icon: ChevronRightIcon, className: 'text-text-default' },
  success: { icon: CircleCheckIcon, className: 'text-success' },
  error: { icon: CircleXIcon, className: 'text-danger' },
  warning: { icon: TriangleAlertIcon, className: 'text-warning' },
}

/** Log da execução em Geist Mono, sobre superfície clara; rola sozinho até a última linha. */
export function LogTerminal({ logs, connected }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [logs.length])

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-elev-1">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle px-5 py-3">
        <div className="min-w-0">
          <h3 className="text-base leading-6 font-semibold text-text-strong">Log da execução</h3>
          <p className="font-mono text-xs text-text-muted">harness.log</p>
        </div>
        <StatusIndicator tone={connected ? 'success' : 'neutral'} label={connected ? 'Supabase Realtime' : 'Desconectado'} size="sm" />
      </div>

      <div ref={containerRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-subtle px-5 py-4">
        {logs.length === 0 ? (
          <p className="font-mono text-xs text-text-muted">Aguardando logs…</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {logs.map((log) => {
              const level = LEVEL[log.level] ?? LEVEL.info
              const Icon = level.icon
              return (
                <li key={log.id} className={cn('flex gap-2.5 font-mono text-xs leading-5', level.className)}>
                  <span className="shrink-0 text-text-muted tabular-nums">{log.time}</span>
                  <Icon className="mt-0.5 size-3.5 shrink-0 stroke-[1.9]" aria-label={log.level} />
                  <span className="min-w-0 break-all">{log.message}</span>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )
}
