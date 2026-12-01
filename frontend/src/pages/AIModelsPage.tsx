import { useEffect, useState } from 'react'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import type { AIModel, Provider } from '../types'
import { modelsApi } from '../services/models'
import { providersApi } from '../services/providers'
import { Brief, Button, Card, Dialog, EmptyState, Field, Input, KpiStrip, KpiTile, Loading, Notice, PageHeader, Select, SheetBar, Switch, Tabs } from '../components/ui'
import { cn, formatTokens, plural, td, tdNum, th, thRight } from '../lib/ui'

function formatPrice(usd: number) {
  if (usd === 0) return 'Grátis'
  return `US$ ${usd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`
}

function capabilities(m: AIModel) {
  const caps = [m.supports_vision && 'Visão', m.supports_tool_calling && 'Ferramentas', m.supports_streaming && 'Streaming'].filter(Boolean)
  return caps.length ? caps.join(', ') : 'Nenhuma'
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
    input_cost_per_1m: parseFloat(f.input_cost_per_1m.replace(',', '.')) || 0,
    output_cost_per_1m: parseFloat(f.output_cost_per_1m.replace(',', '.')) || 0,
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
  const [loadError, setLoadError] = useState<string | null>(null)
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
      .catch(() => setLoadError('Não foi possível carregar os modelos. Verifique se o backend está no ar.'))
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
      setError('Nome, provider e ID do modelo na API são obrigatórios.')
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
    } catch {
      setError('Não foi possível salvar o modelo. Verifique os dados e tente de novo.')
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

  const providerName = (id: string) => providers[id]?.name ?? id
  const providerIds = [...new Set(models.map((m) => m.provider_id))]
  const filtered = filter === 'all' ? models : models.filter((m) => m.provider_id === filter)
  const active = models.filter((m) => m.active)
  const paid = active.filter((m) => m.input_cost_per_1m > 0)
  const cheapest = paid.length ? paid.reduce((a, b) => (b.input_cost_per_1m < a.input_cost_per_1m ? b : a)) : null
  const free = active.length - paid.length
  const widest = active.length ? active.reduce((a, b) => (b.context_window > a.context_window ? b : a)) : null

  const summary = models.length === 0
    ? 'Nenhum modelo cadastrado ainda. Cadastre um modelo para associá-lo aos agentes.'
    : [
        `${plural(active.length, 'modelo ativo', 'modelos ativos')} de ${models.length}, em ${plural(providerIds.length, 'provider', 'providers')}.`,
        cheapest && `O menor custo de entrada entre os pagos é o ${cheapest.name}, a ${formatPrice(cheapest.input_cost_per_1m)} por milhão de tokens.`,
        free > 0 && `${plural(free, 'modelo ativo é gratuito', 'modelos ativos são gratuitos')}.`,
      ].filter(Boolean).join(' ')

  return (
    <>
      <SheetBar section="Modelos" actions={<Button onClick={openCreate}><PlusIcon aria-hidden /> Novo modelo</Button>} />
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Modelos"
          title="Modelos de IA"
          description="Os modelos que os agentes podem usar, com preço por milhão de tokens, janela de contexto e capacidades."
        />

        {loadError && <Notice>{loadError}</Notice>}
        {loading ? <Loading label="Carregando modelos" /> : !loadError && (
          <>
            <Brief>{summary}</Brief>

            <KpiStrip>
              <KpiTile label="Modelos ativos" value={active.length} note={`de ${models.length} cadastrados`} bar={models.length ? (active.length / models.length) * 100 : 0} />
              <KpiTile label="Providers" value={providerIds.length} note={plural(providerList.filter((p) => p.active).length, 'ativo nas configurações', 'ativos nas configurações')} />
              <KpiTile label="Menor custo de entrada" value={cheapest ? formatPrice(cheapest.input_cost_per_1m) : '—'} note={cheapest ? `${cheapest.name}, por 1M` : 'Nenhum modelo pago ativo'} />
              <KpiTile label="Maior contexto" value={widest ? formatTokens(widest.context_window) : '—'} unit={widest ? 'tokens' : undefined} note={widest?.name} />
            </KpiStrip>

            <Card className="overflow-hidden">
              <div className="px-5 pt-2">
                <Tabs
                  label="Filtrar por provider"
                  value={filter}
                  onChange={setFilter}
                  items={[
                    { id: 'all', label: 'Todos', count: models.length },
                    ...providerIds.map((pid) => ({ id: pid, label: providerName(pid), count: models.filter((m) => m.provider_id === pid).length })),
                  ]}
                />
              </div>
              {filtered.length === 0 ? (
                <EmptyState>Nenhum modelo cadastrado.</EmptyState>
              ) : (
                <div className="overflow-x-auto px-1.5 pb-1.5">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className={th}>Modelo</th>
                        <th className={th}>Provider</th>
                        <th className={th}>ID na API</th>
                        <th className={thRight}>Entrada / 1M</th>
                        <th className={thRight}>Saída / 1M</th>
                        <th className={thRight}>Contexto</th>
                        <th className={th}>Capacidades</th>
                        <th className={th}>Situação</th>
                        <th className={thRight}><span className="sr-only">Ações</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((m) => (
                        <tr key={m.id} className="transition-colors hover:bg-surface-hover">
                          <td className={cn(td, 'font-semibold', m.active ? 'text-text-strong' : 'text-text-muted')}>{m.name}</td>
                          <td className={td}>{providerName(m.provider_id)}</td>
                          <td className={cn(td, 'font-mono text-[12.5px] text-text-muted')}>{m.api_model_id}</td>
                          <td className={tdNum}>{formatPrice(m.input_cost_per_1m)}</td>
                          <td className={tdNum}>{formatPrice(m.output_cost_per_1m)}</td>
                          <td className={tdNum}>{formatTokens(m.context_window)}</td>
                          <td className={cn(td, 'whitespace-nowrap text-text-muted')}>{capabilities(m)}</td>
                          <td className={td}>
                            <Switch checked={m.active} onChange={() => { void toggleActive(m) }} label={m.active ? 'Ativo' : 'Inativo'} />
                          </td>
                          <td className={cn(td, 'text-right')}>
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEdit(m)} aria-label={`Editar ${m.name}`} title="Editar">
                                <PencilIcon aria-hidden />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="hover:bg-danger-subtle hover:text-danger"
                                loading={deletingId === m.id}
                                onClick={() => { void handleDelete(m.id) }}
                                aria-label={`Excluir ${m.name}`}
                                title="Excluir"
                              >
                                {deletingId !== m.id && <Trash2Icon aria-hidden />}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {modalOpen && (
        <Dialog
          title={editingId ? 'Editar modelo' : 'Novo modelo'}
          onClose={closeModal}
          footer={(
            <>
              <Button variant="ghost" onClick={closeModal}>Cancelar</Button>
              <Button onClick={() => { void handleSave() }} loading={saving}>{editingId ? 'Salvar' : 'Criar modelo'}</Button>
            </>
          )}
        >
          <Field label="Nome" htmlFor="f-model-name">
            <Input id="f-model-name" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Claude Sonnet 4.6" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Provider" htmlFor="f-model-provider">
              <Select id="f-model-provider" value={form.provider_id} onChange={(e) => setField('provider_id', e.target.value)}>
                {providerList.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label="ID na API" htmlFor="f-model-api-id" hint="Exatamente como o provider espera.">
              <Input id="f-model-api-id" mono value={form.api_model_id} onChange={(e) => setField('api_model_id', e.target.value)} placeholder="claude-sonnet-4-6" />
            </Field>
            <Field label="Entrada por 1M de tokens" htmlFor="f-model-input" hint="Em dólares. Zero para gratuito.">
              <Input id="f-model-input" inputMode="decimal" value={form.input_cost_per_1m} onChange={(e) => setField('input_cost_per_1m', e.target.value)} placeholder="0" />
            </Field>
            <Field label="Saída por 1M de tokens" htmlFor="f-model-output" hint="Em dólares. Zero para gratuito.">
              <Input id="f-model-output" inputMode="decimal" value={form.output_cost_per_1m} onChange={(e) => setField('output_cost_per_1m', e.target.value)} placeholder="0" />
            </Field>
            <Field label="Janela de contexto" htmlFor="f-model-context" hint="Em tokens.">
              <Input id="f-model-context" inputMode="numeric" value={form.context_window} onChange={(e) => setField('context_window', e.target.value)} placeholder="128000" />
            </Field>
            <Field label="Máximo de tokens na resposta" htmlFor="f-model-max-tokens">
              <Input id="f-model-max-tokens" inputMode="numeric" value={form.max_tokens} onChange={(e) => setField('max_tokens', e.target.value)} placeholder="4096" />
            </Field>
          </div>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-[13px] font-semibold text-text-strong">Capacidades</legend>
            <Switch checked={form.supports_vision} onChange={(v) => setField('supports_vision', v)} label="Visão" description="Aceita imagens na entrada." />
            <Switch checked={form.supports_tool_calling} onChange={(v) => setField('supports_tool_calling', v)} label="Ferramentas" description="Chama funções durante a resposta." />
            <Switch checked={form.supports_streaming} onChange={(v) => setField('supports_streaming', v)} label="Streaming" description="Devolve a resposta aos poucos." />
          </fieldset>
          <Switch checked={form.active} onChange={(v) => setField('active', v)} label={form.active ? 'Ativo' : 'Inativo'} description="Modelos inativos não aparecem para os agentes." />
          {error && <Notice>{error}</Notice>}
        </Dialog>
      )}
    </>
  )
}
