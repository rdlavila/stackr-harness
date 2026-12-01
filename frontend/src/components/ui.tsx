// Peças do Design System Stackr usadas em todas as telas do Harness.
// Referência: stackr-os/packages/ui (button, page-header, kpi-tile, status-indicator, meter)
// e a proposta aprovada (https://claude.ai/artifact/EixeW22FKuk2Vkp3jiYCno).
import { useEffect, type ButtonHTMLAttributes, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleDotIcon,
  CircleXIcon,
  LoaderCircleIcon,
  MinusIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { cn, fieldClass, RUN_STATUS, smoothPath, type StatusTone } from '../lib/ui'

// ── Botões ────────────────────────────────────────────────────────────────────
// Primário em vidro com tinta azul; secundário em vidro claro; nada de pílula (raio 6px).

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'md' | 'sm' | 'icon'

const buttonVariant: Record<ButtonVariant, string> = {
  primary: 'bg-primary glass-tint text-white hover:brightness-105',
  secondary: 'glass-button text-text-strong hover:bg-white/90',
  ghost: 'text-text-default hover:bg-surface-hover hover:text-text-strong',
  danger: 'glass-button text-danger hover:bg-danger-subtle',
}

const buttonSize: Record<ButtonSize, string> = {
  md: 'h-9 gap-2 px-3.5 text-[13.5px] [&_svg]:size-4',
  sm: 'h-8 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5',
  icon: 'size-8 [&_svg]:size-4',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md font-semibold whitespace-nowrap transition-[background-color,color,filter] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
        buttonVariant[variant],
        buttonSize[size],
        className,
      )}
      {...props}
    >
      {loading && <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden />}
      {children}
    </button>
  )
}

// ── Status ────────────────────────────────────────────────────────────────────
// Ícone de traço fino + texto na cor do estado, sem caixinha de fundo.

const statusText: Record<StatusTone, string> = {
  success: 'text-success',
  progress: 'text-brand-600',
  warning: 'text-warning',
  danger: 'text-danger',
  neutral: 'text-text-muted',
  info: 'text-brand-600',
}

const statusIcon: Record<StatusTone, ComponentType<{ className?: string }>> = {
  success: CircleCheckIcon,
  progress: LoaderCircleIcon,
  warning: TriangleAlertIcon,
  danger: CircleXIcon,
  neutral: CircleDashedIcon,
  info: CircleDotIcon,
}

export function StatusIndicator({ tone, label, size = 'md', className }: { tone: StatusTone; label: string; size?: 'sm' | 'md'; className?: string }) {
  const Icon = statusIcon[tone]
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium whitespace-nowrap', size === 'sm' ? 'text-xs' : 'text-[13px]', statusText[tone], className)}>
      <Icon className={cn('shrink-0 stroke-[1.9]', size === 'sm' ? 'size-3.5' : 'size-4', tone === 'progress' && 'animate-spin motion-reduce:animate-none')} aria-hidden />
      <span>{label}</span>
    </span>
  )
}

export function RunStatus({ status, size }: { status: string; size?: 'sm' | 'md' }) {
  const s = RUN_STATUS[status] ?? { tone: 'neutral' as const, label: status }
  return <StatusIndicator tone={s.tone} label={s.label} size={size} />
}

// ── Cabeçalho fixo de vidro da folha ─────────────────────────────────────────

