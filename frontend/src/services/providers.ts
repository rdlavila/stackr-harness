import type { Provider, ProviderHealth } from '../types'

const BASE = 'http://localhost:8000'

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) throw new Error(`API ${res.status}`)
  return res.json() as Promise<T>
}

export const providersApi = {
  list: () => req<Provider[]>('/providers'),
  healthAll: () => req<ProviderHealth[]>('/providers/health/all'),
  updateApiKey: (id: string, api_key: string) =>
    req<Provider>(`/providers/${id}`, { method: 'PATCH', body: JSON.stringify({ api_key }) }),
  toggleActive: (id: string, active: boolean) =>
    req<Provider>(`/providers/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }),
}
