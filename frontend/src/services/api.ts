import type { Task, GlobalSettings, WorkspaceDir, AppliedFile } from '../types'

const BASE = 'http://localhost:8000'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`API ${res.status}: ${text}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  createTask: (title: string, workspace_path?: string | null) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify({ title, workspace_path: workspace_path ?? null }) }),

  listTasks: () => request<Task[]>('/tasks'),

  getTask: (id: string) => request<Task>(`/tasks/${id}`),

  startTask: (id: string) => request<Task>(`/tasks/${id}/start`, { method: 'POST' }),

  cancelTask: (id: string) => request<Task>(`/tasks/${id}/cancel`, { method: 'POST' }),

  restartTask: (id: string) => request<Task>(`/tasks/${id}/restart`, { method: 'POST' }),

  deleteTask: (id: string) => request<{ deleted: boolean; task_id: string }>(`/tasks/${id}`, { method: 'DELETE' }),

  retryFromStep: (id: string, stepName: string) =>
    request<Task>(`/tasks/${id}/retry-from/${encodeURIComponent(stepName)}`, { method: 'POST' }),

  listAppliedFiles: (id: string) =>
    request<AppliedFile[]>(`/tasks/${id}/applied-files`),
}

export const settingsApi = {
  get: () => request<GlobalSettings>('/settings'),

  update: (data: Partial<GlobalSettings>) =>
    request<GlobalSettings>('/settings', { method: 'PATCH', body: JSON.stringify(data) }),

  listWorkspaceDirs: () => request<WorkspaceDir[]>('/settings/workspace/dirs'),

  createWorkspaceDir: (name: string) =>
    request<WorkspaceDir>('/settings/workspace/dirs', { method: 'POST', body: JSON.stringify({ name }) }),
}