/** Barra fixa no topo da folha: onde você está à esquerda, ações à direita. O conteúdo rola por baixo. */
export function SheetBar({ section, detail, actions }: { section: string; detail?: string; actions?: ReactNode }) {
  return (
    <div className="glass sticky top-0 z-20 -mx-8 mb-6 flex h-14 items-center justify-between gap-3 rounded-t-2xl px-8 shadow-[inset_0_-1px_0_var(--border-subtle)]">
      <nav aria-label="Você está em" className="flex min-w-0 items-center gap-1.5 text-[13px] text-text-muted">
        <span className="truncate">Dev Harness</span>
        <span aria-hidden>/</span>
        <span className={cn('truncate', detail ? '' : 'font-medium text-text-default')}>{section}</span>
        {detail && (
          <>
            <span aria-hidden>/</span>
            <span className="truncate font-medium text-text-default">{detail}</span>
          </>
        )}
      </nav>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

// ── Cabeçalho de página ──────────────────────────────────────────────────────

/** Sobrelinha azul de 13px (sem caixa alta), título de 28px, descrição curta, ações alinhadas à base. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-[13px] font-medium text-brand-600">{eyebrow}</p>}
        <h1 className="text-[28px] leading-9 font-semibold tracking-[-0.02em] text-text-strong">{title}</h1>
        {description && <div className="mt-1 max-w-[78ch] text-sm text-text-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Rótulo de seção em frase normal, 14px semibold. */
export function SectionTitle({ children, description, actions }: { children: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base leading-6 font-semibold text-text-strong">{children}</h2>
        {description && <p className="mt-0.5 text-[13px] text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

// ── Resumo de hoje ────────────────────────────────────────────────────────────

/** Uma frase calculada dos dados reais da tela, com uma ação opcional em vidro claro. */
export function Brief({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-label="Resumo de hoje" className="flex flex-wrap items-center gap-4 rounded-lg bg-[linear-gradient(110deg,#DCEAFE,#EEF4FE_60%,#E6F6FB)] px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-text-strong">Resumo de hoje</p>
        <p className="mt-0.5 max-w-[80ch] text-sm leading-relaxed text-text-default">{children}</p>
      </div>
      {action}
    </section>
  )
}

/** Botão do resumo: vidro claro translúcido sobre o gradiente azul. */
export function BriefAction({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-white/55 px-3.5 text-[13px] font-semibold text-brand-600 shadow-[inset_0_1px_0_#FFFFFF,inset_0_0_0_1px_rgb(255_255_255/0.7),0_2px_8px_rgb(29_100_219/0.12)] backdrop-blur-md transition-colors hover:bg-white/80 disabled:opacity-50 [&_svg]:size-3.5"
      {...props}
    >
      {children}
    </button>
  )
}

// ── Indicadores ───────────────────────────────────────────────────────────────

type DeltaTone = 'success' | 'danger' | 'neutral'
const deltaColor: Record<DeltaTone, string> = { success: 'text-success', danger: 'text-danger', neutral: 'text-brand-600' }

/** Faixa única de indicadores divididos por linhas finas, sem caixa por indicador. */
export function KpiStrip({ children }: { children: ReactNode }) {
  return (
    <div className="grid divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface shadow-elev-1 sm:grid-cols-2 sm:divide-y-0 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:divide-x">
      {children}
    </div>
  )
}

/**
 * Indicador: rótulo de 13px, número de 30px tabular, variação em texto colorido com seta,
 * nota e linha de tendência. A barra só aparece quando o número é uma proporção real;
 * a tendência e a variação só quando há uma série real (nunca inventadas).
 */
export function KpiTile({
  label,
  value,
  unit,
  delta,
  note,
  bar,
  trend,
}: {
  label: string
  value: ReactNode
  unit?: string
  delta?: { label: string; tone?: DeltaTone; direction?: 'up' | 'down' | 'flat' }
  note?: ReactNode
  bar?: number
  trend?: number[]
}) {
  const Arrow = delta?.direction === 'down' ? ArrowDownRightIcon : delta?.direction === 'flat' ? MinusIcon : ArrowUpRightIcon
  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-5 py-4">
      <span className="truncate text-[13px] text-text-muted">{label}</span>
      <span className="truncate text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] text-text-strong tabular-nums">
        {value}
        {unit && <span className="ml-1 text-[13px] font-medium tracking-normal text-text-muted">{unit}</span>}
      </span>
      {bar != null && <Meter value={bar} className="mt-1.5" />}
      {trend && trend.length >= 2 && <Sparkline values={trend} tone={delta?.tone} />}
      {(delta || note) && (
        <div className="flex min-w-0 items-center gap-2 whitespace-nowrap">
          {delta && (
            <span className={cn('inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums', deltaColor[delta.tone ?? 'neutral'])}>
              <Arrow className="size-3.5 stroke-[2.2]" aria-hidden />
              {delta.label}
            </span>
          )}
          {note && <span className="truncate text-[12.5px] text-text-muted">{note}</span>}
        </div>
      )}
    </div>
  )
}

/** Linha curta de tendência com o último ponto marcado, na mesma cor da variação (azul do logo quando neutra). */
const sparkColor: Record<DeltaTone, string> = { success: 'text-success', danger: 'text-danger', neutral: 'text-brand-500' }

export function Sparkline({ values, tone = 'neutral' }: { values: number[]; tone?: DeltaTone }) {
  const W = 120
  const H = 28
  const { path, end } = smoothPath(values, W, H, 3)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn('mt-1 h-7 w-[120px] overflow-visible', sparkColor[tone])} aria-hidden>
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={end[0]} cy={end[1]} r="2.5" fill="currentColor" />
    </svg>
  )
}

/** Barra de proporção (0 a 100). Sempre ao lado do valor escrito. */
export function Meter({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'success' | 'danger' | 'warning' }) {
  const width = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  const fill = { brand: 'bg-brand-500', success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning' }[tone]
  return (
    <span aria-hidden className={cn('relative block h-1 overflow-hidden rounded-[3px] bg-surface-muted', className)}>
      <span className={cn('block h-full rounded-[3px] transition-[width] duration-500', fill)} style={{ width: `${width}%` }} />
    </span>
  )
}

// ── Cartões ───────────────────────────────────────────────────────────────────

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-lg border border-border-subtle bg-surface shadow-elev-1', className)}>{children}</section>
}

export function CardHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
      <div className="min-w-0">
        <h3 className="text-base leading-6 font-semibold text-text-strong">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Lista de pares rótulo/valor, como no detalhe da proposta. */
export function DetailList({ items, className }: { items: Array<[string, ReactNode]>; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[13.5px]', className)}>
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-text-muted">{label}</dt>
          <dd className="min-w-0 truncate font-medium text-text-strong">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Notice({ tone = 'danger', children }: { tone?: 'danger' | 'warning' | 'info'; children: ReactNode }) {
  const style = {
    danger: 'border-danger/30 bg-danger-subtle',
    warning: 'border-warning/30 bg-warning-subtle',
    info: 'border-brand-600/25 bg-brand-50',
  }[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex items-start gap-2 rounded-md border px-4 py-3 text-[13.5px] text-text-default', style)}>
      <CircleAlertIcon className={cn('mt-0.5 size-4 shrink-0', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-brand-600')} aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-text-muted">{children}</p>
}

export function Loading({ label = 'Carregando' }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 py-10 text-sm text-text-muted" role="status">
      <LoaderCircleIcon className="size-4 animate-spin text-brand-600 motion-reduce:animate-none" aria-hidden />
      {label}
    </p>
  )
}

// ── Formulários ───────────────────────────────────────────────────────────────
// Rótulo acima, ajuda abaixo, contorno border-strong e foco com anel azul.

export function Field({ label, hint, htmlFor, children, className }: { label: string; hint?: ReactNode; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-text-strong">{label}</label>
      {children}
      {hint && <span className="text-[12.5px] text-text-muted">{hint}</span>}
    </div>
  )
}

export function Input({ mono, className, ...props }: ComponentProps<'input'> & { mono?: boolean }) {
  return <input className={cn(fieldClass, mono && 'font-mono text-[13px]', className)} {...props} />
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(fieldClass, 'cursor-pointer pr-8', className)} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ mono, className, ...props }: ComponentProps<'textarea'> & { mono?: boolean }) {
  return <textarea className={cn(fieldClass, 'h-auto py-2.5 leading-[21px]', mono && 'font-mono text-[13px]', className)} {...props} />
}

/** Chave liga/desliga com cantos de 5px (não pílula). */
export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; description?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cn('flex items-start gap-3 select-none', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={description ? label : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-px h-5 w-9 shrink-0 cursor-pointer rounded-[5px] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30', checked ? 'bg-brand-600' : 'bg-border-strong')}
      >
        <span className={cn('absolute top-0.5 size-4 rounded-[3px] bg-white shadow-elev-1 transition-[left]', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-text-strong">{label}</span>
        {description && <span className="block text-[12.5px] text-text-muted">{description}</span>}
      </span>
    </label>
  )
}

/** Abas de filtro com sublinhado azul no item ativo. */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: Array<{ id: T; label: string; count?: number }>; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-0.5 border-b border-border-subtle">
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              '-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-2.5 py-2 text-[13px] font-medium transition-colors',
              active ? 'border-brand-600 text-text-strong' : 'border-transparent text-text-muted hover:text-text-strong',
            )}
          >
            {item.label}
            {item.count != null && <span className="text-[12px] text-text-muted tabular-nums">{item.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ── Diálogo ───────────────────────────────────────────────────────────────────

export function Dialog({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // Portal no body: a folha usa backdrop-filter, que prenderia o "fixed" dentro dela.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(16_24_40/0.32)] p-6"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-surface shadow-elev-3">
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-6 py-4">
          <h2 className="text-xl leading-7 font-semibold text-text-strong">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fechar"><XIcon aria-hidden /></Button>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border-subtle px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

