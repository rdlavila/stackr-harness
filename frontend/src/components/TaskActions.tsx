import { PlayIcon, RotateCcwIcon, SquareIcon, Trash2Icon } from 'lucide-react'
import type { Task } from '../types'
import { Button } from './ui'

interface Props {
  task: Task
  onStart: () => void
  onCancel: () => void
  onRestart: () => void
  onDelete?: () => void
  loading: boolean
}

/** Ações da tarefa ativa, conforme a situação dela. */
export function TaskActions({ task, onStart, onCancel, onRestart, onDelete, loading }: Props) {
  const isRunning = task.status === 'running'
  const isDone = task.status === 'success' || task.status === 'failed' || task.status === 'cancelled'
  const isPending = task.status === 'pending'

  return (
    <div className="flex flex-wrap items-center gap-2">
      {onDelete && !isRunning && (
        <Button variant="danger" onClick={onDelete} disabled={loading}>
          <Trash2Icon aria-hidden /> Excluir
        </Button>
      )}
      {isDone && (
        <Button variant="secondary" onClick={onRestart} disabled={loading}>
          <RotateCcwIcon aria-hidden /> Reexecutar
        </Button>
      )}
      {isRunning && (
        <Button variant="danger" onClick={onCancel} disabled={loading}>
          <SquareIcon aria-hidden /> Cancelar
        </Button>
      )}
      {isPending && (
        <Button onClick={onStart} loading={loading}>
          {!loading && <PlayIcon aria-hidden />} Iniciar
        </Button>
      )}
    </div>
  )
}
