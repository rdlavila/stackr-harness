import { useEffect, useState } from 'react'
import type { CostSummary } from '../types'
import { costsApi } from '../services/costs'

interface Props { refreshTrigger?: number }

function fmt(usd: number) {
  if (usd === 0) return 'US$ 0,00'
  if (usd < 0.001) return `US$ ${usd.toFixed(8)}`
  return `US$ ${usd.toFixed(4)}`
}
function fmtK(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

const cardStyle: React.CSSProperties = {
  background: 'hsl(222 47% 6%)',
  border: '1px solid hsl(222 30% 18%)',
  borderRadius: '10px',
  padding: '16px',
}

const labelStyle: React.CSSProperties = {
  fontSize: '0.75rem',
  color: 'hsl(215 20% 55%)',
  marginBottom: '6px',
}

const dividerStyle: React.CSSProperties = {
  height: '1px',
  background: 'hsl(222 30% 18%)',
  margin: '16px 0',
}

export function CostDashboard({ refreshTrigger }: Props) {
  const [summary, setSummary] = useState<CostSummary | null>(null)

  useEffect(() => {
    costsApi.summary().then(setSummary).catch(() => {})
  }, [refreshTrigger])

  const providerEntries = Object.entries(summary?.by_provider ?? {}).sort((a, b) => b[1] - a[1])
  const agentEntries = Object.entries(summary?.by_agent ?? {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="panel">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div>
          <p className="panel-title">Custos da Sessão</p>
          <p className="panel-desc">Consumo acumulado desde o início da sessão</p>
        </div>
        <span style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(215 20% 55%)' }}>
          {summary?.task_costs.length ?? 0} tarefas
        </span>
      </div>

      {/* Metric cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
        <div style={cardStyle}>
          <p style={labelStyle}>Custo total</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 600, fontFamily: 'JetBrains Mono, monospace', color: 'hsl(221 83% 63%)' }}>
            {fmt(summary?.session_total_usd ?? 0)}
          </p>
        </div>
        <div style={cardStyle}>
          <p style={labelStyle}>Tokens totais</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 600, fontFamily: 'JetBrains Mono, monospace', color: 'hsl(210 40% 96%)' }}>
            {fmtK(summary?.session_total_tokens ?? 0)}
          </p>
        </div>
      </div>

      {/* By provider */}
      {providerEntries.length > 0 && (
        <>
          <div style={dividerStyle} />
          <p style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'hsl(215 20% 48%)', marginBottom: '10px' }}>
            Por Provider
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {providerEntries.map(([name, cost]) => (
              <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.875rem', color: 'hsl(215 20% 65%)' }}>{name}</span>
                <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(210 40% 96%)' }}>{fmt(cost)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* By agent */}
      {agentEntries.length > 0 && (
        <>
          <div style={dividerStyle} />
          <p style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'hsl(215 20% 48%)', marginBottom: '10px' }}>
            Por Agente
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {agentEntries.map(([name, cost]) => (
              <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(215 20% 65%)' }}>{name}</span>
                <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(210 40% 96%)' }}>{fmt(cost)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
