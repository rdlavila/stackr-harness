import { useEffect, useState } from 'react'
import type { ProviderHealth } from '../types'
import { providersApi } from '../services/providers'

const STATUS: Record<string, { dot: string; label: string; color: string }> = {
  online:               { dot: 'hsl(142 71% 45%)', label: 'Online',     color: 'hsl(142 71% 52%)' },
  offline:              { dot: 'hsl(0 72% 51%)',   label: 'Offline',    color: 'hsl(0 72% 58%)' },
  rate_limited:         { dot: 'hsl(38 92% 50%)',  label: 'Rate Limit', color: 'hsl(38 92% 55%)' },
  authentication_error: { dot: 'hsl(38 92% 50%)',  label: 'Auth Error', color: 'hsl(38 92% 55%)' },
  unknown:              { dot: 'hsl(215 20% 45%)', label: 'Unknown',    color: 'hsl(215 20% 55%)' },
}

function fmtTime(d: Date) {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function ProviderHealthPanel() {
  const [healths, setHealths] = useState<ProviderHealth[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)
  const [flashKey, setFlashKey] = useState(0)

  async function check() {
    setLoading(true)
    setError(null)
    try {
      const data = await providersApi.healthAll()
      setHealths(data)
      setLastChecked(new Date())
      setFlashKey((k) => k + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao verificar providers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { check() }, [])

  return (
    <div className="panel">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div>
          <p className="panel-title">Provider Health</p>
          <p className="panel-desc">Status de conectividade dos provedores</p>
          {lastChecked && !loading && (
            <p style={{ fontSize: '0.6875rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))', marginTop: '4px' }}>
              Verificado às {fmtTime(lastChecked)}
            </p>
          )}
        </div>
        <button onClick={check} disabled={loading} className="btn btn-ghost btn-sm">
          {loading
            ? <span className="animate-spin-ring" style={{ width: 12, height: 12, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', display: 'block' }} />
            : <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 16 16" strokeWidth="1.5">
                <path strokeLinecap="round" d="M2 8a6 6 0 1 1 1.5 4M2 12V8h4" />
              </svg>
          }
          {loading ? 'Verificando…' : 'Verificar'}
        </button>
      </div>

      {error && (
        <p style={{ fontSize: '0.8125rem', color: 'hsl(var(--destructive))', marginBottom: '1rem' }}>
          {error}
        </p>
      )}

      <div key={flashKey} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }} className="animate-fade-in">
        {healths.map((h) => {
          const s = STATUS[h.status] ?? STATUS.unknown
          return (
            <div
              key={h.provider_id}
              style={{
                background: 'hsl(var(--background))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 'calc(var(--radius) - 2px)',
                padding: '14px 16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span
                  className={h.status === 'online' ? 'animate-pulse-dot' : ''}
                  style={{ width: 8, height: 8, borderRadius: '50%', background: s.dot, flexShrink: 0 }}
                />
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'hsl(var(--foreground))', lineHeight: 1.2 }}>
                  {h.provider_name}
                </span>
              </div>
              <p style={{ fontSize: '0.75rem', fontWeight: 600, color: s.color, marginBottom: h.message ? '4px' : 0 }}>
                {s.label}
              </p>
              {h.message && (
                <p style={{ fontSize: '0.7rem', color: 'hsl(var(--muted-foreground))', lineHeight: 1.4 }}>
                  {h.message}
                </p>
              )}
              {h.latency_ms != null && (
                <p style={{ fontSize: '0.7rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(var(--muted-foreground))', marginTop: '2px' }}>
                  {h.latency_ms}ms
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
