import { useState, useEffect } from 'react'
import { StickyNote, Clock, BookOpen, Trash2, ExternalLink } from 'lucide-react'
import type { Note } from '../types'

interface NotesAllPageProps {
  onOpenCourse: (courseId: number) => void
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function NotesAllPage({ onOpenCourse }: NotesAllPageProps) {
  const [notes, setNotes] = useState<Note[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const loadNotes = async () => {
    setLoading(true)
    const all = await window.api.notes.getAll()
    setNotes(all as Note[])
    setLoading(false)
  }

  useEffect(() => { loadNotes() }, [])

  const handleDelete = async (id: number) => {
    await window.api.notes.delete(id)
    await loadNotes()
  }

  const filtered = notes.filter((n) =>
    !search || n.content.toLowerCase().includes(search.toLowerCase()) ||
    n.course_title?.toLowerCase().includes(search.toLowerCase()) ||
    n.lecture_title?.toLowerCase().includes(search.toLowerCase())
  )

  // Group by course
  const byCourse = new Map<string, Note[]>()
  for (const note of filtered) {
    const key = note.course_title ?? 'Unknown Course'
    if (!byCourse.has(key)) byCourse.set(key, [])
    byCourse.get(key)!.push(note)
  }

  return (
    <div className="main-content" style={{ padding: '28px 32px', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <StickyNote size={22} color="var(--accent)" />
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>All Notes</h1>
      </div>
      <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 24 }}>
        {notes.length} notes across all courses
      </p>

      <input
        type="text"
        placeholder="Search notes..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: 320, marginBottom: 24 }}
      />

      {loading ? (
        <div className="animate-pulse" style={{ color: 'var(--text-muted)' }}>Loading notes...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><StickyNote size={28} /></div>
          <h3>No notes yet</h3>
          <p>Take notes while watching lectures. They'll appear here!</p>
        </div>
      ) : (
        Array.from(byCourse.entries()).map(([courseName, courseNotes]) => (
          <section key={courseName} style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <BookOpen size={15} color="var(--accent)" />
              <h3 style={{ fontSize: 14, fontWeight: 700 }}>{courseName}</h3>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{courseNotes.length} notes</span>
              <button
                className="btn-ghost"
                style={{ fontSize: 11, marginLeft: 'auto', gap: 4 }}
                onClick={() => onOpenCourse(courseNotes[0].course_id)}
              >
                <ExternalLink size={11} /> Open course
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {courseNotes.map((note) => (
                <div key={note.id} className="card" style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                          {note.lecture_title}
                        </span>
                        <span style={{
                          fontSize: 10, background: 'var(--accent-muted)', color: 'var(--accent)',
                          padding: '1px 6px', borderRadius: 4, fontWeight: 600
                        }}>
                          <Clock size={9} style={{ display: 'inline', marginRight: 2 }} />
                          {formatTime(note.timestamp_seconds)}
                        </span>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                        {note.content}
                      </p>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6, display: 'block' }}>
                        {formatDate(note.created_at)}
                      </span>
                    </div>
                    <button
                      className="btn-icon"
                      style={{ color: 'var(--red)', padding: 4, flexShrink: 0 }}
                      onClick={() => handleDelete(note.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
