export type Page = 'monitor' | 'models' | 'agents' | 'costs' | 'settings'

interface Props {
  current: Page
  onChange: (p: Page) => void
}

const NAV: { id: Page; label: string; icon: React.ReactNode }[] = [
  {
    id: 'monitor', label: 'Monitor',
    icon: <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <rect x="3" y="3" width="18" height="13" rx="2" /><path strokeLinecap="round" d="M8 21h8M12 17v4" />
    </svg>,
  },
  {
    id: 'agents', label: 'Agentes',
    icon: <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="8" r="4" /><path strokeLinecap="round" d="M6 20v-2a6 6 0 0 1 12 0v2" />
    </svg>,
  },
  {
    id: 'models', label: 'Modelos',
    icon: <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <path strokeLinecap="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>,
  },
  {
    id: 'costs', label: 'Custos',
    icon: <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="8" /><path strokeLinecap="round" d="M12 8v4l3 3" />
    </svg>,
  },
  {
    id: 'settings', label: 'Config',
    icon: <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <path strokeLinecap="round" d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      <path strokeLinecap="round" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>,
  },
]

export function NavBar({ current, onChange }: Props) {
  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      zIndex: 50,
      width: '100%',
      borderBottom: '1px solid hsl(222 30% 16%)',
      background: 'hsl(222 47% 5% / 0.95)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
    }}>
      {/* Centered row */}
      <div style={{
        width: '100%',
        maxWidth: '80rem',
        marginLeft: 'auto',
        marginRight: 'auto',
        paddingLeft: '1.5rem',
        paddingRight: '1.5rem',
        height: '58px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
      }}>
        {/* Logo + platform name */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flexShrink: 0 }}>
          <img
            src="/logo-01-claro-1.png"
            alt="Stackr Dev Harness"
            style={{ height: '22px', width: 'auto', display: 'block' }}
          />
          <span style={{
            fontSize: '0.5625rem',
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'hsl(var(--muted-foreground))',
            lineHeight: 1,
          }}>
            Dev Harness
          </span>
        </div>

        {/* Nav items */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          {NAV.map((item) => {
            const active = current === item.id
            return (
              <button
                key={item.id}
                onClick={() => onChange(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  fontSize: '0.8125rem',
                  fontWeight: active ? 500 : 400,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  whiteSpace: 'nowrap',
                  lineHeight: 1,
                  ...(active ? {
                    background: 'hsl(221 83% 53% / 0.14)',
                    color: 'hsl(221 83% 72%)',
                    border: '1px solid hsl(221 83% 53% / 0.28)',
                  } : {
                    background: 'transparent',
                    color: 'hsl(215 20% 52%)',
                    border: '1px solid transparent',
                  }),
                }}
              >
                {item.icon}
                {item.label}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
