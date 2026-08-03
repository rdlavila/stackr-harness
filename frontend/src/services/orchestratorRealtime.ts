import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './supabase'
import type { OrchestratorEvent } from '../types'

const BASE = 'http://localhost:8000'

async function fetchEvents(taskId: string): Promise<OrchestratorEvent[]> {
  try {
    const res = await fetch(`${BASE}/orchestrator-events?task_id=${taskId}`)
    if (!res.ok) return []
    return res.json()
  } catch {
    return []
  }
}

export function useOrchestratorEvents(taskId: string | null): {
  events: OrchestratorEvent[]
  loading: boolean
} {
  const [events, setEvents] = useState<OrchestratorEvent[]>([])
  const [loading, setLoading] = useState(false)
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!taskId) { setEvents([]); return }

    setLoading(true)
    fetchEvents(taskId).then((initial) => {
      setEvents(initial)
      setLoading(false)
    })

    if (!supabase || !supabaseConfigured) return

    const channel = supabase
      .channel(`orchestrator-${taskId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orchestrator_events',
          filter: `task_id=eq.${taskId}`,
        },
        (payload) => {
          const row = payload.new as OrchestratorEvent
          setEvents((prev) => {
            if (prev.find((e) => e.id === row.id)) return prev
            return [...prev, row]
          })
        },
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      if (channelRef.current && supabase) {
        void supabase.removeChannel(channelRef.current)
      }
    }
  }, [taskId])

  return { events, loading }
}
