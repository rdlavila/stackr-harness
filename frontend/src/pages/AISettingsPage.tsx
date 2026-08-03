import { useEffect, useState } from 'react'
import type { Provider } from '../types'
import { providersApi } from '../services/providers'
import { settingsApi } from '../services/api'

const card: React.CSSProperties = {
  background: 'hsl(222 47% 9%)',
  border: '1px solid hsl(222 30% 18%)',
  borderRadius: '12px',
  padding: '24px',
}

const sectionTitle: React.CSSProperties = {
  fontSize: '0.9375rem',
  fontWeight: 600,
  color: 'hsl(210 40% 96%)',
  margin: '0 0 4px 0',
}

const sectionDesc: React.CSSProperties = {
  fontSize: '0.8125rem',
  color: 'hsl(215 20% 55%)',
  margin: '0 0 20px 0',
  lineHeight: 1.5,
}

const fieldLabel: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 500,
  color: 'hsl(215 20% 55%)',
  marginBottom: '6px',
  letterSpacing: '0.02em',
}

const inputBase: React.CSSProperties = {
  width: '100%',
  background: 'hsl(222 47% 7%)',
  border: '1px solid hsl(222 30% 22%)',
  borderRadius: '8px',
  color: 'hsl(210 40% 90%)',
  fontSize: '0.875rem',
  padding: '9px 12px',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
}

const divider: React.CSSProperties = {
  height: '1px',
  background: 'hsl(222 30% 16%)',
  margin: '0',
}

export function AISettingsPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({})
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [workspaceRoot, setWorkspaceRoot] = useState('')
  const [workspaceSaved, setWorkspaceSaved] = useState(false)
  const [workspaceSaving, setWorkspaceSaving] = useState(false)

  useEffect(() => {
    providersApi.list().then((p) => {
      setProviders(p)
      setApiKeys(Object.fromEntries(p.map((pr) => [pr.id, pr.api_key ?? ''])))
    })
    settingsApi.get().then((s) => {
      setWorkspaceRoot(s.workspace_root ?? '')
    }).catch(() => {})
  }, [])

  async function saveWorkspaceRoot() {
    setWorkspaceSaving(true)
    try {
      await settingsApi.update({ workspace_root: workspaceRoot.trim() || null })
      setWorkspaceSaved(true)
      setTimeout(() => setWorkspaceSaved(false), 2500)
    } finally {
      setWorkspaceSaving(false)
    }
  }

  async function saveApiKey(providerId: string) {
    setSaving(true)
    try {
      await providersApi.updateApiKey(providerId, apiKeys[providerId] ?? '')
      setSavedKey(providerId)
      setTimeout(() => setSavedKey(null), 2500)
    } finally { setSaving(false) }
  }

  const cloudProviders = providers.filter((p) => !['ollama', 'lm_studio', 'custom'].includes(p.provider_type))
  const localProviders = providers.filter((p) => ['ollama', 'lm_studio'].includes(p.provider_type))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">

      {/* ── Page header ───────────────────── */}
      <div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'hsl(210 40% 96%)', margin: '0 0 4px 0' }}>
          Configurações de IA
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'hsl(215 20% 55%)', margin: 0 }}>
          Gerencie providers, chaves de API e limites de custo
        </p>
      </div>

      {/* ── Workspace root ───────────────── */}
      <div style={card}>
        <p style={sectionTitle}>Workspace</p>
        <p style={sectionDesc}>
          Diretório raiz onde ficam os projetos. O harness lista as subpastas na criação de tarefas
          e injeta a estrutura do projeto selecionado no contexto dos agentes.
        </p>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            value={workspaceRoot}
            onChange={(e) => setWorkspaceRoot(e.target.value)}
            placeholder="Ex: /Users/você/workspace"
            style={{ ...inputBase, flex: 1, fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem' }}
          />
          <button
            onClick={saveWorkspaceRoot}
            disabled={workspaceSaving}
            className="btn btn-ghost btn-sm"
            style={{ flexShrink: 0 }}
          >
            {workspaceSaved ? '✓ Salvo' : 'Salvar'}
          </button>
        </div>
      </div>

      {/* ── Cloud API keys ────────────────── */}
      <div style={card}>
        <p style={sectionTitle}>Chaves de API — Cloud</p>
        <p style={sectionDesc}>Armazenadas no banco de dados local. Persistem entre reinicializações.</p>

        {/* Table-like rows */}
        <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid hsl(222 30% 18%)' }}>
          {cloudProviders.map((p, i) => (
            <div key={p.id}>
              {i > 0 && <div style={divider} />}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '14px 16px' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'hsl(210 40% 85%)', width: '100px', flexShrink: 0 }}>
                  {p.name}
                </span>
                <input
                  type="password"
                  value={apiKeys[p.id] ?? ''}
                  onChange={(e) => setApiKeys((k) => ({ ...k, [p.id]: e.target.value }))}
                  placeholder={`Chave API ${p.name}…`}
                  style={{ ...inputBase, flex: 1 }}
                />
                <button
                  onClick={() => saveApiKey(p.id)}
                  disabled={saving}
                  className="btn btn-ghost btn-sm"
                  style={{ flexShrink: 0 }}
                >
                  {savedKey === p.id ? '✓ Salvo' : 'Salvar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Local providers ───────────────── */}
      {localProviders.length > 0 && (
        <div style={card}>
          <p style={sectionTitle}>Providers Locais</p>
          <p style={sectionDesc}>Rodando na sua máquina — não requerem chave de API</p>

          <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid hsl(222 30% 18%)' }}>
            {localProviders.map((p, i) => (
              <div key={p.id}>
                {i > 0 && <div style={divider} />}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px' }}>
                  <div>
                    <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'hsl(210 40% 92%)', margin: '0 0 2px 0' }}>{p.name}</p>
                    <p style={{ fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace', color: 'hsl(215 20% 48%)', margin: 0 }}>{p.base_url}</p>
                  </div>
                  <span style={{
                    fontSize: '0.75rem', fontWeight: 500, padding: '4px 12px', borderRadius: '100px',
                    ...(p.status === 'online'
                      ? { background: 'hsl(142 71% 45% / 0.12)', color: 'hsl(142 71% 55%)', border: '1px solid hsl(142 71% 45% / 0.3)' }
                      : { background: 'hsl(222 30% 14%)', color: 'hsl(215 20% 48%)', border: '1px solid hsl(222 30% 22%)' }
                    ),
                  }}>
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


    </div>
  )
}
