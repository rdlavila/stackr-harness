import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { PlayIcon, PlusIcon, RotateCcwIcon } from 'lucide-react'
import type { Page } from '../App'
import type { Task, Step, RealtimeEvent, LogEntry, StepCostInfo, WorkspaceDir, CostSummary } from '../types'
import { api, settingsApi } from '../services/api'
import { costsApi } from '../services/costs'
import { useTaskRealtime } from '../services/taskRealtime'
import { useProviderHealth } from '../lib/useProviderHealth'
import { cn, costDelta, formatTokens, formatUsd, plural, RUN_STATUS } from '../lib/ui'
import { TaskActions } from '../components/TaskActions'
import { StepTimeline } from '../components/StepTimeline'
import { LogTerminal } from '../components/LogTerminal'
import { ChangedFiles } from '../components/ChangedFiles'
import { CurrentExecutionPanel } from '../components/CurrentExecutionPanel'
import { ProviderHealthPanel } from '../components/ProviderHealthPanel'
import { CostDashboard } from '../components/CostDashboard'
import { OrchestratorPanel } from '../components/OrchestratorPanel'
import { ArtifactPanel } from '../components/ArtifactPanel'
import { Brief, BriefAction, Button, Card, CardHeader, Field, Input, KpiStrip, KpiTile, PageHeader, RunStatus, Select, SheetBar, StatusIndicator, Textarea } from '../components/ui'

/** Texto vindo da busca do menu (⌘K) para o campo "Nova tarefa". */
export type TaskDraft = { text: string; at: number }

const STEP_FILL: Record<string, string> = {
  success: 'bg-brand-500',
  running: 'bg-brand-300',
  failed: 'bg-danger',
  blocked: 'bg-warning',
}

function shorten(text: string, max = 80) {
  const oneLine = text.replace(/\s+/g, ' ').trim()
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine
}

/** Resumo de hoje: uma frase montada só com os dados da tela (tarefa ativa, custo e providers). */
function summarize(task: Task | null, tasks: Task[], summary: CostSummary | null, offline: string[]) {
  const parts: string[] = []
  if (!task) {
    parts.push('Nenhuma tarefa criada ainda. Descreva a primeira em Nova tarefa para os agentes começarem.')
  } else {
    const title = `“${shorten(task.title)}”`
    const done = task.steps.filter((s) => s.status === 'success').length
    const current = task.steps.find((s) => s.status === 'running')
    const failed = task.steps.find((s) => s.status === 'failed')
    if (task.status === 'running') parts.push(`${title} está em execução${current ? ` na etapa ${current.name}` : ''}, com ${done} de ${task.steps.length} etapas concluídas.`)
    else if (task.status === 'pending') parts.push(`${title} está aguardando início, com ${plural(task.steps.length, 'etapa planejada', 'etapas planejadas')}.`)
    else if (task.status === 'success') parts.push(`${title} foi concluída nas ${task.steps.length} etapas.`)
    else if (task.status === 'failed') parts.push(`${title} falhou${failed ? ` na etapa ${failed.name}` : ''}, depois de ${done} de ${task.steps.length} etapas.`)
    else parts.push(`${title} foi cancelada com ${done} de ${task.steps.length} etapas concluídas.`)
    if (tasks.length > 1) parts.push(`${plural(tasks.length, 'tarefa', 'tarefas')} na lista.`)
  }
  if (summary && summary.session_total_usd > 0) parts.push(`A sessão soma ${formatUsd(summary.session_total_usd)} em ${formatTokens(summary.session_total_tokens)} tokens.`)
  if (offline.length) parts.push(`${offline.join(', ')} ${offline.length === 1 ? 'está' : 'estão'} sem conexão.`)
  return parts.join(' ')
}

