import type { AIModel, AgentConfig, GlobalSettings } from '../types'

const BASE = 'http://localhost:8000'

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) throw new Error(`API ${res.status}`)
  return res.json() as Promise<T>
}

export const modelsApi = {
  list: () => req<AIModel[]>('/ai-models'),
  create: (body: Omit<AIModel, 'id'>) =>
    req<AIModel>('/ai-models', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, patch: Partial<Omit<AIModel, 'id'>>) =>
    req<AIModel>(`/ai-models/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  delete: (id: string) =>
    fetch(`http://localhost:8000/ai-models/${id}`, { method: 'DELETE' }),
  toggleActive: (id: string, active: boolean) =>
    req<AIModel>(`/ai-models/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }),
}

export const agentConfigsApi = {
  list: () => req<AgentConfig[]>('/agent-configs'),
  create: (body: Omit<AgentConfig, 'enabled'> & { enabled?: boolean }) =>
    req<AgentConfig>('/agent-configs', { method: 'POST', body: JSON.stringify(body) }),
  update: (agentName: string, patch: Partial<AgentConfig>) =>
    req<AgentConfig>(`/agent-configs/${agentName}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  delete: (agentName: string) =>
    fetch(`${BASE}/agent-configs/${agentName}`, { method: 'DELETE' }),
}

export const settingsApi = {
  get: () => req<GlobalSettings>('/settings'),
  update: (s: GlobalSettings) => req<GlobalSettings>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(s),
  }),
}
