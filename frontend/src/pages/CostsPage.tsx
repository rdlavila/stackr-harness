import { useEffect, useState } from 'react'
import type { CostSummary, TaskCost, StepCost } from '../types'
import { costsApi } from '../services/costs'

function fmt(usd: number) {
  if (usd === 0) return 'US$ 0,00'
  if (usd < 0.0001) return `US$ ${usd.toFixed(8)}`
  if (usd < 0.01)   return `US$ ${usd.toFixed(6)}`
  return `US$ ${usd.toFixed(4)}`
}
function fmtK(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}
function fmtMs(ms: number) {
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`
}

const card: React.CSSProperties = {
  background: 'hsl(222 47% 9%)',
  border: '1px solid hsl(222 30% 18%)',
  borderRadius: '12px',
  padding: '20px 24px',
}

const labelSm: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'hsl(215 20% 48%)',
  marginBottom: '8px',
}

const thS: React.CSSProperties = {
  padding: '10px 16px',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'hsl(215 20% 45%)',
  borderBottom: '1px solid hsl(222 30% 18%)',
  whiteSpace: 'nowrap',
}
const tdS: React.CSSProperties = {
  padding: '13px 16px',
  borderBottom: '1px solid hsl(222 30% 12%)',
  fontSize: '0.875rem',
  color: 'hsl(210 40% 85%)',
  verticalAlign: 'middle',
}

export function CostsPage() {
  const [summary, setSummary] = useState<CostSummary | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    costsApi.summary().then(setSummary).catch(() => {})
  }, [])

  const providerEntries = Object.entries(summary?.by_provider ?? {}).sort((a, b) => b[1] - a[1])
  const agentEntries    = Object.entries(summary?.by_agent    ?? {}).sort((a, b) => b[1] - a[1])
  const modelEntries    = Object.entries(summary?.by_model    ?? {}).sort((a, b) => b[1] - a[1])
  const totalCost = summary?.session_total_usd ?? 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">

      {/* ── Header ─────────────────────────── */}
      <div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'hsl(210 40% 96%)', margin: 0 }}>
          Observabilidade de Custos
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 55%)', marginTop: '4px' }}>
          Consumo de tokens e custo estimado por sessão
        </p>
      </div>

      {/* ── Stat cards ─────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
        <StatCard label="Custo total" value={fmt(totalCost)} accent="hsl(221 83% 63%)" />
        <StatCard label="Tokens totais"       value={fmtK(summary?.session_total_tokens ?? 0)} />
        <StatCard label="Tarefas executadas"  value={String(summary?.task_costs.length ?? 0)} />
        <StatCard label="Providers usados"    value={String(providerEntries.length)} />
      </div>

      {/* ── Breakdowns ─────────────────────── */}
      {(providerEntries.length > 0 || agentEntries.length > 0 || modelEntries.length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          <BreakdownCard title="Por Provider" entries={providerEntries} total={totalCost} />
          <BreakdownCard title="Por Agente"   entries={agentEntries}   total={totalCost} />
          <BreakdownCard title="Por Modelo"   entries={modelEntries}   total={totalCost} />
        </div>
      )}

      {/* ── Task history ───────────────────── */}
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid hsl(222 30% 18%)' }}>
          <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'hsl(210 40% 96%)', margin: 0 }}>
            Histórico por Tarefa
          </p>
        </div>

        {!summary || summary.task_costs.length === 0 ? (
          <div style={{ padding: '40px 24px', textAlign: 'center' }}>
            <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 45%)' }}>
              Nenhuma tarefa executada nesta sessão.
            </p>
          </div>
        ) : (
          <div>
            {summary.task_costs.map((tc) => (
              <TaskRow
                key={tc.task_id}
                tc={tc}
                expanded={expanded === tc.task_id}
                onToggle={() => setExpanded(expanded === tc.task_id ? null : tc.task_id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ── Sub-components ──────────────────────── */

function StatCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={card}>
      <p style={labelSm}>{label}</p>
      <p style={{ fontSize: '1.375rem', fontWeight: 700, fontFamily: 'JetBrains Mono, monospace', color: accent ?? 'hsl(210 40% 96%)', margin: 0 }}>
        {value}
      </p>
    </div>
  )
}

function BreakdownCard({ title, entries, total }: { title: string; entries: [string, number][]; total: number }) {
  return (
    <div style={card}>
      <p style={labelSm}>{title}</p>
      {entries.length === 0 ? (
        <p style={{ fontSize: '0.8125rem', color: 'hsl(215 20% 45%)' }}>—</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {entries.map(([name, cost]) => {
            const pct = total > 0 ? (cost / total) * 100 : 0
            return (
              <div key={name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.8125rem', color: 'hsl(215 20% 65%)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65%' }}>
                    {name}
                  </span>
                  <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(210 40% 90%)' }}>
                    {fmt(cost)}
                  </span>
                </div>
                <div style={{ height: '4px', background: 'hsl(222 30% 16%)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: 'hsl(221 83% 53%)', borderRadius: '4px', transition: 'width 0.4s ease' }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TaskRow({ tc, expanded, onToggle }: { tc: TaskCost; expanded: boolean; onToggle: () => void }) {
  return (
    <div>
      <button
        onClick={onToggle}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', borderBottom: expanded ? 'none' : '1px solid hsl(222 30% 12%)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <svg
            width="12" height="12" fill="currentColor" viewBox="0 0 16 16"
            style={{ color: 'hsl(215 20% 45%)', flexShrink: 0, transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}
          >
            <path d="M6 4l5 4-5 4V4z" />
          </svg>
          <span style={{ fontSize: '0.9375rem', color: 'hsl(210 40% 90%)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {tc.task_title}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexShrink: 0, marginLeft: '16px' }}>
          <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(215 20% 50%)' }}>
            {fmtK(tc.total_tokens)} tok
          </span>
          <span style={{ fontSize: '0.875rem', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600, color: 'hsl(221 83% 65%)' }}>
            {fmt(tc.total_cost_usd)}
          </span>
        </div>
      </button>

      {expanded && tc.step_costs.length > 0 && (
        <div style={{ borderBottom: '1px solid hsl(222 30% 12%)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...thS, paddingLeft: '48px' }}>Etapa</th>
                <th style={thS}>Agente</th>
                <th style={thS}>Modelo</th>
                <th style={{ ...thS, textAlign: 'right' }}>Tokens</th>
                <th style={{ ...thS, textAlign: 'right' }}>Duração</th>
                <th style={{ ...thS, textAlign: 'right' }}>Custo</th>
              </tr>
            </thead>
            <tbody>
              {tc.step_costs.map((sc: StepCost) => (
                <tr key={sc.id}>
                  <td style={{ ...tdS, paddingLeft: '48px', fontWeight: 500, color: 'hsl(210 40% 92%)' }}>{sc.step_name}</td>
                  <td style={{ ...tdS, fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(215 20% 58%)' }}>{sc.agent_name}</td>
                  <td style={{ ...tdS, color: 'hsl(215 20% 58%)' }}>{sc.model_name}</td>
                  <td style={{ ...tdS, textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem' }}>{fmtK(sc.total_tokens)}</td>
                  <td style={{ ...tdS, textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(215 20% 58%)' }}>{fmtMs(sc.duration_ms)}</td>
                  <td style={{ ...tdS, textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(221 83% 65%)' }}>{fmt(sc.estimated_cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
