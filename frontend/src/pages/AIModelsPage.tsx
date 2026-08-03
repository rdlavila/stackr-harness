import { useEffect, useState } from 'react'
import type { AIModel, Provider } from '../types'
import { modelsApi } from '../services/models'
import { providersApi } from '../services/providers'

const PROVIDER_STYLE: Record<string, React.CSSProperties> = {
  anthropic:  { color: 'hsl(25 95% 62%)',  background: 'hsl(25 95% 53% / 0.12)',  border: '1px solid hsl(25 95% 53% / 0.3)' },
  openai:     { color: 'hsl(142 71% 52%)', background: 'hsl(142 71% 45% / 0.12)', border: '1px solid hsl(142 71% 45% / 0.3)' },
  google:     { color: 'hsl(221 83% 65%)', background: 'hsl(221 83% 53% / 0.12)', border: '1px solid hsl(221 83% 53% / 0.3)' },
  openrouter: { color: 'hsl(262 83% 72%)', background: 'hsl(262 83% 53% / 0.12)', border: '1px solid hsl(262 83% 53% / 0.3)' },
  ollama:     { color: 'hsl(199 89% 60%)', background: 'hsl(199 89% 48% / 0.12)', border: '1px solid hsl(199 89% 48% / 0.3)' },
  lm_studio:  { color: 'hsl(300 70% 68%)', background: 'hsl(300 70% 50% / 0.12)', border: '1px solid hsl(300 70% 50% / 0.3)' },
}

