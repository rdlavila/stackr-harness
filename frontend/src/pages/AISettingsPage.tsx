import { useEffect, useState } from 'react'
import { CheckIcon, CpuIcon, FolderIcon, KeyRoundIcon } from 'lucide-react'
import type { Provider } from '../types'
import { providersApi } from '../services/providers'
import { settingsApi } from '../services/api'
import { PROVIDER_STATUS } from '../lib/useProviderHealth'
import { cn, plural } from '../lib/ui'
import { Brief, Button, Card, CardHeader, Field, Input, Loading, Notice, PageHeader, SheetBar, StatusIndicator } from '../components/ui'

type Section = 'workspace' | 'keys' | 'local'

const LOCAL_TYPES = ['ollama', 'lm_studio']

function SaveButton({ saving, saved, onClick }: { saving: boolean; saved: boolean; onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick} loading={saving}>
      {saved && <CheckIcon className="text-success" aria-hidden />}
      {saved ? 'Salvo' : 'Salvar'}
    </Button>
  )
}

export function AISettingsPage() {
  const [section, setSection] = useState<Section>('workspace')
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({})
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [workspaceRoot, setWorkspaceRoot] = useState('')
  const [savedRoot, setSavedRoot] = useState('')
  const [workspaceSaved, setWorkspaceSaved] = useState(false)
  const [workspaceSaving, setWorkspaceSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([providersApi.list(), settingsApi.get()])
      .then(([p, s]) => {
        setProviders(p)
        setApiKeys(Object.fromEntries(p.map((pr) => [pr.id, pr.api_key ?? ''])))
        setWorkspaceRoot(s.workspace_root ?? '')
        setSavedRoot(s.workspace_root ?? '')
      })
      .catch(() => setLoadError('Não foi possível carregar as configurações. Verifique se o backend está no ar.'))
      .finally(() => setLoading(false))
  }, [])

  async function saveWorkspaceRoot() {
    setWorkspaceSaving(true)
    setSaveError(null)
    try {
      const s = await settingsApi.update({ workspace_root: workspaceRoot.trim() || null })
      setSavedRoot(s.workspace_root ?? '')
      setWorkspaceSaved(true)
      setTimeout(() => setWorkspaceSaved(false), 2500)
    } catch {
      setSaveError('Não foi possível salvar o diretório do workspace.')
    } finally {
      setWorkspaceSaving(false)
    }
  }

  async function saveApiKey(providerId: string) {
    setSavingKey(providerId)
    setSaveError(null)
    try {
      const updated = await providersApi.updateApiKey(providerId, apiKeys[providerId] ?? '')
      setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setSavedKey(providerId)
      setTimeout(() => setSavedKey(null), 2500)
    } catch {
      setSaveError('Não foi possível salvar a chave de API.')
    } finally {
      setSavingKey(null)
    }
  }

  const cloudProviders = providers.filter((p) => !LOCAL_TYPES.includes(p.provider_type) && p.provider_type !== 'custom')
  const localProviders = providers.filter((p) => LOCAL_TYPES.includes(p.provider_type))
  const withKey = cloudProviders.filter((p) => p.api_key)
  const localOnline = localProviders.filter((p) => p.status === 'online')

  const menu: Array<{ id: Section; label: string; icon: typeof FolderIcon }> = [
    { id: 'workspace', label: 'Workspace', icon: FolderIcon },
    { id: 'keys', label: 'Chaves de API', icon: KeyRoundIcon },
    ...(localProviders.length > 0 ? [{ id: 'local' as const, label: 'Providers locais', icon: CpuIcon }] : []),
  ]

  const brief = [
    savedRoot ? `Os projetos ficam em ${savedRoot}.` : 'O diretório do workspace ainda não foi definido, então não dá para escolher um projeto ao criar uma tarefa.',
    cloudProviders.length > 0 && `${withKey.length} de ${plural(cloudProviders.length, 'provider na nuvem tem', 'providers na nuvem têm')} chave de API.`,
    localProviders.length > 0 && `${plural(localOnline.length, 'provider local está online', 'providers locais estão online')}.`,
  ].filter(Boolean).join(' ')

  const sectionLabel = menu.find((m) => m.id === section)?.label

  return (
    <>
      <SheetBar section="Configurações" detail={sectionLabel} />
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Configurações"
          title="Configurações"
          description="Onde ficam os projetos e como o Harness acessa cada provider de IA."
        />

        {loadError && <Notice>{loadError}</Notice>}
        {loading ? <Loading label="Carregando configurações" /> : !loadError && (
          <>
            <Brief>{brief}</Brief>

            <div className="grid items-start gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
              <nav aria-label="Seções das configurações" className="flex flex-col gap-0.5 md:sticky md:top-20">
                {menu.map((m) => {
                  const active = section === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { setSection(m.id); setSaveError(null) }}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-[13.5px] transition-colors',
                        active
                          ? 'bg-surface font-semibold text-text-strong shadow-elev-1 [&_svg]:text-brand-600'
                          : 'font-medium text-text-default hover:bg-surface-hover hover:text-text-strong',
                      )}
                    >
                      <m.icon className="size-4 shrink-0 stroke-[1.7]" aria-hidden />
                      {m.label}
                    </button>
                  )
                })}
              </nav>

              <div className="flex min-w-0 flex-col gap-4">
                {saveError && <Notice>{saveError}</Notice>}

                {section === 'workspace' && (
                  <Card>
                    <CardHeader
                      title="Workspace"
                      description="O Harness lista as subpastas deste diretório ao criar uma tarefa e envia a estrutura do projeto escolhido aos agentes."
                    />
                    <div className="px-5 pt-4 pb-5">
                      <div className="flex flex-wrap items-end gap-3">
                        <Field label="Diretório dos projetos" htmlFor="f-workspace-root" className="min-w-64 flex-1">
                          <Input id="f-workspace-root" mono value={workspaceRoot} onChange={(e) => setWorkspaceRoot(e.target.value)} placeholder="/Users/voce/dev" />
                        </Field>
                        <SaveButton saving={workspaceSaving} saved={workspaceSaved} onClick={() => { void saveWorkspaceRoot() }} />
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-text-muted">Caminho absoluto na máquina onde o backend roda.</p>
                    </div>
                  </Card>
                )}

                {section === 'keys' && (
                  <Card className="overflow-hidden">
                    <CardHeader title="Chaves de API" description="Guardadas no banco de dados local e mantidas entre reinicializações." />
                    {cloudProviders.length === 0 ? (
                      <p className="px-5 py-8 text-sm text-text-muted">Nenhum provider na nuvem cadastrado.</p>
                    ) : (
                      <ul className="mt-3">
                        {cloudProviders.map((p) => (
                          <li key={p.id} className="flex flex-wrap items-center gap-4 border-t border-border-subtle px-5 py-3.5">
                            <div className="w-40 shrink-0">
                              <label htmlFor={`f-key-${p.id}`} className="block text-[13.5px] font-semibold text-text-strong">{p.name}</label>
                              <span className="text-[12.5px] text-text-muted">{p.api_key ? 'Chave cadastrada' : 'Sem chave'}</span>
                            </div>
                            <Input
                              id={`f-key-${p.id}`}
                              type="password"
                              autoComplete="off"
                              value={apiKeys[p.id] ?? ''}
                              onChange={(e) => setApiKeys((k) => ({ ...k, [p.id]: e.target.value }))}
                              placeholder={`Chave de API da ${p.name}`}
                              className="min-w-56 flex-1"
                            />
                            <SaveButton saving={savingKey === p.id} saved={savedKey === p.id} onClick={() => { void saveApiKey(p.id) }} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                )}

                {section === 'local' && (
                  <Card className="overflow-hidden">
                    <CardHeader title="Providers locais" description="Rodam na sua máquina e não precisam de chave de API." />
                    <ul className="mt-3">
                      {localProviders.map((p) => {
                        const status = PROVIDER_STATUS[p.status] ?? PROVIDER_STATUS.unknown
                        return (
                          <li key={p.id} className="flex items-center justify-between gap-4 border-t border-border-subtle px-5 py-3.5">
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-semibold text-text-strong">{p.name}</p>
                              <p className="truncate font-mono text-[12.5px] text-text-muted">{p.base_url ?? 'Sem endereço definido'}</p>
                            </div>
                            <StatusIndicator tone={status.tone} label={status.label} />
                          </li>
                        )
                      })}
                    </ul>
                  </Card>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