export function DevHarnessMonitor({ draft, onNavigate }: { draft: TaskDraft | null; onNavigate: (page: Page) => void }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(false)
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [lastStepCost, setLastStepCost] = useState<StepCostInfo | null>(null)
  const [costRefresh, setCostRefresh] = useState(0)
  const [costSummary, setCostSummary] = useState<CostSummary | null>(null)
  const [workspaceDirs, setWorkspaceDirs] = useState<WorkspaceDir[]>([])
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('')
  const [newFolderName, setNewFolderName] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const health = useProviderHealth()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const leftColRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)

  // O log acompanha a altura da coluna das etapas.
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
    api.listTasks().then(setTasks).catch(() => {})
    settingsApi.listWorkspaceDirs().then(setWorkspaceDirs).catch(() => {})
  }, [])

  useEffect(() => {
    costsApi.summary().then(setCostSummary).catch(() => {})
  }, [costRefresh])

  // Texto pedido na busca do menu: entra no campo, sem criar a tarefa sozinho.
  useEffect(() => {
    if (!draft) return
    setNewTitle(draft.text)
    const el = textareaRef.current
    if (el) {
      el.focus()
      requestAnimationFrame(() => resize(el))
    }
  }, [draft])

  async function refreshWorkspaceDirs() {
    try {
      setWorkspaceDirs(await settingsApi.listWorkspaceDirs())
    } catch { /* workspace_root não configurado ainda */ }
  }

  async function handleCreateFolder(e?: FormEvent) {
    e?.preventDefault()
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

  function resize(el: HTMLTextAreaElement) {
    el.style.height = 'auto'
    const maxHeight = 21 * 6 + 22
    el.style.height = Math.min(el.scrollHeight + 2, maxHeight) + 'px'
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }

  function handleTitleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setNewTitle(e.target.value)
    resize(e.target)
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
    if (!activeTask || activeTask.steps.length === 0) return 0
    return Math.round(activeTask.steps.filter((s) => s.status === 'success').length / activeTask.steps.length * 100)
  }, [activeTask])

  async function handleCreate(e?: FormEvent) {
    e?.preventDefault()
    if (!newTitle.trim()) return
    setLoading(true)
    try {
      const created = await api.createTask(newTitle.trim(), selectedWorkspace || null)
      setNewTitle('')
      if (textareaRef.current) textareaRef.current.style.height = ''
      setTasks((prev) => {
        const next = [...prev.filter((t) => t.id !== created.id), created]
        return next.sort((a, b) => a.created_at.localeCompare(b.created_at))
      })
    } finally { setLoading(false) }
  }

  async function refreshTasks() {
    try {
      setTasks(await api.listTasks())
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
    // Não reexecutar etapas enquanto a tarefa está rodando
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

  const offline = health.healths.filter((h) => h.status !== 'online' && h.status !== 'unknown').map((h) => h.provider_name)
  const online = health.healths.filter((h) => h.status === 'online').length
  const sessionCostSeries = [...(costSummary?.task_costs ?? [])].sort((a, b) => a.started_at.localeCompare(b.started_at)).map((t) => t.total_cost_usd)
  const running = tasks.filter((t) => t.status === 'running').length
  const finished = tasks.filter((t) => t.status === 'success').length
  const done = activeTask?.steps.filter((s) => s.status === 'success').length ?? 0
  const currentStep = activeTask?.steps.find((s) => s.status === 'running')

  let briefAction = null
  if (activeTask?.status === 'pending') {
    briefAction = <BriefAction onClick={() => { void handleStartTask(activeTask.id) }} disabled={loading}><PlayIcon aria-hidden /> Iniciar tarefa</BriefAction>
  } else if (activeTask?.status === 'failed') {
    briefAction = <BriefAction onClick={() => { void handleRestartTask(activeTask.id) }} disabled={loading}><RotateCcwIcon aria-hidden /> Reexecutar</BriefAction>
  }

  return (
    <>
      <SheetBar
        section="Monitor"
        actions={<StatusIndicator tone={realtimeConnected ? 'success' : 'neutral'} label={realtimeConnected ? 'Tempo real conectado' : 'Tempo real desconectado'} size="sm" />}
      />
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Execução" title="Monitor" description="Orquestração local de agentes de IA: descreva a tarefa, acompanhe cada etapa e o custo." />

        <Brief action={briefAction}>{summarize(activeTask, tasks, costSummary, offline)}</Brief>

        <KpiStrip>
          <KpiTile label="Tarefas" value={tasks.length} note={`${running} em execução, ${finished} concluídas`} />
          <KpiTile label="Progresso da tarefa" value={activeTask ? `${progress}%` : '—'} bar={activeTask ? progress : undefined} note={activeTask ? `${done} de ${activeTask.steps.length} etapas` : 'Nenhuma tarefa ativa'} />
          <KpiTile
            label="Custo da sessão"
            value={formatUsd(costSummary?.session_total_usd ?? 0)}
            delta={costDelta(sessionCostSeries)}
            note={sessionCostSeries.length >= 2 ? 'última tarefa contra a média' : `${formatTokens(costSummary?.session_total_tokens ?? 0)} tokens`}
            trend={sessionCostSeries}
          />
          <KpiTile label="Providers online" value={health.healths.length ? `${online} de ${health.healths.length}` : '—'} note={offline.length ? `${offline.length} sem conexão` : health.lastChecked ? 'Todos respondendo' : 'Ainda não verificado'} />
        </KpiStrip>

        <Card>
          <CardHeader title="Nova tarefa" description="Descreva o que os agentes devem executar. Enter cria; Shift+Enter quebra a linha." />
          <form onSubmit={handleCreate} className="flex flex-col gap-4 px-5 pt-3 pb-5">
            <Textarea
              ref={textareaRef}
              value={newTitle}
              onChange={handleTitleChange}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleCreate() } }}
              placeholder="Ex.: Criar módulo de autenticação com JWT"
              aria-label="Descrição da nova tarefa"
              rows={2}
              className="resize-none overflow-y-hidden"
            />
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Workspace" htmlFor="workspace" className="min-w-60 flex-1">
                {workspaceDirs.length > 0 ? (
                  <Select
                    id="workspace"
                    value={showNewFolder ? '__new__' : selectedWorkspace}
                    onChange={(e) => {
                      if (e.target.value === '__new__') { setShowNewFolder(true); return }
                      setSelectedWorkspace(e.target.value)
                      setShowNewFolder(false)
                    }}
                    className="font-mono text-[13px]"
                  >
                    <option value="">Sem workspace</option>
                    {workspaceDirs.map((d) => <option key={d.path} value={d.path}>{d.name}</option>)}
                    <option value="__new__">Nova pasta…</option>
                  </Select>
                ) : (
                  <p id="workspace" className="flex h-10 items-center text-[13.5px] text-text-muted">
                    Nenhum workspace configurado.
                    <button type="button" onClick={() => onNavigate('settings')} className="ml-1 cursor-pointer font-semibold text-brand-600 hover:underline">Definir em Configurações</button>
                  </p>
                )}
              </Field>
              <Button type="submit" loading={loading} disabled={!newTitle.trim()}>
                {!loading && <PlusIcon aria-hidden />} Criar tarefa
              </Button>
            </div>
            <p className="-mt-2 text-[12.5px] text-text-muted">O workspace é a pasta do projeto em que os agentes vão trabalhar; os arquivos gerados são escritos nela.</p>

            {showNewFolder && (
              <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-subtle p-3">
                <Field label="Nome da nova pasta" htmlFor="new-folder" className="min-w-60 flex-1">
                  <Input
                    id="new-folder"
                    autoFocus
                    mono
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); void handleCreateFolder() }
                      if (e.key === 'Escape') { setShowNewFolder(false); setNewFolderName('') }
                    }}
                    placeholder="meu-projeto"
                  />
                </Field>
                <Button variant="ghost" onClick={() => { setShowNewFolder(false); setNewFolderName('') }}>Cancelar</Button>
                <Button variant="secondary" onClick={() => { void handleCreateFolder() }} loading={creatingFolder} disabled={!newFolderName.trim()}>Criar pasta</Button>
              </div>
            )}
          </form>
        </Card>

        {activeTask && (
          <>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-text-muted">
                    Tarefa <span className="font-mono">{activeTask.id.slice(0, 8)}</span>
                    {activeTask.workspace_path && <> · <span className="font-mono">{activeTask.workspace_path}</span></>}
                  </p>
                  <h2 className="mt-1 line-clamp-3 text-base leading-6 font-semibold text-text-strong">{activeTask.title}</h2>
                  <div className="mt-2"><RunStatus status={activeTask.status} /></div>
                </div>
                <TaskActions
                  task={activeTask}
                  onStart={() => { void handleStartTask(activeTask.id) }}
                  onCancel={() => { void handleCancelTask(activeTask.id) }}
                  onRestart={() => { void handleRestartTask(activeTask.id) }}
                  onDelete={() => { void handleDelete(activeTask.id) }}
                  loading={loading}
                />
              </div>
              {activeTask.steps.length > 0 && (
                <div className="px-5 pt-4 pb-5">
                  <div className="flex gap-0.5" role="img" aria-label={`${done} de ${activeTask.steps.length} etapas concluídas`}>
                    {activeTask.steps.map((step) => (
                      <span
                        key={step.id}
                        title={`${step.name}: ${RUN_STATUS[step.status]?.label ?? step.status}`}
                        className={cn('h-1.5 flex-1 rounded-[3px] transition-colors duration-500', STEP_FILL[step.status] ?? 'bg-surface-muted')}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[12.5px] text-text-muted">
                    {done} de {activeTask.steps.length} etapas concluídas
                    {currentStep && <> · etapa atual: <span className="font-medium text-text-default">{currentStep.name}</span> ({currentStep.engine})</>}
                  </p>
                </div>
              )}
            </Card>

            <OrchestratorPanel task={activeTask} />

            <div className="grid items-start gap-6 xl:grid-cols-[2fr_3fr]">
              <div ref={leftColRef} className="flex flex-col gap-6">
                <StepTimeline steps={activeTask.steps} onRerunStep={handleRetryFromStep} />
                <CurrentExecutionPanel task={activeTask} currentCost={lastStepCost} />
              </div>
              <div ref={terminalRef} className="min-h-80">
                <LogTerminal logs={activeTask.logs} connected={realtimeConnected} />
              </div>
            </div>

            <ArtifactPanel steps={activeTask.steps} />

            <ChangedFiles task={activeTask} />
          </>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <ProviderHealthPanel healths={health.healths} loading={health.loading} error={health.error} lastChecked={health.lastChecked} onCheck={() => { void health.check() }} />
          <CostDashboard summary={costSummary} />
        </div>
      </div>
    </>
  )
}
