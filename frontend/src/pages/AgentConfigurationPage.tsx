import { useEffect, useState } from 'react'
import type { AgentConfig, AIModel, Provider } from '../types'
import { agentConfigsApi, modelsApi } from '../services/models'
import { providersApi } from '../services/providers'

const AGENT_DESC: Record<string, string> = {
  orchestrator_agent:  'Controla o fluxo, valida gates e bloqueia etapas inválidas',
  planner_agent:       'Analisa requisitos e cria o plano técnico',
  architect_agent:     'Define arquitetura e componentes',
  developer_agent:     'Gera e implementa o código',
  reviewer_agent:      'Revisa qualidade e padrões',
  qa_agent:            'Executa testes e validações',
  documentation_agent: 'Gera documentação e changelog',
}

const thStyle: React.CSSProperties = {
  padding: '10px 16px', textAlign: 'left', fontSize: '0.7rem', fontWeight: 600,
  letterSpacing: '0.08em', textTransform: 'uppercase', color: 'hsl(215 20% 45%)',
  borderBottom: '1px solid hsl(222 30% 18%)', whiteSpace: 'nowrap',
}
const tdStyle: React.CSSProperties = {
  padding: '14px 16px', borderBottom: '1px solid hsl(222 30% 13%)', verticalAlign: 'middle',
}
const selectStyle: React.CSSProperties = {
  background: 'hsl(222 47% 8%)', border: '1px solid hsl(222 30% 22%)', borderRadius: '8px',
  color: 'hsl(210 40% 90%)', fontSize: '0.8125rem', height: '32px',
  padding: '0 10px', outline: 'none', cursor: 'pointer', width: '100%', boxSizing: 'border-box',
}

type FormData = {
  agent_name: string
  provider_id: string
  model_id: string
  temperature: string
  max_tokens: string
  system_prompt: string
  enabled: boolean
}

const EMPTY_FORM: FormData = {
  agent_name: '', provider_id: '', model_id: '', temperature: '0.7',
  max_tokens: '', system_prompt: '', enabled: true,
}

function configToForm(c: AgentConfig): FormData {
  return {
    agent_name: c.agent_name, provider_id: c.provider_id, model_id: c.model_id,
    temperature: String(c.temperature), max_tokens: c.max_tokens ? String(c.max_tokens) : '',
    system_prompt: c.system_prompt ?? '', enabled: c.enabled,
  }
}

