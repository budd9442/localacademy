import { useState, useEffect } from 'react'
import { ChevronDown, ChevronRight, CheckCircle, Circle, Clock, FileText, Edit3, Check } from 'lucide-react'
import type { Section, Lecture } from '../types'

interface CourseSidebarProps {
  sections: Section[]
  lectures: Lecture[]
  currentLectureId: number | null
  courseProgress: { total: number; completed: number } | null
  onSelectLecture: (lecture: Lecture) => void
  onUpdateSection: (id: number, title: string) => void
  onUpdateLecture: (id: number, title: string) => void
  onToggleLectureCompletion: (id: number, completed: boolean) => void
}

function formatDuration(seconds: number): string {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const rm = m % 60
    return `${h}h ${rm}m`
  }
  return s > 0 ? `${m}m ${s}s` : `${m}m`
}

interface SectionAccordionProps {
  section: Section
  lectures: Lecture[]
  currentLectureId: number | null
  defaultOpen: boolean
  isEditing: boolean
  onSelectLecture: (lecture: Lecture) => void
  onUpdateSection: (id: number, title: string) => void
  onUpdateLecture: (id: number, title: string) => void
  onToggleLectureCompletion: (id: number, completed: boolean) => void
}

function SectionAccordion({
  section, lectures, currentLectureId, defaultOpen, isEditing,
  onSelectLecture, onUpdateSection, onUpdateLecture, onToggleLectureCompletion
}: SectionAccordionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [title, setTitle] = useState(section.title)

  useEffect(() => { setTitle(section.title) }, [section.title])

  const handleBlur = () => {
    if (title.trim() && title !== section.title) {
      onUpdateSection(section.id, title)
    }
  }

  const completed = lectures.filter((l) => l.completed).length
  const total = lectures.length
  const pct = total > 0 ? (completed / total) * 100 : 0

  return (
    <div>
      <div className="section-header" onClick={() => !isEditing && setOpen(!open)}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {open ? <ChevronDown size={14} color="var(--text-muted)" /> : <ChevronRight size={14} color="var(--text-muted)" />}
            {isEditing ? (
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleBlur}
                className="edit-input"
                autoFocus
                onClick={(e) => e.stopPropagation()}
                style={{ flex: 1, fontSize: 12.5, fontWeight: 600, padding: '2px 6px' }}
              />
            ) : (
              <span style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                {section.title}
              </span>
            )}
          </div>
          {!isEditing && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, marginLeft: 20 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{completed}/{total} lectures</span>
              <div className="progress-track" style={{ flex: 1, height: 3 }}>
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>

      {open && (
        <div>
          {lectures.map((lecture) => (
            <LectureItem
              key={lecture.id}
              lecture={lecture}
              isEditing={isEditing}
              isActive={lecture.id === currentLectureId}
              onSelect={() => onSelectLecture(lecture)}
              onUpdateTitle={(newTitle) => onUpdateLecture(lecture.id, newTitle)}
              onToggleCompletion={(completed) => onToggleLectureCompletion(lecture.id, completed)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function LectureItem({ 
  lecture, isActive, onSelect, isEditing, onUpdateTitle, onToggleCompletion 
}: { 
  lecture: Lecture; isActive: boolean; onSelect: () => void; 
  isEditing: boolean; onUpdateTitle: (t: string) => void;
  onToggleCompletion: (completed: boolean) => void;
}) {
  const [title, setTitle] = useState(lecture.title)

  useEffect(() => { setTitle(lecture.title) }, [lecture.title])

  const handleBlur = () => {
    if (title.trim() && title !== lecture.title) {
      onUpdateTitle(title)
    }
  }

  const isCompleted = Boolean(lecture.completed)
  const hasSubtitle = Boolean(lecture.subtitle_path)

  return (
    <div
      className={`lecture-item ${isActive ? 'active' : ''}`}
      onClick={!isEditing ? onSelect : undefined}
    >
      <div 
        className={`checkbox-complete ${isCompleted ? 'done' : ''}`} 
        style={{ marginTop: 2, flexShrink: 0, cursor: 'pointer' }}
        onClick={(e) => {
          e.stopPropagation()
          onToggleCompletion(!isCompleted)
        }}
      >
        {isCompleted ? <CheckCircle size={12} color="white" fill="white" /> : <Circle size={10} color="var(--text-muted)" />}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        {isEditing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleBlur}
            className="edit-input"
            style={{ width: '100%', fontSize: 12.5, padding: '2px 4px' }}
          />
        ) : (
          <p style={{
            fontSize: 12.5, fontWeight: isActive ? 600 : 400,
            color: isActive ? 'var(--accent)' : 'var(--text-primary)',
            lineHeight: 1.4, marginBottom: 4
          }}>
            {lecture.title}
          </p>
        )}

        {!isEditing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {lecture.duration_seconds > 0 && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                <Clock size={10} />{formatDuration(lecture.duration_seconds)}
              </span>
            )}
            {hasSubtitle && <span style={{ fontSize: 10, color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 2 }}><FileText size={9} />CC</span>}
          </div>
        )}
      </div>
    </div>
  )
}

export function CourseSidebar({
  sections, lectures, currentLectureId, courseProgress,
  onSelectLecture, onUpdateSection, onUpdateLecture, onToggleLectureCompletion
}: CourseSidebarProps) {
  const [isEditing, setIsEditing] = useState(false)
  const lecturesBySection = new Map<number, Lecture[]>()
  for (const l of lectures) {
    if (!lecturesBySection.has(l.section_id)) lecturesBySection.set(l.section_id, [])
    lecturesBySection.get(l.section_id)!.push(l)
  }

  const completionPct = courseProgress && courseProgress.total > 0 ? Math.round((courseProgress.completed / courseProgress.total) * 100) : 0
  const currentSectionId = lectures.find((l) => l.id === currentLectureId)?.section_id

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '14px 16px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 13 }}>Course Content</span>
          <button 
            className={`btn-ghost ${isEditing ? 'active' : ''}`}
            onClick={() => setIsEditing(!isEditing)}
            style={{ padding: '4px 8px', fontSize: 11, color: isEditing ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {isEditing ? <><Check size={12} /> Done</> : <><Edit3 size={12} /> Edit Titles</>}
          </button>
        </div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${completionPct}%`, background: completionPct === 100 ? 'var(--green)' : 'var(--accent)' }} /></div>
      </div>

      <div className="scroll-area">
        {sections.map((section, idx) => (
          <SectionAccordion
            key={section.id}
            section={section}
            isEditing={isEditing}
            lectures={lecturesBySection.get(section.id) ?? []}
            currentLectureId={currentLectureId}
            defaultOpen={section.id === currentSectionId || idx === 0}
            onSelectLecture={onSelectLecture}
            onUpdateSection={onUpdateSection}
            onUpdateLecture={onUpdateLecture}
            onToggleLectureCompletion={onToggleLectureCompletion}
          />
        ))}
      </div>
    </div>
  )
}
