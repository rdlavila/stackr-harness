-- ============================================================
-- Stackr Dev Harness — Schema inicial
-- ============================================================

-- ── Tipos enumerados ─────────────────────────────────────────

create type provider_type as enum (
  'anthropic', 'openai', 'google', 'openrouter', 'ollama', 'lm_studio', 'custom'
);

create type provider_status as enum (
  'online', 'offline', 'rate_limited', 'authentication_error', 'unknown'
);

create type task_status as enum (
  'pending', 'running', 'success', 'failed', 'cancelled'
);

create type log_level as enum (
  'info', 'success', 'warning', 'error'
);

create type execution_mode as enum (
  'mock', 'real'
);

-- ── Providers ────────────────────────────────────────────────

create table providers (
  id              text primary key,
  name            text not null,
  provider_type   provider_type not null,
  base_url        text,
  api_key         text,
  active          boolean not null default true,
  status          provider_status not null default 'unknown',
  last_checked_at timestamptz,
  latency_ms      integer,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Modelos de IA ────────────────────────────────────────────

create table ai_models (
  id                    text primary key,
  name                  text not null,
  provider_id           text not null references providers(id) on delete cascade,
  api_model_id          text not null,
  supports_vision       boolean not null default false,
  supports_tool_calling boolean not null default false,
  input_cost_per_1m     numeric(10, 4) not null default 0,
  output_cost_per_1m    numeric(10, 4) not null default 0,
  max_tokens            integer not null default 4096,
  context_window        integer not null default 8192,
  active                boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ── Configuração de agentes ──────────────────────────────────

create table agent_configs (
  agent_name      text primary key,
  provider_id     text not null references providers(id),
  model_id        text not null references ai_models(id),
  execution_mode  execution_mode not null default 'mock',
  temperature     numeric(3, 2) not null default 0.7,
  max_tokens      integer,
  system_prompt   text,
  updated_at      timestamptz not null default now()
);

-- ── Tarefas ──────────────────────────────────────────────────

create table tasks (
  id          text primary key default gen_random_uuid()::text,
  title       text not null,
  status      task_status not null default 'pending',
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz
);

-- ── Etapas de execução ───────────────────────────────────────

create table task_steps (
  id          text primary key default gen_random_uuid()::text,
  task_id     text not null references tasks(id) on delete cascade,
  name        text not null,
  agent       text not null,
  engine      text not null,
  status      task_status not null default 'pending',
  started_at  text,
  finished_at text,
  "order"     integer not null default 0
);

create index task_steps_task_id_idx on task_steps(task_id);

-- ── Logs das etapas ──────────────────────────────────────────

create table task_logs (
  id         text primary key default gen_random_uuid()::text,
  task_id    text not null references tasks(id) on delete cascade,
  step_id    text references task_steps(id) on delete cascade,
  level      log_level not null default 'info',
  message    text not null,
  time       text not null,
  created_at timestamptz not null default now()
);

create index task_logs_task_id_idx on task_logs(task_id);
create index task_logs_step_id_idx on task_logs(step_id);

-- ── Custos por etapa ─────────────────────────────────────────

create table step_costs (
  id                 text primary key default gen_random_uuid()::text,
  task_id            text not null references tasks(id) on delete cascade,
  step_id            text references task_steps(id) on delete cascade,
  agent_name         text not null,
  provider_name      text not null,
  model_name         text not null,
  input_tokens       integer not null default 0,
  output_tokens      integer not null default 0,
  total_tokens       integer not null default 0,
  estimated_cost_usd numeric(12, 8) not null default 0,
  duration_ms        integer not null default 0,
  created_at         timestamptz not null default now()
);

create index step_costs_task_id_idx on step_costs(task_id);

-- ── Configurações globais (singleton) ───────────────────────

create table global_settings (
  id                     integer primary key default 1 check (id = 1),
  default_execution_mode execution_mode not null default 'mock',
  updated_at             timestamptz not null default now()
);

insert into global_settings (id) values (1);

-- ── Trigger updated_at automático ───────────────────────────

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger providers_updated_at      before update on providers      for each row execute function set_updated_at();
create trigger ai_models_updated_at      before update on ai_models      for each row execute function set_updated_at();
create trigger agent_configs_updated_at  before update on agent_configs  for each row execute function set_updated_at();
create trigger global_settings_updated_at before update on global_settings for each row execute function set_updated_at();

-- ── Realtime ─────────────────────────────────────────────────

alter publication supabase_realtime add table tasks;
alter publication supabase_realtime add table task_steps;
alter publication supabase_realtime add table task_logs;
alter publication supabase_realtime add table step_costs;
