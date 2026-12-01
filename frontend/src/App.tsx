import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ActivityIcon, BotIcon, CoinsIcon, LayersIcon, SearchIcon, SettingsIcon } from 'lucide-react'
import { StackrSymbol } from './components/brand'
import { cn } from './lib/ui'
import { DevHarnessMonitor, type TaskDraft } from './pages/DevHarnessMonitor'
import { AIModelsPage } from './pages/AIModelsPage'
import { AgentConfigurationPage } from './pages/AgentConfigurationPage'
import { CostsPage } from './pages/CostsPage'
import { AISettingsPage } from './pages/AISettingsPage'

export type Page = 'monitor' | 'agents' | 'models' | 'costs' | 'settings'

const MENU: { id: Page; label: string; icon: typeof ActivityIcon }[] = [
  { id: 'monitor', label: 'Monitor', icon: ActivityIcon },
  { id: 'agents', label: 'Agentes', icon: BotIcon },
  { id: 'models', label: 'Modelos', icon: LayersIcon },
  { id: 'costs', label: 'Custos', icon: CoinsIcon },
  { id: 'settings', label: 'Configurações', icon: SettingsIcon },
]

/**
 * Busca com IA no topo do menu. No Harness, perguntar à IA é pedir uma tarefa aos agentes:
 * o texto vai para o campo "Nova tarefa" do Monitor, que só cria a tarefa quando você confirma.
 * ⌘K (Ctrl+K no Windows e Linux) foca o campo.
 */
function AskBox({ onAsk }: { onAsk: (text: string) => void }) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  function submit(e: FormEvent) {
    e.preventDefault()
    const ask = text.trim()
    if (!ask) return
    setText('')
    onAsk(ask)
  }
  return (
    <form onSubmit={submit} role="search" className="glass-button mb-3.5 flex h-9 items-center gap-2 rounded-md px-3 focus-within:ring-3 focus-within:ring-ring/30">
      <SearchIcon className="size-4 shrink-0 text-text-muted" aria-hidden />
      <input
        ref={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Pergunte ou busque"
        aria-label="Pedir uma tarefa aos agentes"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-text-strong outline-none placeholder:text-text-muted"
      />
      <kbd className="rounded-sm border border-border-subtle px-1.5 text-[11px] text-text-muted">⌘K</kbd>
    </form>
  )
}

export default function App() {
  const [page, setPage] = useState<Page>('monitor')
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const sheet = useRef<HTMLElement>(null)

  function go(next: Page) {
    setPage(next)
    sheet.current?.scrollTo({ top: 0 })
  }

  function ask(text: string) {
    setDraft({ text, at: Date.now() })
    go('monitor')
  }

  return (
    // Mesa com brilho azul; menu de vidro flutuando sobre ela; conteúdo numa folha que rola por dentro.
    <div className="desk flex h-dvh gap-3 p-3">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:text-sm">
        Pular para o conteúdo
      </a>
      <aside className="glass flex w-62 shrink-0 flex-col rounded-2xl px-3 py-2.5" aria-label="Navegação principal">
        <div className="mb-2.5 flex h-11 items-center gap-2.5 px-1.5">
          <StackrSymbol height={24} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-[15px] leading-[18px] font-semibold tracking-[-0.01em] text-text-strong">Dev Harness</p>
            <p className="truncate text-xs text-text-muted">Stackr</p>
          </div>
        </div>
        <AskBox onAsk={ask} />
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {MENU.map((m) => {
            const active = page === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => go(m.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-[13.5px] transition-colors',
                  active
                    ? 'bg-white/85 font-semibold text-text-strong shadow-[inset_0_1px_0_#FFFFFF,0_2px_8px_rgb(16_24_40/0.08)] [&_svg]:text-brand-600'
                    : 'font-medium text-text-default hover:bg-white/50 hover:text-text-strong',
                )}
              >
                <m.icon className="size-4 shrink-0 stroke-[1.7]" aria-hidden />
                <span className="flex-1 truncate">{m.label}</span>
              </button>
            )
          })}
        </nav>
      </aside>
      <main ref={sheet} id="content" tabIndex={-1} className="sheet min-w-0 flex-1 overflow-y-auto overscroll-none rounded-2xl px-8 pb-10 outline-none">
        {page === 'monitor' && <DevHarnessMonitor draft={draft} onNavigate={go} />}
        {page === 'agents' && <AgentConfigurationPage onNavigate={go} />}
        {page === 'models' && <AIModelsPage />}
        {page === 'costs' && <CostsPage />}
        {page === 'settings' && <AISettingsPage />}
      </main>
    </div>
  )
}
