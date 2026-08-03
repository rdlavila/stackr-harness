import { useEffect, useRef } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './supabase'
import type { LogEntry, StepCostInfo, StepStatus, TaskStatus, RealtimeEvent } from '../types'

type TaskRowPayload = {
  id: string
  title: string
  status: TaskStatus
  created_at: string
  started_at: string | null
  finished_at: string | null
}

type TaskStepRowPayload = {
  id: string
  task_id: string
  name: string
  agent: string
  engine: string
  status: StepStatus
  started_at: string | null
  finished_at: string | null
  order: number
}

type TaskLogRowPayload = {
  id: string
  task_id: string
  step_id: string | null
  level: LogEntry['level']
  message: string
  time: string
  created_at: string
}

type StepCostRowPayload = {
  id: string
  task_id: string
  step_id: string | null
  agent_name: string
  provider_name: string
  model_name: string
  input_tokens: number
  output_tokens: number
  total_tokens: number
  estimated_cost_usd: number
  duration_ms: number
}

const TABLES = {
  tasks: 'tasks',
  steps: 'task_steps',
  logs: 'task_logs',
  costs: 'step_costs',
} as const

function mapTaskEvent(row: TaskRowPayload): RealtimeEvent | null {
  if (row.status === 'running') {
    return { type: 'task_started', task_id: row.id }
  }

  if (row.status === 'success') {
    return { type: 'task_completed', task_id: row.id }
  }

  if (row.status === 'failed' || row.status === 'cancelled') {
    return { type: 'task_failed', task_id: row.id, reason: row.status }
  }

  return null
}

function mapStepEvent(row: TaskStepRowPayload): RealtimeEvent | null {
  if (row.status === 'running') {
    return {
      type: 'step_started',
      task_id: row.task_id,
      step_id: row.id,
      step: row.name,
      agent: row.agent,
      engine: row.engine,
    }
  }

  if (row.status === 'success') {
    return {
      type: 'step_completed',
      task_id: row.task_id,
      step_id: row.id,
      step: row.name,
      status: row.status,
    }
  }

  if (row.status === 'failed' || row.status === 'cancelled') {
    return {
      type: 'task_failed',
      task_id: row.task_id,
      step_id: row.id,
      reason: row.status,
    }
  }

  // skipped e blocked: emitir como step_completed para atualizar a UI
  if (row.status === 'skipped' || row.status === 'blocked') {
    return {
      type: 'step_completed',
      task_id: row.task_id,
      step_id: row.id,
      step: row.name,
      status: row.status,
    }
  }

  return null
}

function mapLogEvent(row: TaskLogRowPayload): RealtimeEvent {
  return {
    type: 'log_added',
    task_id: row.task_id,
    step_id: row.step_id ?? undefined,
    log: {
      id: row.id,
      time: row.time,
      level: row.level,
      message: row.message,
      step_id: row.step_id ?? undefined,
    },
  }
}

function mapCostEvent(row: StepCostRowPayload): RealtimeEvent {
  const cost: StepCostInfo = {
    input_tokens: row.input_tokens,
    output_tokens: row.output_tokens,
    total_tokens: row.total_tokens,
    estimated_cost_usd: row.estimated_cost_usd,
    duration_ms: row.duration_ms,
    provider: row.provider_name,
    model: row.model_name,
  }

  return {
    type: 'step_completed',
    task_id: row.task_id,
    step_id: row.step_id ?? undefined,
    cost,
  }
}

function ensureTaskChannel(taskId: string, onEvent: (event: RealtimeEvent) => void, onStatus: (connected: boolean) => void) {
  if (!supabase) {
    onStatus(false)
    return null
  }

  const channelName = `task-${taskId}-realtime`
  const channel: RealtimeChannel = supabase.channel(channelName)

  channel
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLES.tasks, filter: `id=eq.${taskId}` }, (payload) => {
      const row = payload.new as TaskRowPayload | null
      if (!row) return
      const event = mapTaskEvent(row)
      if (event) onEvent(event)
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLES.steps, filter: `task_id=eq.${taskId}` }, (payload) => {
      const row = payload.new as TaskStepRowPayload | null
      if (!row) return
      const event = mapStepEvent(row)
      if (event) onEvent(event)
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLES.logs, filter: `task_id=eq.${taskId}` }, (payload) => {
      const row = payload.new as TaskLogRowPayload | null
      if (!row) return
      onEvent(mapLogEvent(row))
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLES.costs, filter: `task_id=eq.${taskId}` }, (payload) => {
      const row = payload.new as StepCostRowPayload | null
      if (!row) return
      onEvent(mapCostEvent(row))
    })

  let subscribed = false

  void channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      subscribed = true
      onStatus(true)
      return
    }

    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      onStatus(false)
    }

    if (status === 'CLOSED' && subscribed) {
      onStatus(false)
    }
  })

  return channel
}

export function useTaskRealtime(
  taskId: string | null,
  onEvent: (event: RealtimeEvent) => void,
  onConnectionChange?: (connected: boolean) => void,
) {
  const onEventRef = useRef(onEvent)
  const onConnectionChangeRef = useRef(onConnectionChange)

  onEventRef.current = onEvent
  onConnectionChangeRef.current = onConnectionChange

  useEffect(() => {
    const client = supabase

    if (!taskId || !supabaseConfigured || !client) {
      onConnectionChangeRef.current?.(false)
      return undefined
    }

    const channel = ensureTaskChannel(
      taskId,
      (event) => onEventRef.current(event),
      (connected) => onConnectionChangeRef.current?.(connected),
    )

    return () => {
      if (channel) {
        void client.removeChannel(channel)
      }
      onConnectionChangeRef.current?.(false)
    }
  }, [taskId])
}
