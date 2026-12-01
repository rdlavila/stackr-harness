import { useEffect, useMemo, useState } from 'react'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import type { Page } from '../App'
import type { AgentConfig, AIModel, Provider } from '../types'
import { agentConfigsApi, modelsApi } from '../services/models'
import { providersApi } from '../services/providers'
import { cn, plural } from '../lib/ui'
import { Brief, BriefAction, Button, Card, CardHeader, DetailList, Dialog, Field, Input, Loading, Notice, PageHeader, Select, SheetBar, StatusIndicator, Switch, Textarea } from '../components/ui'

const ORCHESTRATOR = 'orchestrator_agent'

/** Nome em português e papel de cada agente do pipeline; o identificador continua em inglês. */
const AGENT_INFO: Record<string, { label: string; role: string }> = {
  orchestrator_agent: { label: 'Orquestrador', role: 'Controla o fluxo, valida gates e bloqueia etapas inválidas' },
  planner_agent: { label: 'Planejador', role: 'Analisa requisitos e cria o plano técnico' },
  architect_agent: { label: 'Arquiteto', role: 'Define arquitetura e componentes' },
  developer_agent: { label: 'Desenvolvedor', role: 'Gera e implementa o código' },
  reviewer_agent: { label: 'Revisor', role: 'Revisa qualidade e padrões' },
  qa_agent: { label: 'QA', role: 'Executa testes e validações' },
  documentation_agent: { label: 'Documentação', role: 'Gera documentação e changelog' },
}

const infoOf = (name: string) => AGENT_INFO[name] ?? { label: name, role: 'Agente personalizado' }
const initials = (label: string) => label.slice(0, 2).toUpperCase()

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

/** Cartão do organograma: iniciais em círculo neutro, nome, papel, modelo e situação. */
function AgentCard({ cfg, modelName, selected, top, onSelect }: { cfg: AgentConfig; modelName: string; selected: boolean; top?: boolean; onSelect: () => void }) {
  const info = infoOf(cfg.agent_name)
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex min-w-0 cursor-pointer flex-col gap-2.5 rounded-lg border bg-surface p-3.5 text-left shadow-elev-1 transition-[border-color,box-shadow] hover:border-brand-300',
        top ? 'w-full max-w-xs' : 'w-full',
        selected || top ? 'border-brand-600' : 'border-border-subtle',
        (selected || top) && 'ring-3 ring-brand-50',
        !cfg.enabled && 'opacity-70',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-subtle text-[13px] font-semibold text-text-default shadow-[inset_0_0_0_1px_var(--border-subtle)]">{initials(info.label)}</span>
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold text-text-strong">{info.label}</p>
          <p className="truncate font-mono text-[11.5px] text-text-muted">{cfg.agent_name}</p>
        </div>
      </div>
      <p className="line-clamp-2 min-h-[2.6em] text-[12.5px] leading-[1.3] text-text-muted">{info.role}</p>
      <p className="truncate text-[12.5px] text-text-default">{modelName}</p>
      <StatusIndicator tone={cfg.enabled ? 'success' : 'neutral'} label={cfg.enabled ? 'Ativo' : 'Inativo'} size="sm" />
    </button>
  )
}

