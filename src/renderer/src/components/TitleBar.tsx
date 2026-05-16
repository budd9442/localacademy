import { Minus, Square, X, BookOpen, Search, Home, BarChart2, FileText, Settings } from 'lucide-react'
import { useState } from 'react'

interface TitleBarProps {
  currentPage: string
  onNavigate: (page: string) => void
  onSearch: () => void
}

const navItems = [
  { id: 'home', icon: Home, label: 'Home' },
  { id: 'library', icon: BookOpen, label: 'My Courses' },
  { id: 'notes', icon: FileText, label: 'Notes' },
  { id: 'stats', icon: BarChart2, label: 'Progress' },
  { id: 'settings', icon: Settings, label: 'Settings' },
]

export function TitleBar({ currentPage, onNavigate, onSearch }: TitleBarProps) {
  const [isMaximized, setIsMaximized] = useState(false)

  const handleMaximize = () => {
    window.api.window.maximize()
    setIsMaximized(!isMaximized)
  }

  return (
    <div className="titlebar">
      {/* Logo */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', minWidth: 180 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 8,
          background: 'linear-gradient(135deg, #a435f0, #6b21a8)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 0 12px rgba(164,53,240,0.4)'
        }}>
          <BookOpen size={16} color="white" strokeWidth={2.5} />
        </div>
        <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
          Local<span style={{ color: 'var(--accent)' }}>Academy</span>
        </span>
      </div>

      {/* Nav */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, justifyContent: 'center' }}>
        {navItems.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            className="btn-ghost"
            style={{
              color: currentPage === id ? 'var(--accent)' : 'var(--text-secondary)',
              fontWeight: currentPage === id ? 600 : 400,
              fontSize: 13,
              padding: '5px 12px',
              borderRadius: 6,
              background: currentPage === id ? 'var(--accent-muted)' : 'transparent',
            }}
            onClick={() => onNavigate(id)}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Right: Search + Window Controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
        <button
          className="btn-icon"
          onClick={onSearch}
          data-tooltip="Search (Ctrl+K)"
          style={{ gap: 6, padding: '5px 10px', width: 'auto' }}
        >
          <Search size={14} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Ctrl+K</span>
        </button>

        {/* Window controls */}
        <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
          <button
            className="btn-icon"
            onClick={() => window.api.window.minimize()}
            style={{ borderRadius: '50%', width: 24, height: 24, minWidth: 24 }}
          >
            <Minus size={12} />
          </button>
          <button
            className="btn-icon"
            onClick={handleMaximize}
            style={{ borderRadius: '50%', width: 24, height: 24, minWidth: 24 }}
          >
            <Square size={11} />
          </button>
          <button
            className="btn-icon"
            onClick={() => window.api.window.close()}
            style={{ borderRadius: '50%', width: 24, height: 24, minWidth: 24, color: 'var(--red)' }}
          >
            <X size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}
