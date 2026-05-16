import { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, Clock, Edit3, Check, X } from 'lucide-react'
import type { Lecture, Note } from '../types'
import { usePlayerStore } from '../stores/playerStore'

interface NotesPanelProps {
  lecture: Lecture
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

export function NotesPanel({ lecture }: NotesPanelProps) {
  const [notes, setNotes] = useState<Note[]>([])
  const [newContent, setNewContent] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editContent, setEditContent] = useState('')
  const { currentTime } = usePlayerStore()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const loadNotes = async () => {
    const loaded = await window.api.notes.getByLecture(lecture.id)
    setNotes(loaded as Note[])
  }

  useEffect(() => {
    loadNotes()
  }, [lecture.id])

  const handleAdd = async () => {
    if (!newContent.trim()) return
    await window.api.notes.insert({
      lecture_id: lecture.id,
      course_id: lecture.course_id,
      timestamp_seconds: currentTime,
      content: newContent.trim(),
    })
    setNewContent('')
    await loadNotes()
  }

  const handleEdit = async (id: number) => {
    if (!editContent.trim()) return
    await window.api.notes.update(id, editContent.trim())
    setEditingId(null)
    await loadNotes()
  }

  const handleDelete = async (id: number) => {
    await window.api.notes.delete(id)
    await loadNotes()
  }

  const jumpTo = (ts: number) => {
    const video = document.querySelector('video') as HTMLVideoElement
    if (video) video.currentTime = ts
  }

  return (
    <div style={{ padding: '20px 24px', animation: 'fadeIn 0.2s ease' }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Lecture Notes</h3>

      {/* New note */}
      <div style={{ marginBottom: 20 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 8, color: 'var(--text-muted)', fontSize: 12
        }}>
          <Clock size={12} />
          <span>At {formatTime(currentTime)}</span>
        </div>
        <textarea
          ref={textareaRef}
          className="note-editor"
          placeholder="Write a note... (timestamp auto-captured)"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.ctrlKey) handleAdd()
          }}
          rows={3}
          style={{ width: '100%', marginBottom: 8 }}
        />
        <button
          className="btn btn-primary"
          onClick={handleAdd}
          disabled={!newContent.trim()}
          style={{ fontSize: 13 }}
        >
          <Plus size={14} /> Add Note (Ctrl+Enter)
        </button>
      </div>

      {/* Notes list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {notes.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
            No notes yet. Start taking notes while watching!
          </p>
        ) : (
          notes.map((note) => (
            <div key={note.id} className="card" style={{ padding: '12px 14px' }}>
              {editingId === note.id ? (
                <div>
                  <textarea
                    className="note-editor"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={3}
                    style={{ width: '100%', marginBottom: 8 }}
                    autoFocus
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary" style={{ fontSize: 12 }} onClick={() => handleEdit(note.id)}>
                      <Check size={13} /> Save
                    </button>
                    <button className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => setEditingId(null)}>
                      <X size={13} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <button
                      onClick={() => jumpTo(note.timestamp_seconds)}
                      style={{
                        background: 'var(--accent-muted)', color: 'var(--accent)',
                        border: 'none', borderRadius: 4, padding: '2px 7px',
                        fontSize: 11, fontWeight: 600, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0
                      }}
                    >
                      <Clock size={10} /> {formatTime(note.timestamp_seconds)}
                    </button>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn-icon" style={{ padding: 4 }} onClick={() => { setEditingId(note.id); setEditContent(note.content) }}>
                        <Edit3 size={13} />
                      </button>
                      <button className="btn-icon" style={{ padding: 4, color: 'var(--red)' }} onClick={() => handleDelete(note.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p style={{ marginTop: 8, fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                    {note.content}
                  </p>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
