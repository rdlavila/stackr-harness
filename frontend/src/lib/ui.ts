// Utilitários do Design System Stackr no Harness (classes, formatação e textos de status).

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

export type StatusTone = 'success' | 'progress' | 'warning' | 'danger' | 'neutral' | 'info'

/** Situação de tarefa e etapa, com o texto em português. */
export const RUN_STATUS: Record<string, { tone: StatusTone; label: string }> = {
  pending: { tone: 'neutral', label: 'Aguardando' },
  running: { tone: 'progress', label: 'Em execução' },
  success: { tone: 'success', label: 'Concluída' },
  failed: { tone: 'danger', label: 'Falhou' },
  cancelled: { tone: 'neutral', label: 'Cancelada' },
  skipped: { tone: 'neutral', label: 'Pulada' },
  blocked: { tone: 'warning', label: 'Bloqueada' },
}

// ── Formulários ───────────────────────────────────────────────────────────────

export const fieldClass =
  'h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-text-strong outline-none transition-[border-color,box-shadow] placeholder:text-text-muted focus:border-brand-600 focus:ring-3 focus:ring-brand-50 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted'

// ── Tabelas ───────────────────────────────────────────────────────────────────
// Cabeçalho 12.5px medium muted, sem caixa alta e sem faixa cinza; linhas de 48px.

export const th = 'h-10 px-3.5 text-left text-[12.5px] font-medium whitespace-nowrap text-text-muted'
export const thRight = `${th} text-right`
export const td = 'h-12 border-t border-border-subtle px-3.5 text-[13.5px] text-text-default'
export const tdNum = `${td} text-right tabular-nums`

// ── Formatação ────────────────────────────────────────────────────────────────

export function formatUsd(usd: number) {
  if (usd === 0) return 'US$ 0,00'
  const digits = usd < 0.0001 ? 6 : usd < 0.01 ? 5 : usd < 1 ? 4 : 2
  return `US$ ${usd.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

export function formatTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`
  if (n >= 1_000) return `${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return n.toLocaleString('pt-BR')
}

export function formatMs(ms: number) {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`
}

export function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`
}

// ── Séries ────────────────────────────────────────────────────────────────────

/** Caminho SVG suave (Catmull-Rom convertida em Bézier) para uma série, e o último ponto dela. */
export function smoothPath(values: number[], width: number, height: number, pad = 2) {
  const max = Math.max(...values)
  const min = Math.min(...values)
  const range = max - min || 1
  const points = values.map((v, i) => [
    values.length > 1 ? (i / (values.length - 1)) * width : width / 2,
    height - pad - ((v - min) / range) * (height - pad * 2),
  ])
  let path = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1y = Math.min(height, Math.max(0, p1[1] + (p2[1] - p0[1]) / 6))
    const c2y = Math.min(height, Math.max(0, p2[1] - (p3[1] - p1[1]) / 6))
    path += ` C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`
  }
  return { path, end: points[points.length - 1] }
}

/**
 * Variação do último ponto da série contra a média dos anteriores, em %.
 * Para custo, subir é ruim (vermelho) e cair é bom (verde). Precisa de ao menos 2 pontos.
 */
export function costDelta(values: number[]) {
  if (values.length < 2) return undefined
  const last = values[values.length - 1]
  const previous = values.slice(0, -1)
  const average = previous.reduce((a, b) => a + b, 0) / previous.length
  if (average === 0) return undefined
  const pct = ((last - average) / average) * 100
  const rounded = Math.round(pct)
  return {
    label: `${rounded > 0 ? '+' : ''}${rounded.toLocaleString('pt-BR')}%`,
    tone: rounded > 0 ? ('danger' as const) : rounded < 0 ? ('success' as const) : ('neutral' as const),
    direction: rounded > 0 ? ('up' as const) : rounded < 0 ? ('down' as const) : ('flat' as const),
  }
}
