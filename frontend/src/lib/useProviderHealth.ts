import { useCallback, useEffect, useState } from 'react'
import type { ProviderHealth } from '../types'
import { providersApi } from '../services/providers'

/** Saúde dos providers, verificada ao abrir e sob demanda. */
export function useProviderHealth() {
  const [healths, setHealths] = useState<ProviderHealth[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)

  const check = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setHealths(await providersApi.healthAll())
      setLastChecked(new Date())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao verificar os providers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void check() }, [check])

  return { healths, loading, error, lastChecked, check }
}

export const PROVIDER_STATUS: Record<string, { tone: 'success' | 'danger' | 'warning' | 'neutral'; label: string }> = {
  online: { tone: 'success', label: 'Online' },
  offline: { tone: 'danger', label: 'Fora do ar' },
  rate_limited: { tone: 'warning', label: 'Limite de uso' },
  authentication_error: { tone: 'warning', label: 'Erro de autenticação' },
  unknown: { tone: 'neutral', label: 'Não verificado' },
}
