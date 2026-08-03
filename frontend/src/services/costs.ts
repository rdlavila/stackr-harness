import type { CostSummary, TaskCost } from '../types'

const BASE = 'http://localhost:8000'

async function req<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`API ${res.status}`)
  return res.json() as Promise<T>
}

export const costsApi = {
  summary: () => req<CostSummary>('/costs/summary'),
  tasks: () => req<TaskCost[]>('/costs/tasks'),
  task: (id: string) => req<TaskCost>(`/costs/tasks/${id}`),
}