function fmt(usd: number) { return usd === 0 ? 'Grátis' : `$${usd}` }
function fmtCtx(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(0)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

const th: React.CSSProperties = {
  padding: '10px 16px',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'hsl(215 20% 48%)',
  borderBottom: '1px solid hsl(222 30% 18%)',
  whiteSpace: 'nowrap',
}
const td: React.CSSProperties = {
  padding: '14px 16px',
  borderBottom: '1px solid hsl(222 30% 14%)',
  fontSize: '0.875rem',
  color: 'hsl(210 40% 90%)',
}

type FormData = {
  name: string
  provider_id: string
  api_model_id: string
  input_cost_per_1m: string
  output_cost_per_1m: string
  context_window: string
  max_tokens: string
  supports_vision: boolean
  supports_tool_calling: boolean
  supports_streaming: boolean
  active: boolean
}

const EMPTY_FORM: FormData = {
  name: '',
  provider_id: '',
  api_model_id: '',
  input_cost_per_1m: '0',
  output_cost_per_1m: '0',
  context_window: '128000',
  max_tokens: '4096',
  supports_vision: false,
  supports_tool_calling: false,
  supports_streaming: true,
  active: true,
}

function modelToForm(m: AIModel): FormData {
  return {
    name: m.name,
    provider_id: m.provider_id,
    api_model_id: m.api_model_id,
    input_cost_per_1m: String(m.input_cost_per_1m),
    output_cost_per_1m: String(m.output_cost_per_1m),
    context_window: String(m.context_window),
    max_tokens: String(m.max_tokens),
    supports_vision: m.supports_vision,
    supports_tool_calling: m.supports_tool_calling,
    supports_streaming: m.supports_streaming,
    active: m.active,
  }
}

function formToPayload(f: FormData) {
  return {
    name: f.name.trim(),
    provider_id: f.provider_id,
    api_model_id: f.api_model_id.trim(),
    input_cost_per_1m: parseFloat(f.input_cost_per_1m) || 0,
    output_cost_per_1m: parseFloat(f.output_cost_per_1m) || 0,
    context_window: parseInt(f.context_window) || 128000,
    max_tokens: parseInt(f.max_tokens) || 4096,
    supports_vision: f.supports_vision,
    supports_tool_calling: f.supports_tool_calling,
    supports_streaming: f.supports_streaming,
    active: f.active,
  }
}

export function AIModelsPage() {
  const [models, setModels] = useState<AIModel[]>([])
  const [providers, setProviders] = useState<Record<string, Provider>>({})
  const [providerList, setProviderList] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<string>('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([modelsApi.list(), providersApi.list()])
      .then(([m, p]) => {
        setModels(m)
        setProviderList(p)
        setProviders(Object.fromEntries(p.map((x) => [x.id, x])))
      })
      .finally(() => setLoading(false))
  }, [])

  function openCreate() {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, provider_id: providerList[0]?.id ?? '' })
    setError(null)
    setModalOpen(true)
  }

  function openEdit(m: AIModel) {
    setEditingId(m.id)
    setForm(modelToForm(m))
    setError(null)
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditingId(null)
  }

  async function toggleActive(model: AIModel) {
    const updated = await modelsApi.toggleActive(model.id, !model.active)
    setModels((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
  }

  async function handleSave() {
    if (!form.name.trim() || !form.provider_id || !form.api_model_id.trim()) {
      setError('Nome, provider e API Model ID são obrigatórios.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload = formToPayload(form)
      if (editingId) {
        const updated = await modelsApi.update(editingId, payload)
        setModels((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
      } else {
        const created = await modelsApi.create(payload)
        setModels((prev) => [...prev, created])
      }
      closeModal()
    } catch (e) {
      setError('Erro ao salvar modelo. Verifique os dados e tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    try {
      await modelsApi.delete(id)
      setModels((prev) => prev.filter((m) => m.id !== id))
    } finally {
      setDeletingId(null)
    }
  }

  function setField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const providerIds = [...new Set(models.map((m) => m.provider_id))]
  const filtered = filter === 'all' ? models : models.filter((m) => m.provider_id === filter)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'hsl(210 40% 96%)', margin: 0 }}>Modelos de IA</h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 55%)', marginTop: '4px' }}>
            {models.length} modelos configurados em {providerIds.length} providers
          </p>
        </div>
        <button
          onClick={openCreate}
          style={{
            padding: '8px 16px',
            borderRadius: '8px',
            fontSize: '0.8125rem',
            fontWeight: 500,
            cursor: 'pointer',
            background: 'hsl(221 83% 53% / 0.15)',
            color: 'hsl(221 83% 70%)',
            border: '1px solid hsl(221 83% 53% / 0.35)',
            transition: 'all 0.15s',
            whiteSpace: 'nowrap',
          }}
        >
          + Novo Modelo
        </button>
      </div>

      {/* Provider filter pills */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {['all', ...providerIds].map((pid) => {
          const isActive = filter === pid
          const label = pid === 'all' ? 'Todos' : (providers[pid]?.name ?? pid)
          const style = isActive && pid !== 'all' ? PROVIDER_STYLE[pid] : undefined
          return (
            <button
              key={pid}
              onClick={() => setFilter(pid)}
              style={{
                padding: '5px 14px',
                borderRadius: '100px',
                fontSize: '0.8125rem',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'all 0.15s',
                ...(isActive
                  ? (style ?? { background: 'hsl(221 83% 53% / 0.12)', color: 'hsl(221 83% 65%)', border: '1px solid hsl(221 83% 53% / 0.3)' })
                  : { background: 'transparent', color: 'hsl(215 20% 55%)', border: '1px solid hsl(222 30% 18%)' }
                ),
              }}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Table */}
      {loading ? (
        <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 55%)' }}>Carregando modelos…</p>
      ) : (
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={th}>Modelo</th>
                <th style={{ ...th, textAlign: 'center' }}>Provider</th>
                <th style={th}>API Model ID</th>
                <th style={{ ...th, textAlign: 'center' }}>Input / 1M</th>
                <th style={{ ...th, textAlign: 'center' }}>Output / 1M</th>
                <th style={{ ...th, textAlign: 'center' }}>Contexto</th>
                <th style={{ ...th, textAlign: 'center' }}>Caps</th>
                <th style={{ ...th, textAlign: 'center' }}>Status</th>
                <th style={{ ...th, textAlign: 'center' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const prov = providers[m.provider_id]
                const ps = PROVIDER_STYLE[m.provider_id] ?? { color: 'hsl(215 20% 55%)', background: 'hsl(222 30% 16%)', border: '1px solid hsl(222 30% 22%)' }
                return (
                  <tr key={m.id} style={{ opacity: m.active ? 1 : 0.4, transition: 'opacity 0.2s' }}>
                    <td style={td}>
                      <span style={{ fontWeight: 500, color: 'hsl(210 40% 96%)' }}>{m.name}</span>
                    </td>
                    <td style={{ ...td, textAlign: 'center' }}>
                      <span style={{ ...ps, fontSize: '0.75rem', padding: '3px 10px', borderRadius: '100px', fontWeight: 500, display: 'inline-block' }}>
                        {prov?.name ?? m.provider_id}
                      </span>
                    </td>
                    <td style={td}>
                      <code style={{ fontSize: '0.75rem', color: 'hsl(215 20% 55%)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {m.api_model_id}
                      </code>
                    </td>
                    <td style={{ ...td, textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(215 20% 65%)' }}>
                      {fmt(m.input_cost_per_1m)}
                    </td>
                    <td style={{ ...td, textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(215 20% 65%)' }}>
                      {fmt(m.output_cost_per_1m)}
                    </td>
                    <td style={{ ...td, textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'hsl(215 20% 55%)' }}>
                      {fmtCtx(m.context_window)}
                    </td>
                    <td style={{ ...td, textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        {m.supports_vision       && <Cap>Vision</Cap>}
                        {m.supports_tool_calling && <Cap>Tools</Cap>}
                        {m.supports_streaming    && <Cap>Stream</Cap>}
                      </div>
                    </td>
                    <td style={{ ...td, textAlign: 'center' }}>
                      <button
                        onClick={() => toggleActive(m)}
                        style={{
                          padding: '4px 12px', borderRadius: '100px', fontSize: '0.75rem', fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s',
                          ...(m.active
                            ? { background: 'hsl(142 71% 45% / 0.12)', color: 'hsl(142 71% 52%)', border: '1px solid hsl(142 71% 45% / 0.3)' }
                            : { background: 'hsl(222 30% 16%)', color: 'hsl(215 20% 55%)', border: '1px solid hsl(222 30% 22%)' }
                          ),
                        }}
                      >
                        {m.active ? 'Ativo' : 'Inativo'}
                      </button>
                    </td>
                    <td style={{ ...td, textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <IconBtn title="Editar" onClick={() => openEdit(m)}>
                          <PencilIcon />
                        </IconBtn>
                        <IconBtn
                          title="Excluir"
                          danger
                          loading={deletingId === m.id}
                          onClick={() => handleDelete(m.id)}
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
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
          style={{
            position: 'fixed', inset: 0, zIndex: 50,
            background: 'hsl(222 40% 8% / 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div style={{
            background: 'hsl(222 30% 11%)',
            border: '1px solid hsl(222 30% 20%)',
            borderRadius: '12px',
            padding: '28px',
            width: '100%',
            maxWidth: '560px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            maxHeight: '90vh',
            overflowY: 'auto',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'hsl(210 40% 96%)' }}>
                {editingId ? 'Editar Modelo' : 'Novo Modelo'}
              </h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', color: 'hsl(215 20% 48%)', cursor: 'pointer', fontSize: '1.25rem', lineHeight: 1, padding: '2px 6px' }}>×</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <Field label="Nome">
                <Input value={form.name} onChange={(v) => setField('name', v)} placeholder="ex: Claude Sonnet 4.6" />
              </Field>

              <Field label="Provider">
                <select
                  value={form.provider_id}
                  onChange={(e) => setField('provider_id', e.target.value)}
                  style={selectStyle}
                >
                  {providerList.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>

              <Field label="API Model ID">
                <Input value={form.api_model_id} onChange={(v) => setField('api_model_id', v)} placeholder="ex: claude-sonnet-4-6" mono />
              </Field>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Input / 1M (USD)">
                  <Input value={form.input_cost_per_1m} onChange={(v) => setField('input_cost_per_1m', v)} placeholder="0" />
                </Field>
                <Field label="Output / 1M (USD)">
                  <Input value={form.output_cost_per_1m} onChange={(v) => setField('output_cost_per_1m', v)} placeholder="0" />
                </Field>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Field label="Context Window (tokens)">
                  <Input value={form.context_window} onChange={(v) => setField('context_window', v)} placeholder="128000" />
                </Field>
                <Field label="Max Tokens">
                  <Input value={form.max_tokens} onChange={(v) => setField('max_tokens', v)} placeholder="4096" />
                </Field>
              </div>

              <Field label="Capacidades">
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', paddingTop: '4px' }}>
                  <Toggle label="Vision" checked={form.supports_vision} onChange={(v) => setField('supports_vision', v)} />
                  <Toggle label="Tools" checked={form.supports_tool_calling} onChange={(v) => setField('supports_tool_calling', v)} />
                  <Toggle label="Stream" checked={form.supports_streaming} onChange={(v) => setField('supports_streaming', v)} />
                </div>
              </Field>

              <Field label="Status">
                <Toggle label="Ativo" checked={form.active} onChange={(v) => setField('active', v)} />
              </Field>
            </div>

            {error && (
              <p style={{ margin: 0, fontSize: '0.8125rem', color: 'hsl(0 72% 65%)', background: 'hsl(0 72% 50% / 0.08)', border: '1px solid hsl(0 72% 50% / 0.2)', borderRadius: '6px', padding: '8px 12px' }}>
                {error}
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={closeModal} style={{ ...btnBase, background: 'transparent', color: 'hsl(215 20% 55%)', border: '1px solid hsl(222 30% 22%)' }}>
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} style={{ ...btnBase, background: 'hsl(221 83% 53% / 0.15)', color: 'hsl(221 83% 70%)', border: '1px solid hsl(221 83% 53% / 0.35)', opacity: saving ? 0.6 : 1 }}>
                {saving ? 'Salvando…' : (editingId ? 'Salvar' : 'Criar Modelo')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const btnBase: React.CSSProperties = {
  padding: '8px 16px', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s',
}

const selectStyle: React.CSSProperties = {
  width: '100%',
  background: 'hsl(222 30% 14%)',
  border: '1px solid hsl(222 30% 22%)',
  borderRadius: '6px',
  color: 'hsl(210 40% 90%)',
  fontSize: '0.875rem',
  padding: '8px 10px',
  outline: 'none',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <label style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.05em', color: 'hsl(215 20% 48%)', textTransform: 'uppercase' }}>{label}</label>
      {children}
    </div>
  )
}

function Input({ value, onChange, placeholder, mono }: { value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        background: 'hsl(222 30% 14%)',
        border: '1px solid hsl(222 30% 22%)',
        borderRadius: '6px',
        color: 'hsl(210 40% 90%)',
        fontSize: '0.875rem',
        padding: '8px 10px',
        outline: 'none',
        fontFamily: mono ? 'JetBrains Mono, monospace' : undefined,
        width: '100%',
        boxSizing: 'border-box',
      }}
    />
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
      <div
        onClick={() => onChange(!checked)}
        style={{
          width: '32px', height: '18px', borderRadius: '100px', transition: 'background 0.2s', position: 'relative', flexShrink: 0,
          background: checked ? 'hsl(221 83% 55%)' : 'hsl(222 30% 22%)',
        }}
      >
        <div style={{
          position: 'absolute', top: '3px', left: checked ? '17px' : '3px',
          width: '12px', height: '12px', borderRadius: '100px', background: 'white', transition: 'left 0.2s',
        }} />
      </div>
      <span style={{ fontSize: '0.8125rem', color: 'hsl(210 40% 80%)' }}>{label}</span>
    </label>
  )
}

function IconBtn({ children, title, onClick, danger, loading }: { children: React.ReactNode; title?: string; onClick: () => void; danger?: boolean; loading?: boolean }) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={loading}
      style={{
        width: '28px', height: '28px', borderRadius: '6px', border: 'none', cursor: loading ? 'wait' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s', flexShrink: 0,
        background: danger ? 'hsl(0 72% 50% / 0.08)' : 'hsl(222 30% 16%)',
        color: danger ? 'hsl(0 72% 60%)' : 'hsl(215 20% 55%)',
        opacity: loading ? 0.5 : 1,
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

function Cap({ children }: { children: string }) {
  return (
    <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '4px', background: 'hsl(222 30% 16%)', color: 'hsl(215 20% 58%)', border: '1px solid hsl(222 30% 22%)', fontWeight: 500 }}>
      {children}
    </span>
  )
}
