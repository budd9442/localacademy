import { useState, useEffect, useCallback } from 'react'
import { Plus, Loader2, BookOpen, Grid, List, Trash2, Edit3, Check, X } from 'lucide-react'
import type { Course } from '../types'
import { useCourseStore } from '../stores/courseStore'
import { ProgressRing } from '../components/ProgressRing'

interface LibraryPageProps {
  onOpenCourse: (courseId: number) => void
}

type FilterType = 'all' | 'in-progress' | 'completed' | 'not-started'
type ViewMode = 'grid' | 'list'

export function LibraryPage({ onOpenCourse }: LibraryPageProps) {
  const { courses, loading, loadCourses, scanFolder, scanStatus, setScanStatus, deleteCourse, updateCourse } = useCourseStore()
  const [filter, setFilter] = useState<FilterType>('all')
  const [view, setView] = useState<ViewMode>('grid')
  const [search, setSearch] = useState('')
  const [scanning, setScanning] = useState(false)

  useEffect(() => {
    loadCourses()
    const cleanup = window.api.on.scanProgress((data) => {
      setScanStatus(data)
      if (data.status === 'done') { setTimeout(() => setScanStatus(null), 3000); loadCourses() }
    })
    return cleanup
  }, [])

  const handleAdd = useCallback(async () => {
    const folder = await window.api.dialog.openFolder()
    if (!folder) return
    setScanning(true)
    await scanFolder(folder)
    setScanning(false)
  }, [])

  const handleRename = useCallback(async (id: number, title: string) => {
    await updateCourse(id, { title })
  }, [updateCourse])

  const handleDelete = useCallback(async (e: React.MouseEvent, id: number, title: string) => {
    e.stopPropagation()
    if (window.confirm(`Are you sure you want to remove "${title}"?`)) {
      await deleteCourse(id)
    }
  }, [deleteCourse])

  const filtered = courses.filter((c) => {
    const total = c.total_lectures_count ?? c.total_lectures
    const completed = c.completed_lectures ?? 0
    const matchesSearch = !search || c.title.toLowerCase().includes(search.toLowerCase())
    if (!matchesSearch) return false
    if (filter === 'in-progress') return completed > 0 && completed < total
    if (filter === 'completed') return completed >= total && total > 0
    if (filter === 'not-started') return completed === 0
    return true
  })

  return (
    <div className="main-content" style={{ padding: '28px 32px', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>My Library</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{courses.length} courses</p>
        </div>
        <button className="btn btn-primary" onClick={handleAdd} disabled={scanning}>
          {scanning ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
          Add Course
        </button>
      </div>

      {scanStatus && (
        <div style={{
          marginBottom: 20, padding: '10px 16px',
          background: 'var(--accent-muted)', border: '1px solid var(--border-accent)',
          borderRadius: 'var(--radius)', display: 'flex', alignItems: 'center', gap: 10
        }}>
          <Loader2 size={14} color="var(--accent)" className="animate-spin" />
          <span style={{ fontSize: 13, color: 'var(--accent)' }}>{scanStatus.message}</span>
        </div>
      )}

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 240 }}
        />

        <div style={{ display: 'flex', gap: 2, background: 'var(--bg-card)', borderRadius: 'var(--radius)', padding: 3 }}>
          {(['all', 'in-progress', 'completed', 'not-started'] as FilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '5px 12px', borderRadius: 5, border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 500, transition: 'var(--transition)',
                background: filter === f ? 'var(--accent)' : 'transparent',
                color: filter === f ? 'white' : 'var(--text-muted)',
              }}
            >
              {f === 'all' ? 'All' : f === 'in-progress' ? 'In Progress' : f === 'completed' ? 'Completed' : 'Not Started'}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          <button className={`btn-icon ${view === 'grid' ? 'active' : ''}`} onClick={() => setView('grid')}>
            <Grid size={16} style={{ color: view === 'grid' ? 'var(--accent)' : 'var(--text-muted)' }} />
          </button>
          <button className={`btn-icon ${view === 'list' ? 'active' : ''}`} onClick={() => setView('list')}>
            <List size={16} style={{ color: view === 'list' ? 'var(--accent)' : 'var(--text-muted)' }} />
          </button>
        </div>
      </div>

      {/* Course grid */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-md)' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><BookOpen size={28} /></div>
          <h3>{search ? 'No matching courses' : 'No courses here'}</h3>
          {!search && <button className="btn btn-primary" onClick={handleAdd}><Plus size={14} /> Add Course</button>}
        </div>
      ) : view === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
          {filtered.map((c) => <LibraryCard key={c.id} course={c} onClick={() => onOpenCourse(c.id)} onDelete={(e) => handleDelete(e, c.id, c.title)} onRename={handleRename} />)}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map((c) => <LibraryListItem key={c.id} course={c} onClick={() => onOpenCourse(c.id)} onDelete={(e) => handleDelete(e, c.id, c.title)} />)}
        </div>
      )}
    </div>
  )
}

