export type StepStatus = 'pending' | 'running' | 'success' | 'failed' | 'cancelled' | 'skipped' | 'blocked'
export type TaskStatus = 'pending' | 'running' | 'success' | 'failed' | 'cancelled' | 'skipped' | 'blocked'
export type Engine = 'Claude' | 'Codex'
export type LogLevel = 'info' | 'success' | 'error' | 'warning'

export interface LogEntry {
  id: string
  time: string
  level: LogLevel
  message: string
  step_id?: string
}

export interface Step {
  id: string
  name: string
  agent: string
  engine: Engine
  status: StepStatus
  started_at: string | null
  finished_at: string | null
  logs: LogEntry[]
}

export interface Task {
  id: string
  title: string
  workspace_path: string | null
  status: TaskStatus
  created_at: string
  started_at: string | null
  finished_at: string | null
  steps: Step[]
  logs: LogEntry[]
}

export interface StepCostInfo {
  input_tokens: number
  output_tokens: number
  total_tokens: number
  estimated_cost_usd: number
  duration_ms: number
  provider: string
  model: string
}

export type RealtimeEventType =
  | 'task_created'
  | 'task_started'
  | 'step_started'
  | 'log_added'
  | 'step_completed'
  | 'task_completed'
  | 'task_failed'

export interface RealtimeEvent {
  type: RealtimeEventType
  task_id?: string
  step_id?: string
  step?: string
  agent?: string
  engine?: string
  provider?: string
  model?: string
  status?: string
  reason?: string
  log?: LogEntry
  cost?: StepCostInfo
}

// Provider types
export type ProviderType = 'anthropic' | 'openai' | 'google' | 'openrouter' | 'ollama' | 'lm_studio' | 'custom'
export type ProviderStatus = 'online' | 'offline' | 'rate_limited' | 'authentication_error' | 'unknown'

export interface Provider {
  id: string
  name: string
  provider_type: ProviderType
  base_url: string | null
  api_key: string | null
  active: boolean
  status: ProviderStatus
  last_checked_at: string | null
  latency_ms: number | null
}

export interface ProviderHealth {
  provider_id: string
  provider_name: string
  status: ProviderStatus
  latency_ms: number | null
  checked_at: string
  message: string | null
}

// AI Model types
export interface AIModel {
  id: string
  name: string
  provider_id: string
  api_model_id: string
  active: boolean
  supports_vision: boolean
  supports_tool_calling: boolean
  supports_streaming: boolean
  input_cost_per_1m: number
  output_cost_per_1m: number
  max_tokens: number
  context_window: number
}

// Agent config
export interface AgentConfig {
  agent_name: string
  provider_id: string
  model_id: string
  enabled: boolean
  temperature: number
  max_tokens: number | null
  system_prompt: string | null
}

// Cost types
export interface StepCost {
  id: string
  task_id: string
  step_id: string
  step_name: string
  agent_name: string
  provider_id: string
  provider_name: string
  model_id: string
  model_name: string
  input_tokens: number
  output_tokens: number
  total_tokens: number
  estimated_cost_usd: number
  duration_ms: number
}

export interface TaskCost {
  task_id: string
  task_title: string
  step_costs: StepCost[]
  total_input_tokens: number
  total_output_tokens: number
  total_tokens: number
  total_cost_usd: number
  started_at: string
  finished_at: string | null
}

export interface CostSummary {
  session_total_usd: number
  session_total_tokens: number
  by_provider: Record<string, number>
  by_agent: Record<string, number>
  by_model: Record<string, number>
  task_costs: TaskCost[]
}

export interface GlobalSettings {
  workspace_root: string | null
  per_task_limit_usd: number | null
  daily_limit_usd: number | null
  monthly_limit_usd: number | null
  default_timeout_seconds: number
  alert_on_provider_down: boolean
  alert_on_cost_threshold: boolean
}

export interface WorkspaceDir {
  name: string
  path: string
}

export interface AppliedFile {
  id: string
  task_id: string
  step_id: string | null
  file_path: string
  rel_path: string
  action: 'created' | 'updated' | 'error'
  size_bytes: number
  error_message: string | null
}

export interface StepArtifact {
  step_name: string
  content: string
  failed: boolean
  failure_reason: string
  approval_status: 'approved' | 'approved_with_warnings' | 'rejected' | null
}

export type OrchestratorEventType =
  | 'orchestrator_started'
  | 'orchestrator_agent_called'
  | 'orchestrator_agent_completed'
  | 'orchestrator_agent_failed'
  | 'orchestrator_gate_validated'
  | 'orchestrator_gate_blocked'
  | 'orchestrator_step_skipped'
  | 'orchestrator_next_action'
  | 'orchestrator_completed'
  | 'orchestrator_failed'

export interface OrchestratorEvent {
  id: string
  task_id: string
  type: OrchestratorEventType
  title: string
  message: string
  agent?: string | null
  engine?: string | null
  step?: string | null
  status: 'info' | 'success' | 'warning' | 'error' | 'blocked'
  reason?: string | null
  next_action?: string | null
  created_at: string
}
