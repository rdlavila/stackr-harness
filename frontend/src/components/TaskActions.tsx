import type { Task } from '../types'

interface Props {
  task: Task
  onStart: () => void
  onCancel: () => void
  onRestart: () => void
  onDelete?: () => void
  loading: boolean
  showStart?: boolean
  showCancel?: boolean
  showRestart?: boolean
  showDelete?: boolean
}

export function TaskActions({
  task,
  onStart,
  onCancel,
  onRestart,
  onDelete,
  loading,
  showStart,
  showCancel,
  showRestart,
  showDelete,
}: Props) {
  const isRunning = task.status === 'running'
  const isDone = task.status === 'success' || task.status === 'failed' || task.status === 'cancelled'
  const isPending = task.status === 'pending'
  const canShowStart = showStart ?? isPending
  const canShowCancel = showCancel ?? isRunning
  const canShowRestart = showRestart ?? isDone
  const canShowDelete = showDelete ?? (!isRunning && !!onDelete)

  return (
    <div className="flex items-center gap-2 flex-wrap animate-fade-in" style={{ animationDelay: '60ms' }}>
      {canShowStart && (
        <button onClick={onStart} disabled={loading} className="btn btn-primary">
          {loading
            ? <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin-ring" />
            : <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16"><path d="M5 3.5l8 4.5-8 4.5V3.5z" /></svg>
          }
          Iniciar
        </button>
      )}
      {canShowCancel && (
        <button onClick={onCancel} disabled={loading} className="btn btn-destructive">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" /></svg>
          Cancelar
        </button>
      )}
      {canShowRestart && (
        <button onClick={onRestart} disabled={loading} className="btn btn-ghost">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 16 16" strokeWidth="1.5">
            <path strokeLinecap="round" d="M2 8a6 6 0 1 1 1.5 4" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2 12V8h4" />
          </svg>
          Reexecutar
        </button>
      )}
      {canShowDelete && onDelete && (
        <button onClick={onDelete} disabled={loading} className="btn btn-destructive">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16">
            <path d="M6.5 2.5h3l.5 1h3a.5.5 0 0 1 0 1h-.5l-.6 8.2A1.5 1.5 0 0 1 10.4 14H5.6a1.5 1.5 0 0 1-1.5-1.3L3.5 4.5H3a.5.5 0 0 1 0-1h3l.5-1zM6 6a.5.5 0 0 0-1 0v5a.5.5 0 0 0 1 0V6zm3 0a.5.5 0 0 0-1 0v5a.5.5 0 0 0 1 0V6z" />
          </svg>
          Excluir
        </button>
      )}
    </div>
  )
}
