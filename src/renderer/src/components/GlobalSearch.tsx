import { useState, useEffect } from 'react'
import { Search, X, StickyNote, Play } from 'lucide-react'
import Fuse from 'fuse.js'
import type { Lecture, Note } from '../types'

interface GlobalSearchProps {
  onClose: () => void
  onOpenCourse: (courseId: number) => void
}

interface SearchResult {
  type: 'lecture' | 'note'
  title: string
  subtitle: string
  courseId: number
  lectureId?: number
  timestamp?: number
  score?: number
}

export function GlobalSearch({ onClose, onOpenCourse }: GlobalSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [allLectures, setAllLectures] = useState<(Lecture & { course_title?: string })[]>([])
  const [allNotes, setAllNotes] = useState<Note[]>([])

  useEffect(() => {
    // Load all searchable data
    Promise.all([
      window.api.courses.getAll(),
      window.api.notes.getAll(),
    ]).then(async ([courses, notes]) => {
      const lecturesArr: (Lecture & { course_title?: string })[] = []
      for (const c of courses) {
        const lecs = await window.api.lectures.getByCourse(c.id)
        for (const l of lecs as Lecture[]) {
          lecturesArr.push({ ...(l as Lecture), course_title: c.title })
        }
      }
      setAllLectures(lecturesArr)
      setAllNotes(notes as Note[])
    })
  }, [])

  useEffect(() => {
    if (!query.trim()) { setResults([]); return }

    const lectureResults: SearchResult[] = new Fuse(allLectures, {
      keys: ['title', 'course_title', 'section_title'],
      threshold: 0.35,
      includeScore: true,
    }).search(query).slice(0, 6).map((r) => ({
      type: 'lecture',
      title: r.item.title,
      subtitle: `${r.item.course_title ?? ''} · ${r.item.section_title ?? ''}`,
      courseId: r.item.course_id,
      lectureId: r.item.id,
    }))

    const noteResults: SearchResult[] = new Fuse(allNotes, {
      keys: ['content'],
      threshold: 0.4,
      includeScore: true,
    }).search(query).slice(0, 4).map((r) => ({
      type: 'note',
      title: r.item.content.slice(0, 60) + (r.item.content.length > 60 ? '…' : ''),
      subtitle: `Note in: ${r.item.course_title ?? ''} · ${r.item.lecture_title ?? ''}`,
      courseId: r.item.course_id,
      lectureId: r.item.lecture_id,
      timestamp: r.item.timestamp_seconds,
    }))

    setResults([...lectureResults, ...noteResults])
  }, [query, allLectures, allNotes])

  const handleSelect = (result: SearchResult) => {
    onOpenCourse(result.courseId)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-hover)',
          borderRadius: 'var(--radius-lg)', width: '90%', maxWidth: 580,
          boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
          marginTop: '-15vh', animation: 'popIn 0.2s ease'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Search lectures, notes, courses..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              fontSize: 15, color: 'var(--text-primary)', padding: 0
            }}
          />
          {query && (
            <button className="btn-icon" onClick={() => setQuery('')}>
              <X size={15} />
            </button>
          )}
          <kbd style={{
            background: 'var(--bg-input)', border: '1px solid var(--border)',
            borderRadius: 4, padding: '2px 6px', fontSize: 11, color: 'var(--text-muted)'
          }}>Esc</kbd>
        </div>

        {/* Results */}
        <div style={{ maxHeight: 400, overflowY: 'auto' }}>
          {results.length === 0 && query && (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No results for "{query}"
            </div>
          )}
          {results.length === 0 && !query && (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Start typing to search lectures, notes, and courses...
            </div>
          )}
          {results.map((r, i) => (
            <div
              key={i}
              onClick={() => handleSelect(r)}
              style={{
                padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12,
                cursor: 'pointer', transition: 'var(--transition)',
                borderBottom: '1px solid var(--border)'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '')}
            >
              <div style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                background: r.type === 'lecture' ? 'var(--accent-muted)' : 'rgba(245,158,11,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                {r.type === 'lecture'
                  ? <Play size={14} color="var(--accent)" />
                  : <StickyNote size={14} color="var(--amber)" />
                }
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {r.title}
                </p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {r.subtitle}
                </p>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>
                {r.type === 'lecture' ? 'Lecture' : 'Note'}
              </div>
            </div>
          ))}
        </div>

        {results.length > 0 && (
          <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text-muted)' }}>
            {results.length} results · Press Enter to open first result
          </div>
        )}
      </div>
    </div>
  )
}
