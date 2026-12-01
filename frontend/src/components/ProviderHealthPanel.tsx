import { RefreshCwIcon } from 'lucide-react'
import type { ProviderHealth } from '../types'
import { PROVIDER_STATUS } from '../lib/useProviderHealth'
import { Button, Card, CardHeader, Notice, StatusIndicator } from './ui'

interface Props {
  healths: ProviderHealth[]
  loading: boolean
  error: string | null
  lastChecked: Date | null
  onCheck: () => void
}

/** Conectividade de cada provider: situação como ícone + texto, latência à direita. */
export function ProviderHealthPanel({ healths, loading, error, lastChecked, onCheck }: Props) {
  return (
    <Card>
      <CardHeader
        title="Saúde dos providers"
        description={lastChecked && !loading
          ? `Verificado às ${lastChecked.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
          : 'Conectividade dos provedores de modelo'}
        actions={(
          <Button variant="secondary" size="sm" onClick={onCheck} loading={loading}>
            {!loading && <RefreshCwIcon aria-hidden />}
            {loading ? 'Verificando…' : 'Verificar'}
          </Button>
        )}
      />
      <div className="px-5 pt-3 pb-4">
        {error && <Notice>{error}</Notice>}
        {!error && healths.length === 0 && !loading && <p className="text-[13px] text-text-muted">Nenhum provider cadastrado.</p>}
        {healths.length > 0 && (
          <ul>
            {healths.map((h) => {
              const s = PROVIDER_STATUS[h.status] ?? PROVIDER_STATUS.unknown
              return (
                <li key={h.provider_id} className="flex items-center gap-3 border-t border-border-subtle py-2.5 first:border-t-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-text-strong">{h.provider_name}</p>
                    {h.message && <p className="truncate text-[12.5px] text-text-muted" title={h.message}>{h.message}</p>}
                  </div>
                  <StatusIndicator tone={s.tone} label={s.label} size="sm" />
                  <span className="w-16 shrink-0 text-right font-mono text-xs text-text-muted tabular-nums">{h.latency_ms != null ? `${h.latency_ms} ms` : '—'}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}