/** Organograma: o orquestrador no topo e os agentes que ele chama ligados por linhas finas. */
function OrgChart({ top, others, selected, onSelect, modelNameOf }: { top: AgentConfig[]; others: AgentConfig[]; selected: string | null; onSelect: (name: string) => void; modelNameOf: (c: AgentConfig) => string }) {
  const columns = Math.min(Math.max(others.length, 1), 6)
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[56rem] flex-col items-center py-1">
        {top.length > 0 && (
          <div className="flex w-full flex-wrap justify-center gap-3">
            {top.map((c) => <AgentCard key={c.agent_name} cfg={c} top modelName={modelNameOf(c)} selected={selected === c.agent_name} onSelect={() => onSelect(c.agent_name)} />)}
          </div>
        )}
        {top.length > 0 && others.length > 0 && (
          <>
            <span className="h-5 w-[1.5px] bg-border-strong/50" aria-hidden />
            {columns > 1 ? (
              <div className="relative h-5" style={{ width: `calc(${100 - 100 / columns}% - ${12 - 12 / columns}px)` }} aria-hidden>
                <span className="absolute inset-x-0 top-0 h-[1.5px] bg-border-strong/50" />
                {Array.from({ length: columns }, (_, i) => (
                  <span key={i} className="absolute top-0 h-5 w-[1.5px] bg-border-strong/50" style={{ left: `${(i / (columns - 1)) * 100}%` }} />
                ))}
              </div>
            ) : (
              <span className="h-5 w-[1.5px] bg-border-strong/50" aria-hidden />
            )}
          </>
        )}
        {others.length > 0 && (
          <div className="grid w-full gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {others.map((c) => <AgentCard key={c.agent_name} cfg={c} modelName={modelNameOf(c)} selected={selected === c.agent_name} onSelect={() => onSelect(c.agent_name)} />)}
          </div>
        )}
      </div>
    </div>
  )
}