export function AgentConfigurationPage() {
  const [configs, setConfigs] = useState<AgentConfig[]>([])
  const [models, setModels] = useState<AIModel[]>([])
  const [providers, setProviders] = useState<Provider[]>([])
  const [saving, setSaving] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingName, setEditingName] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [modalSaving, setModalSaving] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([agentConfigsApi.list(), modelsApi.list(), providersApi.list()])
      .then(([c, m, p]) => { setConfigs(c); setModels(m); setProviders(p) })
  }, [])

  const getProviderModels = (pid: string) => models.filter((m) => m.provider_id === pid && m.active)

  async function update(agentName: string, patch: Partial<AgentConfig>) {
    setSaving(agentName)
    try {
      const updated = await agentConfigsApi.update(agentName, patch)
      setConfigs((prev) => prev.map((c) => (c.agent_name === updated.agent_name ? updated : c)))
    } finally { setSaving(null) }
  }

  async function handleDelete(agentName: string) {
    setDeletingId(agentName)
    try {
      await agentConfigsApi.delete(agentName)
      setConfigs((prev) => prev.filter((c) => c.agent_name !== agentName))
    } finally { setDeletingId(null) }
  }

  function openCreate() {
    setEditingName(null)
    setForm({ ...EMPTY_FORM, provider_id: providers[0]?.id ?? '' })
    setModalError(null)
    setModalOpen(true)
  }

  function openEdit(cfg: AgentConfig) {
    setEditingName(cfg.agent_name)
    setForm(configToForm(cfg))
    setModalError(null)
    setModalOpen(true)
  }

  function closeModal() { setModalOpen(false); setEditingName(null) }

  function setField<K extends keyof FormData>(k: K, v: FormData[K]) {
    setForm((prev) => ({ ...prev, [k]: v }))
  }

  async function handleSave() {
    if (!form.agent_name.trim() || !form.provider_id || !form.model_id) {
      setModalError('Nome do agente, provider e modelo são obrigatórios.')
      return
    }
    setModalSaving(true); setModalError(null)
    try {
      const payload = {
        agent_name: form.agent_name.trim(),
        provider_id: form.provider_id,
        model_id: form.model_id,
        temperature: parseFloat(form.temperature) || 0.7,
        max_tokens: form.max_tokens ? parseInt(form.max_tokens) : null,
        system_prompt: form.system_prompt.trim() || null,
        enabled: form.enabled,
      }
      if (editingName) {
        const updated = await agentConfigsApi.update(editingName, payload)
        setConfigs((prev) => prev.map((c) => (c.agent_name === updated.agent_name ? updated : c)))
      } else {
        const created = await agentConfigsApi.create(payload)
        setConfigs((prev) => [...prev, created])
      }
      closeModal()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      setModalError(msg.includes('409') ? 'Agente com esse nome já existe.' : 'Erro ao salvar. Verifique os dados.')
    } finally { setModalSaving(false) }
  }

  // Update model when provider changes in modal
  function onModalProviderChange(pid: string) {
    const first = getProviderModels(pid)[0]
    setForm((prev) => ({ ...prev, provider_id: pid, model_id: first?.id ?? '' }))
  }

  const modalProviderModels = getProviderModels(form.provider_id)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'hsl(210 40% 96%)', margin: 0 }}>
            Configuração de Agentes
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 55%)', marginTop: '4px' }}>
            Associe cada agente ao provider e modelo de IA
          </p>
        </div>
        <button
          onClick={openCreate}
          style={{
            padding: '8px 16px', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 500,
            cursor: 'pointer', background: 'hsl(221 83% 53% / 0.15)',
            color: 'hsl(221 83% 70%)', border: '1px solid hsl(221 83% 53% / 0.35)',
            whiteSpace: 'nowrap',
          }}
        >
          + Novo Agente
        </button>
      </div>

      {/* Table */}
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={thStyle}>Agente</th>
              <th style={thStyle}>Descrição</th>
              <th style={{ ...thStyle, width: '160px' }}>Provider</th>
              <th style={{ ...thStyle, width: '200px' }}>Modelo</th>
              <th style={{ ...thStyle, width: '90px' }}>Temp.</th>
              <th style={{ ...thStyle, width: '90px', textAlign: 'center' }}>Status</th>
              <th style={{ ...thStyle, width: '80px', textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {configs.map((cfg) => {
              const isSaving = saving === cfg.agent_name
              const provModels = getProviderModels(cfg.provider_id)

              return (
                <tr key={cfg.agent_name} style={{ opacity: cfg.enabled ? 1 : 0.45, transition: 'opacity 0.2s' }}>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isSaving && (
                        <span className="animate-spin-ring" style={{ width: 12, height: 12, border: '2px solid hsl(221 83% 53% / 0.3)', borderTopColor: 'hsl(221 83% 53%)', borderRadius: '50%', flexShrink: 0 }} />
                      )}
                      <span style={{ fontSize: '0.8125rem', fontFamily: 'JetBrains Mono, monospace', fontWeight: 500, color: 'hsl(210 40% 96%)', whiteSpace: 'nowrap' }}>
                        {cfg.agent_name}
                      </span>
                    </div>
                  </td>

                  <td style={tdStyle}>
                    <span style={{ fontSize: '0.8125rem', color: 'hsl(215 20% 58%)' }}>
                      {AGENT_DESC[cfg.agent_name] ?? '—'}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <select
                      value={cfg.provider_id}
                      onChange={(e) => update(cfg.agent_name, {
                        provider_id: e.target.value,
                        model_id: getProviderModels(e.target.value)[0]?.id ?? cfg.model_id,
                      })}
                      style={{ ...selectStyle, width: '140px' }}
                    >
                      {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </td>

                  <td style={tdStyle}>
                    <select
                      value={cfg.model_id}
                      onChange={(e) => update(cfg.agent_name, { model_id: e.target.value })}
                      style={selectStyle}
                    >
                      {provModels.length > 0
                        ? provModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)
                        : <option value={cfg.model_id}>{cfg.model_id}</option>
                      }
                    </select>
                  </td>

                  <td style={tdStyle}>
                    <input
                      type="number" min={0} max={2} step={0.1}
                      value={cfg.temperature}
                      onChange={(e) => update(cfg.agent_name, { temperature: parseFloat(e.target.value) })}
                      style={{ ...selectStyle, textAlign: 'center' }}
                    />
                  </td>

                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <button
                      onClick={() => update(cfg.agent_name, { enabled: !cfg.enabled })}
                      style={{
                        padding: '5px 14px', borderRadius: '100px', fontSize: '0.75rem', fontWeight: 600,
                        cursor: 'pointer', transition: 'all 0.15s',
                        ...(cfg.enabled
                          ? { background: 'hsl(142 71% 45% / 0.12)', color: 'hsl(142 71% 52%)', border: '1px solid hsl(142 71% 45% / 0.3)' }
                          : { background: 'hsl(222 30% 14%)', color: 'hsl(215 20% 50%)', border: '1px solid hsl(222 30% 22%)' }
                        ),
                      }}
                    >
                      {cfg.enabled ? 'Ativo' : 'Inativo'}
                    </button>
                  </td>

                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      <IconBtn title="Editar" onClick={() => openEdit(cfg)}>
                        <PencilIcon />
                      </IconBtn>
                      <IconBtn
                        title="Excluir" danger
                        loading={deletingId === cfg.agent_name}
                        onClick={() => handleDelete(cfg.agent_name)}
                      >
                        <TrashIcon />
                      </IconBtn>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
          style={{
            position: 'fixed', inset: 0, zIndex: 50,
            background: 'hsl(222 40% 8% / 0.75)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px',
          }}
        >
          <div style={{
            background: 'hsl(222 30% 11%)', border: '1px solid hsl(222 30% 20%)',
            borderRadius: '12px', padding: '28px', width: '100%', maxWidth: '520px',
            display: 'flex', flexDirection: 'column', gap: '18px',
            maxHeight: '90vh', overflowY: 'auto',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'hsl(210 40% 96%)' }}>
                {editingName ? 'Editar Agente' : 'Novo Agente'}
              </h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', color: 'hsl(215 20% 48%)', cursor: 'pointer', fontSize: '1.25rem', padding: '2px 6px' }}>×</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <Field label="Nome do Agente">
                <ModalInput
                  value={form.agent_name}
                  onChange={(v) => setField('agent_name', v)}
                  placeholder="ex: orchestrator_agent"
                  mono disabled={!!editingName}
                />
              </Field>

              <Field label="Provider">
                <select value={form.provider_id} onChange={(e) => onModalProviderChange(e.target.value)} style={modalSelectStyle}>
                  {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>

              <Field label="Modelo">
                <select value={form.model_id} onChange={(e) => setField('model_id', e.target.value)} style={modalSelectStyle}>
                  {modalProviderModels.length > 0
                    ? modalProviderModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)
                    : <option value={form.model_id}>{form.model_id || '— nenhum modelo ativo —'}</option>
                  }
                </select>
              </Field>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Temperature (0–2)">
                  <ModalInput value={form.temperature} onChange={(v) => setField('temperature', v)} placeholder="0.7" />
                </Field>
                <Field label="Max Tokens">
                  <ModalInput value={form.max_tokens} onChange={(v) => setField('max_tokens', v)} placeholder="padrão do modelo" />
                </Field>
              </div>

              <Field label="System Prompt (opcional)">
                <textarea
                  value={form.system_prompt}
                  onChange={(e) => setField('system_prompt', e.target.value)}
                  placeholder="Instrução de sistema personalizada..."
                  rows={4}
                  style={{
                    background: 'hsl(222 30% 14%)', border: '1px solid hsl(222 30% 22%)',
                    borderRadius: '6px', color: 'hsl(210 40% 90%)', fontSize: '0.8125rem',
                    padding: '8px 10px', outline: 'none', width: '100%', boxSizing: 'border-box',
                    resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5,
                  }}
                />
              </Field>

              <Field label="Status">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
                  <div
                    onClick={() => setField('enabled', !form.enabled)}
                    style={{
                      width: '32px', height: '18px', borderRadius: '100px', position: 'relative', flexShrink: 0,
                      background: form.enabled ? 'hsl(221 83% 55%)' : 'hsl(222 30% 22%)', transition: 'background 0.2s',
                    }}
                  >
                    <div style={{
                      position: 'absolute', top: '3px', left: form.enabled ? '17px' : '3px',
                      width: '12px', height: '12px', borderRadius: '100px', background: 'white', transition: 'left 0.2s',
                    }} />
                  </div>
                  <span style={{ fontSize: '0.8125rem', color: 'hsl(210 40% 80%)' }}>
                    {form.enabled ? 'Ativo' : 'Inativo'}
                  </span>
                </label>
              </Field>
            </div>

            {modalError && (
              <p style={{ margin: 0, fontSize: '0.8125rem', color: 'hsl(0 72% 65%)', background: 'hsl(0 72% 50% / 0.08)', border: '1px solid hsl(0 72% 50% / 0.2)', borderRadius: '6px', padding: '8px 12px' }}>
                {modalError}
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={closeModal} style={{ ...btnBase, background: 'transparent', color: 'hsl(215 20% 55%)', border: '1px solid hsl(222 30% 22%)' }}>
                Cancelar
              </button>
              <button onClick={handleSave} disabled={modalSaving} style={{ ...btnBase, background: 'hsl(221 83% 53% / 0.15)', color: 'hsl(221 83% 70%)', border: '1px solid hsl(221 83% 53% / 0.35)', opacity: modalSaving ? 0.6 : 1 }}>
                {modalSaving ? 'Salvando…' : (editingName ? 'Salvar' : 'Criar Agente')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Helpers ────────────────────────────────────────────────────────────────

const btnBase: React.CSSProperties = {
  padding: '8px 16px', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 500, cursor: 'pointer',
}

const modalSelectStyle: React.CSSProperties = {
  width: '100%', background: 'hsl(222 30% 14%)', border: '1px solid hsl(222 30% 22%)',
  borderRadius: '6px', color: 'hsl(210 40% 90%)', fontSize: '0.875rem', padding: '8px 10px', outline: 'none',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <label style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.05em', color: 'hsl(215 20% 48%)', textTransform: 'uppercase' }}>{label}</label>
      {children}
    </div>
  )
}

function ModalInput({ value, onChange, placeholder, mono, disabled }: { value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean; disabled?: boolean }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      style={{
        background: disabled ? 'hsl(222 30% 11%)' : 'hsl(222 30% 14%)',
        border: '1px solid hsl(222 30% 22%)', borderRadius: '6px',
        color: disabled ? 'hsl(215 20% 40%)' : 'hsl(210 40% 90%)',
        fontSize: '0.875rem', padding: '8px 10px', outline: 'none',
        fontFamily: mono ? 'JetBrains Mono, monospace' : undefined,
        width: '100%', boxSizing: 'border-box', cursor: disabled ? 'not-allowed' : undefined,
      }}
    />
  )
}

function IconBtn({ children, title, onClick, danger, loading }: { children: React.ReactNode; title?: string; onClick: () => void; danger?: boolean; loading?: boolean }) {
  return (
    <button
      title={title} onClick={onClick} disabled={loading}
      style={{
        width: '28px', height: '28px', borderRadius: '6px', border: 'none',
        cursor: loading ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: danger ? 'hsl(0 72% 50% / 0.08)' : 'hsl(222 30% 16%)',
        color: danger ? 'hsl(0 72% 60%)' : 'hsl(215 20% 55%)',
        opacity: loading ? 0.5 : 1, transition: 'all 0.15s',
      }}
    >
      {children}
    </button>
  )
}

function PencilIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  )
}
