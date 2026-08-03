import { useState } from 'react'
import { NavBar, type Page } from './components/NavBar'
import { DevHarnessMonitor } from './pages/DevHarnessMonitor'
import { AIModelsPage } from './pages/AIModelsPage'
import { AgentConfigurationPage } from './pages/AgentConfigurationPage'
import { CostsPage } from './pages/CostsPage'
import { AISettingsPage } from './pages/AISettingsPage'

export default function App() {
  const [page, setPage] = useState<Page>('monitor')

  return (
    <div className="min-h-screen w-full bg-[var(--color-bg)] grid-bg">
      <NavBar current={page} onChange={setPage} />
      <main style={{ width: '100%' }}>
        <div className="page-center">
          {page === 'monitor' && <DevHarnessMonitor />}
          {page === 'models' && <AIModelsPage />}
          {page === 'agents' && <AgentConfigurationPage />}
          {page === 'costs' && <CostsPage />}
          {page === 'settings' && <AISettingsPage />}
        </div>
      </main>
    </div>
  )
}
