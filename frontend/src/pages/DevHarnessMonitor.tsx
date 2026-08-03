import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Task, Step, RealtimeEvent, LogEntry, StepCostInfo, WorkspaceDir } from '../types'
import { api, settingsApi } from '../services/api'
import { useTaskRealtime } from '../services/taskRealtime'
import { TaskHeader } from '../components/TaskHeader'
import { TaskActions } from '../components/TaskActions'
import { TaskProgress } from '../components/TaskProgress'
import { StepTimeline } from '../components/StepTimeline'
import { LogTerminal } from '../components/LogTerminal'
import { ChangedFiles } from '../components/ChangedFiles'
import { CurrentExecutionPanel } from '../components/CurrentExecutionPanel'
import { ProviderHealthPanel } from '../components/ProviderHealthPanel'
import { CostDashboard } from '../components/CostDashboard'
import { OrchestratorPanel } from '../components/OrchestratorPanel'
import { ArtifactPanel } from '../components/ArtifactPanel'

export function DevHarnessMonitor() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(false)
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [lastStepCost, setLastStepCost] = useState<StepCostInfo | null>(null)
  const [costRefresh, setCostRefresh] = useState(0)
  const [workspaceDirs, setWorkspaceDirs] = useState<WorkspaceDir[]>([])
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('')
  const [newFolderName, setNewFolderName] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const leftColRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const left = leftColRef.current
    const term = terminalRef.current
    if (!left || !term) return
    const sync = () => { term.style.height = left.offsetHeight + 'px' }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(left)
    return () => ro.disconnect()
  })

  useEffect(() => {
    api.listTasks().then((items) => {
      setTasks(items)
    }).catch(() => {})
    settingsApi.listWorkspaceDirs().then(setWorkspaceDirs).catch(() => {})
  }, [])

  async function refreshWorkspaceDirs() {
    try {
      const dirs = await settingsApi.listWorkspaceDirs()
      setWorkspaceDirs(dirs)
    } catch { /* workspace_root não configurado ainda */ }
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault()
    if (!newFolderName.trim()) return
    setCreatingFolder(true)
    try {
      const created = await settingsApi.createWorkspaceDir(newFolderName.trim())
      await refreshWorkspaceDirs()
      setSelectedWorkspace(created.path)
      setNewFolderName('')
      setShowNewFolder(false)
    } catch { /* silencioso */ } finally {
      setCreatingFolder(false)
    }
  }

  function handleTitleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setNewTitle(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    const lineHeight = 20
    const maxHeight = lineHeight * 6 + 20
    el.style.height = Math.min(el.scrollHeight, maxHeight) + 'px'
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }

  const handleRealtimeEvent = useCallback((event: RealtimeEvent) => {
    setTasks((prev) => prev.map((task) => {
      if (event.task_id && task.id !== event.task_id) return task

      const next = { ...task, steps: task.steps.map((s) => ({ ...s })), logs: [...task.logs] }
      switch (event.type) {
        case 'task_started':
          next.status = 'running'
          break
        case 'step_started':
          next.steps = next.steps.map((s) =>
            s.id === event.step_id ? { ...s, status: 'running', started_at: new Date().toLocaleTimeString('pt-BR') } : s
          )
          break
        case 'log_added':
          if (event.log) {
            const entry: LogEntry = event.log
            next.logs = [...next.logs, entry]
            next.steps = next.steps.map((s) =>
              s.id === event.step_id ? { ...s, logs: [...s.logs, entry] } : s
            )
          }
          break
        case 'step_completed':
          next.steps = next.steps.map((s) =>
            s.id === event.step_id ? { ...s, status: 'success', finished_at: new Date().toLocaleTimeString('pt-BR') } : s
          )
          if (event.cost) { setLastStepCost(event.cost); setCostRefresh((n) => n + 1) }
          break
        case 'task_completed':
          next.status = 'success'
          setCostRefresh((n) => n + 1)
          break
        case 'task_failed':
          next.status = event.reason === 'cancelled' ? 'cancelled' : 'failed'
          break
      }
      return next
    }))
  }, [])

  const activeTask = useMemo(() => {
    return (
      tasks.find((t) => t.status === 'running')
      ?? tasks.find((t) => t.status === 'pending')
      ?? tasks[tasks.length - 1]
      ?? null
    )
  }, [tasks])
  useEffect(() => {
    setLastStepCost(null)
  }, [activeTask?.id])

  useTaskRealtime(activeTask?.id ?? null, handleRealtimeEvent, setRealtimeConnected)

  const progress = useMemo(() => {
    if (!activeTask) return 0
    return Math.round(activeTask.steps.filter((s) => s.status === 'success').length / activeTask.steps.length * 100)
  }, [activeTask])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) return
    setLoading(true)
    try {
      const created = await api.createTask(newTitle.trim(), selectedWorkspace || null)
      setNewTitle('')
      setTasks((prev) => {
        const next = [...prev.filter((t) => t.id !== created.id), created]
        return next.sort((a, b) => a.created_at.localeCompare(b.created_at))
      })
    } finally { setLoading(false) }
  }

  async function refreshTasks() {
    try {
      const items = await api.listTasks()
      setTasks(items)
    } catch { /* silencioso */ }
  }

  async function handleStartTask(taskId: string) {
    setLoading(true)
    try {
      await api.startTask(taskId)
    } catch { /* estado atualizado via Realtime */ } finally {
      setLoading(false)
      await refreshTasks()
    }
  }

  async function handleCancelTask(taskId: string) {
    setLoading(true)
    try {
      await api.cancelTask(taskId)
    } catch { /* silencioso */ } finally {
      setLoading(false)
      await refreshTasks()
    }
  }

  async function handleRestartTask(taskId: string) {
    setLoading(true)
    try {
      await api.restartTask(taskId)
    } catch { /* silencioso */ } finally {
      setLoading(false)
      await refreshTasks()
    }
  }

  async function handleRetryFromStep(step: Step) {
    if (!activeTask) return
    // Não reexecutar steps que já estão rodando
    if (activeTask.status === 'running') return
    setLoading(true)
    try {
      const updated = await api.retryFromStep(activeTask.id, step.name)
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    } catch { /* silencioso */ } finally {
      setLoading(false)
    }
  }

  async function handleDelete(taskId: string) {
    const task = tasks.find((t) => t.id === taskId)
    if (!task || task.status === 'running') return
    setLoading(true)
    try {
      await api.deleteTask(taskId)
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
    } catch { /* silencioso */ } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'hsl(var(--foreground))', margin: 0 }}>Monitor</h1>
        <p style={{ fontSize: '0.875rem', color: 'hsl(var(--muted-foreground))', marginTop: '4px' }}>
          Orquestração local de agentes de IA
        </p>
      </div>

      <div className="panel">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.75rem' }}>
          <div>
            <p className="panel-title" style={{ marginBottom: '2px' }}>Nova Tarefa</p>
            <p className="panel-desc">Descreva o que os agentes devem executar</p>
          </div>
        </div>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
            <textarea
              ref={textareaRef}
              value={newTitle}
              onChange={handleTitleChange}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleCreate(e as any) } }}
              placeholder="Ex: Criar módulo de autenticação com JWT…"
              className="input-field input-field-mono"
              rows={2}
              style={{ flex: 1, resize: 'none', overflowY: 'hidden', lineHeight: '20px', paddingTop: '10px', paddingBottom: '10px' }}
            />
            <button type="submit" disabled={loading || !newTitle.trim()} className="btn btn-primary" style={{ flexShrink: 0 }}>
              {loading
                ? <span className="animate-spin-ring" style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%' }} />
                : <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 16 16"><path strokeLinecap="round" d="M8 3v10M3 8h10" /></svg>
              }
              Criar
            </button>
          </div>

          {/* Workspace selector */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <svg width="13" height="13" fill="none" stroke="hsl(215 20% 45%)" strokeWidth="1.5" viewBox="0 0 16 16" style={{ flexShrink: 0 }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2 4a1 1 0 0 1 1-1h3l1.5 2H13a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4z" />
            </svg>
            {workspaceDirs.length > 0 ? (
              <select
                value={selectedWorkspace}
                onChange={(e) => {
                  if (e.target.value === '__new__') { setShowNewFolder(true); return }
                  setSelectedWorkspace(e.target.value)
                  setShowNewFolder(false)
                }}
                style={{
                  flex: 1,
                  background: 'hsl(222 30% 11%)',
                  border: '1px solid hsl(222 30% 20%)',
                  borderRadius: '6px',
                  color: selectedWorkspace ? 'hsl(210 40% 85%)' : 'hsl(215 20% 42%)',
                  fontSize: '0.8125rem',
                  padding: '6px 10px',
                  outline: 'none',
                  fontFamily: 'JetBrains Mono, monospace',
                  cursor: 'pointer',
                }}
              >
                <option value="">— Sem workspace selecionado —</option>
                {workspaceDirs.map((d) => (
                  <option key={d.path} value={d.path}>{d.name}</option>
                ))}
                <option value="__new__">+ Nova pasta…</option>
              </select>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'hsl(215 20% 40%)', fontStyle: 'italic' }}>
                Nenhum workspace configurado —{' '}
                <button
                  type="button"
                  onClick={() => setShowNewFolder(true)}
                  style={{ background: 'none', border: 'none', color: 'hsl(221 83% 60%)', cursor: 'pointer', fontSize: '0.8rem', padding: 0, textDecoration: 'underline' }}
                >
                  configure em Config
                </button>
              </span>
            )}
          </div>

          {/* Nova pasta inline */}
          {showNewFolder && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', paddingLeft: '21px' }}>
              <input
                autoFocus
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleCreateFolder(e) } if (e.key === 'Escape') { setShowNewFolder(false); setNewFolderName('') } }}
                placeholder="Nome da nova pasta…"
                className="input-field input-field-mono"
                style={{ flex: 1, padding: '6px 10px', fontSize: '0.8125rem' }}
              />
              <button
                type="button"
                onClick={handleCreateFolder}
                disabled={creatingFolder || !newFolderName.trim()}
                className="btn btn-ghost btn-sm"
              >
                {creatingFolder ? '…' : 'Criar'}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewFolder(false); setNewFolderName('') }}
                className="btn btn-ghost btn-sm"
              >
                Cancelar
              </button>
            </div>
          )}
        </form>
      </div>

      {activeTask && (
        <>
          <div className="panel animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
              <div style={{ flex: 1 }}><TaskHeader task={activeTask} /></div>
              <TaskActions task={activeTask} onStart={() => { void handleStartTask(activeTask.id) }} onCancel={() => { void handleCancelTask(activeTask.id) }} onRestart={() => { void handleRestartTask(activeTask.id) }} onDelete={() => { void handleDelete(activeTask.id) }} loading={loading} />
            </div>
          </div>

          <TaskProgress task={activeTask} progress={progress} />

          <OrchestratorPanel task={activeTask} />

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 3fr', gap: '1.5rem', alignItems: 'start' }}>
            <div ref={leftColRef} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <StepTimeline steps={activeTask.steps} onRerunStep={handleRetryFromStep} />
              <CurrentExecutionPanel task={activeTask} currentCost={lastStepCost} />
            </div>
            <div ref={terminalRef} style={{ overflow: 'hidden', borderRadius: 'var(--radius)' }}>
              <LogTerminal logs={activeTask.logs} connected={realtimeConnected} />
            </div>
          </div>

          <ArtifactPanel steps={activeTask.steps} />

          <ChangedFiles task={activeTask} />
        </>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <ProviderHealthPanel />
        <CostDashboard refreshTrigger={costRefresh} />
      </div>
    </div>
  )
}
