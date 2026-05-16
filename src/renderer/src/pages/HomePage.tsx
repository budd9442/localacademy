import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  FolderOpen, Clock, Flame, BookOpen,
  Play, ChevronRight, BarChart2, Plus, Loader2, Trash2, Edit3, Check, X
} from 'lucide-react'
import type { Course, OverallStats, DailyActivity } from '../types'
import { useCourseStore } from '../stores/courseStore'
import { ProgressRing } from '../components/ProgressRing'

interface HomePageProps {
  onOpenCourse: (courseId: number) => void
  onNavigate: (page: string) => void
}

function formatHours(seconds: number): string {
  const h = seconds / 3600
  if (h < 1) return `${Math.floor(seconds / 60)}m`
  return `${h.toFixed(1)}h`
}

function formatLastAccess(ts?: number): string {
  if (!ts) return 'Not started'
  const diff = Date.now() / 1000 - ts
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return new Date(ts * 1000).toLocaleDateString()
}

interface CourseCardProps {
  course: Course
  onClick: () => void
  onDelete: (e: React.MouseEvent) => void
  onRename: (id: number, newTitle: string) => Promise<void>
}

function CourseCard({ course, onClick, onDelete, onRename }: CourseCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(course.title)
  const total = course.total_lectures_count ?? course.total_lectures
  const { completed, pct } = useMemo(() => {
    const completed = course.completed_lectures ?? 0
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0
    return { completed, pct }
  }, [course, total])

  const handleRename = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (title.trim() && title !== course.title) {
      await onRename(course.id, title)
    }
    setIsEditing(false)
  }

  const toggleEdit = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsEditing(!isEditing)
  }

  return (
    <div className="course-card" onClick={onClick} style={{ position: 'relative' }}>
      <div className="course-card-thumb">
        <div style={{
          width: '100%', height: '100%',
          background: `linear-gradient(135deg, hsl(${(course.id * 47) % 360}, 60%, 18%), hsl(${(course.id * 47 + 180) % 360}, 50%, 12%))`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 8
        }}>
          <BookOpen size={32} color={`hsl(${(course.id * 47) % 360}, 70%, 70%)`} />
          {pct === 100 && (
            <span className="badge badge-green">Completed</span>
          )}
        </div>
        
        {/* Actions (Hover) */}
        <div className="card-actions" style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 4 }}>
          <button 
            className="btn-icon"
            onClick={toggleEdit}
            style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 10 }}
          >
            <Edit3 size={12} color="white" />
          </button>
          <button 
            className="btn-icon"
            onClick={onDelete}
            style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 10 }}
          >
            <Trash2 size={12} color="var(--red)" />
          </button>
        </div>

        {/* Progress overlay */}
        {pct > 0 && pct < 100 && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            height: 3, background: 'rgba(0,0,0,0.5)'
          }}>
            <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent)' }} />
          </div>
        )}
      </div>

      <div className="course-card-body">
        {isEditing ? (
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }} onClick={e => e.stopPropagation()}>
            <input 
              value={title} 
              onChange={e => setTitle(e.target.value)} 
              className="edit-input" 
              autoFocus 
              style={{ flex: 1, fontSize: 13 }}
            />
            <button className="btn-icon" onClick={handleRename}><Check size={14} color="var(--green)" /></button>
            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); setIsEditing(false); setTitle(course.title) }}><X size={14} color="var(--text-muted)" /></button>
          </div>
        ) : (
          <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, lineHeight: 1.4, color: 'var(--text-primary)' }}>
            {course.title}
          </h4>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {completed}/{total} lectures
          </span>
          {course.difficulty && (
            <span className={`badge ${course.difficulty === 'Beginner' ? 'badge-green' : course.difficulty === 'Advanced' ? 'badge-purple' : 'badge-amber'}`}>
              {course.difficulty}
            </span>
          )}
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {formatLastAccess(course.last_activity ?? course.last_accessed_at)}
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{pct}%</span>
        </div>
      </div>
    </div>
  )
}

function HeatmapCalendar({ activity }: { activity: DailyActivity[] }) {
  const map = new Map(activity.map((a) => [a.date, a.watch_seconds]))
  const maxVal = Math.max(...activity.map((a) => a.watch_seconds), 1)

  // Build last 52 weeks
  const today = new Date()
  const cells: { date: string; level: number }[] = []
  for (let i = 363; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    const val = map.get(dateStr) ?? 0
    const level = val === 0 ? 0 : val < maxVal * 0.25 ? 1 : val < maxVal * 0.5 ? 2 : val < maxVal * 0.75 ? 3 : 4
    cells.push({ date: dateStr, level })
  }

  return (
    <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
      <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 12px)', gridAutoFlow: 'column', gap: 3, width: 'max-content' }}>
        {cells.map(({ date, level }) => (
          <div
            key={date}
            className="heatmap-cell"
            data-level={level}
            data-tooltip={`${date}: ${Math.floor((map.get(date) ?? 0) / 60)}m watched`}
          />
        ))}
      </div>
    </div>
  )
}