function LibraryCard({ 
  course, onClick, onDelete, onRename 
}: { 
  course: Course; onClick: () => void; onDelete: (e: React.MouseEvent) => void; 
  onRename: (id: number, title: string) => Promise<void>
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(course.title)
  const total = course.total_lectures_count ?? course.total_lectures
  const completed = course.completed_lectures ?? 0
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0

  const handleRename = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (title.trim() && title !== course.title) {
      await onRename(course.id, title)
    }
    setIsEditing(false)
  }

  return (
    <div className="course-card" onClick={onClick} style={{ position: 'relative' }}>
      <div className="course-card-thumb">
        <div style={{
          width: '100%', height: '100%',
          background: `linear-gradient(135deg, hsl(${(course.id * 57) % 360}, 55%, 16%), hsl(${(course.id * 57 + 160) % 360}, 45%, 10%))`,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <BookOpen size={28} color={`hsl(${(course.id * 57) % 360}, 70%, 65%)`} />
        </div>
        
        <div className="card-actions" style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 4 }}>
          <button className="btn-icon" onClick={(e) => { e.stopPropagation(); setIsEditing(!isEditing) }} style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 10 }}>
            <Edit3 size={12} color="white" />
          </button>
          <button className="btn-icon" onClick={onDelete} style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 10 }}>
            <Trash2 size={12} color="var(--red)" />
          </button>
        </div>

        <div style={{ position: 'absolute', bottom: 8, left: 8 }}>
          <ProgressRing pct={pct} size={32} strokeWidth={3} />
        </div>
      </div>
      <div className="course-card-body">
        {isEditing ? (
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }} onClick={e => e.stopPropagation()}>
            <input value={title} onChange={e => setTitle(e.target.value)} className="edit-input" autoFocus style={{ flex: 1, fontSize: 13 }} />
            <button className="btn-icon" onClick={handleRename}><Check size={14} color="var(--green)" /></button>
            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); setIsEditing(false); setTitle(course.title) }}><X size={14} color="var(--text-muted)" /></button>
          </div>
        ) : (
          <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 4, lineHeight: 1.4 }}>{course.title}</h4>
        )}
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{completed}/{total} lectures · {pct}%</span>
      </div>
    </div>
  )
}

function LibraryListItem({ 
  course, onClick, onDelete 
}: { 
  course: Course; onClick: () => void; onDelete: (e: React.MouseEvent) => void 
}) {
  const total = course.total_lectures_count ?? course.total_lectures
  const completed = course.completed_lectures ?? 0
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0

  return (
    <div className="card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', position: 'relative' }} onClick={onClick}>
      <div style={{
        width: 42, height: 42, borderRadius: 10, flexShrink: 0,
        background: `linear-gradient(135deg, hsl(${(course.id * 57) % 360}, 55%, 16%), hsl(${(course.id * 57 + 160) % 360}, 45%, 10%))`,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}>
        <BookOpen size={18} color={`hsl(${(course.id * 57) % 360}, 70%, 65%)`} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{course.title}</p>
        <div className="progress-track" style={{ marginBottom: 4 }}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{completed}/{total} · {course.category}</span>
      </div>
      <ProgressRing pct={pct} size={40} strokeWidth={3} />
      
      <div className="card-actions" style={{ position: 'absolute', right: 60, top: '50%', transform: 'translateY(-50%)' }}>
        <button className="btn-icon" onClick={onDelete}>
          <Trash2 size={14} color="var(--red)" />
        </button>
      </div>
    </div>
  )
}