export function AgentConfigurationPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [configs, setConfigs] = useState<AgentConfig[]>([])
  const [models, setModels] = useState<AIModel[]>([])
  const [providers, setProviders] = useState<Provider[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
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
      .catch(() => setLoadError('Não foi possível carregar os agentes. Confira se a API do Harness está no ar.'))
      .finally(() => setLoaded(true))
  }, [])

  const getProviderModels = (pid: string) => models.filter((m) => m.provider_id === pid && m.active)
  const modelNameOf = (c: AgentConfig) => models.find((m) => m.id === c.model_id)?.name ?? c.model_id
  const providerNameOf = (c: AgentConfig) => providers.find((p) => p.id === c.provider_id)?.name ?? c.provider_id

  const top = configs.filter((c) => c.agent_name === ORCHESTRATOR)
  const others = configs.filter((c) => c.agent_name !== ORCHESTRATOR)
  const current = configs.find((c) => c.agent_name === selected) ?? top[0] ?? configs[0] ?? null

  const summary = useMemo(() => {
    if (configs.length === 0) return 'Nenhum agente configurado ainda. Crie o primeiro e associe um provider e um modelo.'
    const enabled = configs.filter((c) => c.enabled)
    const activeModelIds = new Set(models.filter((m) => m.active).map((m) => m.id))
    const withoutModel = enabled.filter((c) => !activeModelIds.has(c.model_id)).map((c) => infoOf(c.agent_name).label)
    const usage = new Map<string, number>()
    for (const c of enabled) usage.set(c.model_id, (usage.get(c.model_id) ?? 0) + 1)
    const [topModel, topCount] = [...usage.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0]
    const parts = [`${plural(configs.length, 'agente', 'agentes')}, ${plural(enabled.length, 'ativo', 'ativos')}.`]
    if (topModel && topCount > 1) parts.push(`${topCount} usam ${models.find((m) => m.id === topModel)?.name ?? topModel}.`)
    if (withoutModel.length) parts.push(`Sem modelo ativo: ${withoutModel.join(', ')}.`)
    return parts.join(' ')
  }, [configs, models])

  const needsModel = configs.some((c) => c.enabled && !models.some((m) => m.id === c.model_id && m.active))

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
      setSelected(null)
    } finally { setDeletingId(null) }
  }

  function openCreate() {
    setEditingName(null)
    const pid = providers[0]?.id ?? ''
    setForm({ ...EMPTY_FORM, provider_id: pid, model_id: getProviderModels(pid)[0]?.id ?? '' })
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
        setSelected(created.agent_name)
      }
      closeModal()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      setModalError(msg.includes('409') ? 'Já existe um agente com esse nome.' : 'Erro ao salvar. Verifique os dados.')
    } finally { setModalSaving(false) }
  }

  function onModalProviderChange(pid: string) {
    const first = getProviderModels(pid)[0]
    setForm((prev) => ({ ...prev, provider_id: pid, model_id: first?.id ?? '' }))
  }

  const modalProviderModels = getProviderModels(form.provider_id)

  return (
    <>
      <SheetBar
        section="Agentes"
        detail={current ? infoOf(current.agent_name).label : undefined}
        actions={<Button onClick={openCreate}><PlusIcon aria-hidden /> Novo agente</Button>}
      />
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Agentes"
          title="Agentes do pipeline"
          description="O orquestrador controla o fluxo e chama cada agente na sua etapa. Associe cada um a um provider e a um modelo."
        />

        {loadError && <Notice>{loadError}</Notice>}
        {!loaded ? <Loading label="Carregando agentes" /> : !loadError && (
          <>
            <Brief action={needsModel ? <BriefAction onClick={() => onNavigate('models')}>Ver modelos</BriefAction> : undefined}>{summary}</Brief>

            {configs.length > 0 && (
              <OrgChart top={top} others={others} selected={current?.agent_name ?? null} onSelect={setSelected} modelNameOf={modelNameOf} />
            )}

            {current && (
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <Card>
                  <CardHeader
                    title={infoOf(current.agent_name).label}
                    description={<span className="font-mono">{current.agent_name}</span>}
                    actions={(
                      <>
                        <Button variant="secondary" size="sm" onClick={() => openEdit(current)}><PencilIcon aria-hidden /> Editar</Button>
                        <Button variant="danger" size="sm" onClick={() => { void handleDelete(current.agent_name) }} loading={deletingId === current.agent_name} aria-label={`Excluir ${current.agent_name}`}>
                          {deletingId !== current.agent_name && <Trash2Icon aria-hidden />}
                        </Button>
                      </>
                    )}
                  />
                  <DetailList
                    className="px-5 pt-4 pb-4"
                    items={[
                      ['Papel', infoOf(current.agent_name).role],
                      [current.agent_name === ORCHESTRATOR ? 'Coordena' : 'Responde a', current.agent_name === ORCHESTRATOR ? plural(others.length, 'agente', 'agentes') : (top.length ? 'Orquestrador' : '—')],
                      ['Provider', providerNameOf(current)],
                      ['Modelo', modelNameOf(current)],
                      ['Temperatura', <span className="tabular-nums">{current.temperature.toLocaleString('pt-BR')}</span>],
                      ['Máximo de tokens', current.max_tokens ? <span className="tabular-nums">{current.max_tokens.toLocaleString('pt-BR')}</span> : 'Padrão do modelo'],
                    ]}
                  />
                  <div className="border-t border-border-subtle px-5 py-4">
                    <Switch
                      checked={current.enabled}
                      onChange={(v) => { void update(current.agent_name, { enabled: v }) }}
                      disabled={saving === current.agent_name}
                      label={current.enabled ? 'Ativo' : 'Inativo'}
                      description="Agentes inativos não são chamados pelo orquestrador."
                    />
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Modelo e instrução" description={saving === current.agent_name ? 'Salvando…' : 'As mudanças são salvas assim que você escolhe.'} />
                  <div className="grid gap-4 px-5 pt-4 sm:grid-cols-2">
                    <Field label="Provider" htmlFor="agent-provider">
                      <Select
                        id="agent-provider"
                        value={current.provider_id}
                        onChange={(e) => { void update(current.agent_name, { provider_id: e.target.value, model_id: getProviderModels(e.target.value)[0]?.id ?? current.model_id }) }}
                      >
                        {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </Select>
                    </Field>
                    <Field label="Modelo" htmlFor="agent-model" hint={getProviderModels(current.provider_id).length === 0 ? 'Nenhum modelo ativo neste provider.' : undefined}>
                      <Select id="agent-model" value={current.model_id} onChange={(e) => { void update(current.agent_name, { model_id: e.target.value }) }}>
                        {getProviderModels(current.provider_id).length > 0
                          ? getProviderModels(current.provider_id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)
                          : <option value={current.model_id}>{current.model_id}</option>}
                      </Select>
                    </Field>
                    <Field label="Temperatura" htmlFor="agent-temperature" hint="De 0 a 2. Mais baixa, respostas mais previsíveis.">
                      <Input
                        id="agent-temperature"
                        type="number" min={0} max={2} step={0.1}
                        value={current.temperature}
                        onChange={(e) => { void update(current.agent_name, { temperature: parseFloat(e.target.value) }) }}
                        className="tabular-nums"
                      />
                    </Field>
                  </div>
                  <div className="px-5 pt-4 pb-5">
                    <p className="mb-1.5 text-[13px] font-semibold text-text-strong">Instrução de sistema</p>
                    <p className="rounded-md bg-surface-subtle px-4 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-text-default">
                      {current.system_prompt || 'Sem instrução personalizada: o agente usa o prompt padrão do Harness.'}
                    </p>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </div>

      {modalOpen && (
        <Dialog
          title={editingName ? 'Editar agente' : 'Novo agente'}
          onClose={closeModal}
          footer={(
            <>
              <Button variant="ghost" onClick={closeModal}>Cancelar</Button>
              <Button onClick={() => { void handleSave() }} loading={modalSaving}>{editingName ? 'Salvar' : 'Criar agente'}</Button>
            </>
          )}
        >
          <Field label="Nome do agente" htmlFor="f-agent-name" hint={editingName ? 'O nome identifica o agente e não pode ser alterado.' : 'Em inglês, como os demais: por exemplo, security_agent.'}>
            <Input id="f-agent-name" mono value={form.agent_name} onChange={(e) => setField('agent_name', e.target.value)} placeholder="orchestrator_agent" disabled={!!editingName} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Provider" htmlFor="f-agent-provider">
              <Select id="f-agent-provider" value={form.provider_id} onChange={(e) => onModalProviderChange(e.target.value)}>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label="Modelo" htmlFor="f-agent-model">
              <Select id="f-agent-model" value={form.model_id} onChange={(e) => setField('model_id', e.target.value)}>
                {modalProviderModels.length > 0
                  ? modalProviderModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)
                  : <option value={form.model_id}>{form.model_id || 'Nenhum modelo ativo'}</option>}
              </Select>
            </Field>
            <Field label="Temperatura" htmlFor="f-agent-temperature" hint="De 0 a 2.">
              <Input id="f-agent-temperature" value={form.temperature} onChange={(e) => setField('temperature', e.target.value)} placeholder="0,7" inputMode="decimal" />
            </Field>
            <Field label="Máximo de tokens" htmlFor="f-agent-max-tokens" hint="Vazio usa o padrão do modelo.">
              <Input id="f-agent-max-tokens" value={form.max_tokens} onChange={(e) => setField('max_tokens', e.target.value)} placeholder="Padrão do modelo" inputMode="numeric" />
            </Field>
          </div>
          <Field label="Instrução de sistema" htmlFor="f-agent-prompt" hint="Opcional. Substitui o prompt padrão do agente.">
            <Textarea id="f-agent-prompt" value={form.system_prompt} onChange={(e) => setField('system_prompt', e.target.value)} placeholder="Instrução de sistema personalizada" rows={4} className="resize-y" />
          </Field>
          <Switch checked={form.enabled} onChange={(v) => setField('enabled', v)} label={form.enabled ? 'Ativo' : 'Inativo'} description="Agentes inativos não são chamados pelo orquestrador." />
          {modalError && <Notice>{modalError}</Notice>}
        </Dialog>
      )}
    </>
  )
}
