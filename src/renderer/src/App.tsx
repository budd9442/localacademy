import { useState, useEffect, useCallback } from 'react'
import './assets/index.css'
import { TitleBar } from './components/TitleBar'
import { HomePage } from './pages/HomePage'
import { CoursePage } from './pages/CoursePage'
import { SettingsPage } from './pages/SettingsPage'
import { GlobalSearch } from './components/GlobalSearch'
import { LibraryPage } from './pages/LibraryPage'
import { NotesAllPage } from './pages/NotesAllPage'

type Page = 'home' | 'library' | 'notes' | 'stats' | 'settings'

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const [activeCourseId, setActiveCourseId] = useState<number | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)

  // Ctrl+K for search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault()
        setSearchOpen((s) => !s)
      }
      if (e.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleOpenCourse = useCallback((courseId: number) => {
    setActiveCourseId(courseId)
  }, [])

  const handleBackFromCourse = useCallback(() => {
    setActiveCourseId(null)
  }, [])

  // If we're in a course, show course page (no titlebar nav needed)
  if (activeCourseId !== null) {
    return (
      <div className="app-layout">
        <TitleBar
          currentPage={page}
          onNavigate={(p) => { setActiveCourseId(null); setPage(p as Page) }}
          onSearch={() => setSearchOpen(true)}
        />
        <div className="app-body">
          <CoursePage
            courseId={activeCourseId}
            onBack={handleBackFromCourse}
          />
        </div>
        {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} onOpenCourse={handleOpenCourse} />}
      </div>
    )
  }

  return (
    <div className="app-layout">
      <TitleBar
        currentPage={page}
        onNavigate={(p) => setPage(p as Page)}
        onSearch={() => setSearchOpen(true)}
      />
      <div className="app-body">
        <main className="main-content">
          {page === 'home'     && <HomePage onOpenCourse={handleOpenCourse} onNavigate={(p) => setPage(p as Page)} />}
          {page === 'library'  && <LibraryPage onOpenCourse={handleOpenCourse} />}
          {page === 'notes'    && <NotesAllPage onOpenCourse={handleOpenCourse} />}
          {page === 'settings' && <SettingsPage />}
          {page === 'stats'    && <StatsPlaceholder />}
        </main>
      </div>
      {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} onOpenCourse={handleOpenCourse} />}
    </div>
  )
}

function StatsPlaceholder() {
  return (
    <div className="main-content" style={{ padding: '28px 32px' }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Learning Statistics</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Your progress at a glance</p>
      <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
        📊 Detailed stats charts coming soon. Check your activity heatmap on the Home page!
      </div>
    </div>
  )
}