export function HomePage({ onOpenCourse, onNavigate }: HomePageProps) {
  const { 
    courses, loading, loadCourses, scanFolder, 
    setScanStatus, scanStatus, deleteCourse, updateCourse 
  } = useCourseStore()
  const [stats, setStats] = useState<OverallStats | null>(null)
  const [activity, setActivity] = useState<DailyActivity[]>([])
  const [scanning, setScanning] = useState(false)

  useEffect(() => {
    loadCourses()
    window.api.stats.getOverall().then(setStats)
    window.api.stats.getActivity().then(setActivity)

    const cleanup = window.api.on.scanProgress((data) => {
      setScanStatus(data)
      if (data.status === 'done') {
        setTimeout(() => setScanStatus(null), 3000)
        loadCourses()
        window.api.stats.getOverall().then(setStats)
      }
    })
    return cleanup
  }, [])

  const handleAddCourse = useCallback(async () => {
    const folder = await window.api.dialog.openFolder()
    if (!folder) return
    setScanning(true)
    await scanFolder(folder)
    setScanning(false)
  }, [])

  const handleRenameCourse = useCallback(async (id: number, title: string) => {
    await updateCourse(id, { title })
  }, [updateCourse])

  const handleDelete = useCallback(async (e: React.MouseEvent, id: number, title: string) => {
    e.stopPropagation()
    if (window.confirm(`Are you sure you want to remove "${title}" from your library? (Actual files will NOT be deleted)`)) {
      await deleteCourse(id)
      window.api.stats.getOverall().then(setStats)
    }
  }, [deleteCourse])

  const inProgress = courses.filter((c) => {
    const completed = c.completed_lectures ?? 0
    const total = c.total_lectures_count ?? c.total_lectures
    return completed > 0 && completed < total
  })

  const allCourses = courses.slice(0, 8)

  return (
    <div className="main-content" style={{ padding: '28px 32px', animation: 'fadeIn 0.3s ease' }}>

      {/* Scan status banner */}
      {scanStatus && (
        <div style={{
          marginBottom: 20, padding: '12px 18px',
          background: 'var(--accent-muted)', border: '1px solid var(--border-accent)',
          borderRadius: 'var(--radius)', display: 'flex', alignItems: 'center', gap: 10
        }}>
          <Loader2 size={16} color="var(--accent)" className="animate-spin" />
          <span style={{ fontSize: 13, color: 'var(--accent)' }}>{scanStatus.message}</span>
        </div>
      )}

      {/* Stats strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
        {[
          { icon: Clock, label: 'Total Watch Time', value: stats ? formatHours(stats.totalWatchSeconds) : '—', color: 'var(--accent)' },
          { icon: Flame, label: 'Day Streak', value: stats ? `${stats.streak} days` : '—', color: 'var(--amber)' },
          { icon: BookOpen, label: 'Courses Completed', value: stats?.completedCourses ?? '—', color: 'var(--green)' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="card" style={{ padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 10,
              background: `${color}20`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <Icon size={22} color={color} />
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Continue Learning */}
      {inProgress.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Continue Learning</h2>
            <button className="btn-ghost" style={{ fontSize: 12 }} onClick={() => onNavigate('library')}>
              View all <ChevronRight size={14} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
            {inProgress.slice(0, 4).map((c) => (
              <div
                key={c.id}
                className="card"
                style={{ padding: '16px', cursor: 'pointer', display: 'flex', gap: 14 }}
                onClick={() => onOpenCourse(c.id)}
              >
                <div style={{
                  width: 52, height: 52, flexShrink: 0, borderRadius: 10,
                  background: `linear-gradient(135deg, hsl(${(c.id * 47) % 360}, 60%, 20%), hsl(${(c.id * 47 + 120) % 360}, 50%, 14%))`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Play size={20} color={`hsl(${(c.id * 47) % 360}, 70%, 75%)`} fill={`hsl(${(c.id * 47) % 360}, 70%, 75%)`} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, lineHeight: 1.3 }}>{c.title}</p>
                  <div className="progress-track" style={{ marginBottom: 4 }}>
                    <div className="progress-fill" style={{
                      width: `${Math.round(((c.completed_lectures ?? 0) / Math.max(c.total_lectures_count ?? c.total_lectures, 1)) * 100)}%`
                    }} />
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {c.completed_lectures ?? 0}/{c.total_lectures_count ?? c.total_lectures} lectures
                  </span>
                </div>
                <ProgressRing
                  pct={Math.round(((c.completed_lectures ?? 0) / Math.max(c.total_lectures_count ?? c.total_lectures, 1)) * 100)}
                  size={44}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All Courses */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>My Library</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary"
              onClick={handleAddCourse}
              disabled={scanning}
              style={{ fontSize: 13, padding: '7px 14px' }}
            >
              {scanning ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Add Course
            </button>
            <button className="btn-ghost" style={{ fontSize: 12 }} onClick={() => onNavigate('library')}>
              View all <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-md)' }} />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><FolderOpen size={32} /></div>
            <h3>No courses yet</h3>
            <p>Click "Add Course" and select a folder with your video files</p>
            <button className="btn btn-primary" onClick={handleAddCourse}>
              <Plus size={16} /> Add Your First Course
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
            {allCourses.map((c) => (
              <CourseCard key={c.id} course={c} onClick={() => onOpenCourse(c.id)} onDelete={(e) => handleDelete(e, c.id, c.title)} onRename={handleRenameCourse} />
            ))}
          </div>
        )}
      </section>

      {/* Activity heatmap */}
      {activity.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <BarChart2 size={18} color="var(--accent)" />
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Learning Activity</h2>
          </div>
          <div className="card" style={{ padding: '20px 24px' }}>
            <HeatmapCalendar activity={activity} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, justifyContent: 'flex-end' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Less</span>
              {[0, 1, 2, 3, 4].map((l) => (
                <div key={l} className="heatmap-cell" data-level={l} />
              ))}
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>More</span>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
