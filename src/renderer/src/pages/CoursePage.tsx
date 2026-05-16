import { useState, useEffect, useCallback, useRef } from 'react'
import {
  ChevronLeft, MessageSquare, FileText, BookOpen, StickyNote,
  Upload, HelpCircle, PanelRightClose, PanelRightOpen
} from 'lucide-react'
import { VideoPlayer } from '../components/VideoPlayer'
import { CourseSidebar } from '../components/CourseSidebar'
import { AIAssistant } from '../components/AIAssistant'
import { NotesPanel } from '../components/NotesPanel'
import { QuizPanel } from '../components/QuizPanel'
import { useCourseStore } from '../stores/courseStore'
import { usePlayerStore } from '../stores/playerStore'
import type { Lecture } from '../types'
import { ProgressRing } from '../components/ProgressRing'

interface CoursePageProps {
  courseId: number
  onBack: () => void
}

type TabId = 'overview' | 'notes' | 'ai' | 'quiz'

export function CoursePage({ courseId, onBack }: CoursePageProps) {
  const { currentCourse, sections, lectures, courseProgress, loadCourse, refreshProgress, updateSection, updateLectureTitle, updateLectureCompleted } = useCourseStore()
  const { setLecture, currentLecture } = usePlayerStore()
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [completionEffect, setCompletionEffect] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    loadCourse(courseId)
  }, [courseId])

  // Auto-open last watched or first lecture
  useEffect(() => {
    if (initialized.current || lectures.length === 0) return
    initialized.current = true

    window.api.lectures.getLastWatched(courseId).then((last) => {
      const targetLecture = (last as Lecture | null) ?? lectures[0]
      if (targetLecture) {
        // Defer player initialization to prevent IPC congestion during page transition
        setTimeout(() => {
          setLecture(targetLecture, lectures)
          window.api.video.getUrl(targetLecture.file_path) 
        }, 100)
      }
    })
  }, [lectures])

  const handleSelectLecture = useCallback((lecture: Lecture) => {
    setLecture(lecture, lectures)
  }, [lectures])

  const handleNext = useCallback(() => {
    if (!currentLecture) return
    const idx = lectures.findIndex((l) => l.id === currentLecture.id)
    if (idx < lectures.length - 1) {
      setLecture(lectures[idx + 1], lectures)
    }
  }, [currentLecture, lectures])

  const handlePrev = useCallback(() => {
    if (!currentLecture) return
    const idx = lectures.findIndex((l) => l.id === currentLecture.id)
    if (idx > 0) {
      setLecture(lectures[idx - 1], lectures)
    }
  }, [currentLecture, lectures])

  const handleComplete = useCallback(async () => {
    await refreshProgress(courseId)
    // Check if whole course done
    const prog = await window.api.progress.getCourse(courseId)
    if (prog.total > 0 && prog.completed >= prog.total) {
      setCompletionEffect(true)
      setTimeout(() => setCompletionEffect(false), 5000)
    }
  }, [courseId])

  const handleImportSubtitle = useCallback(async (lectureId: number) => {
    const path = await window.api.subtitle.import(lectureId)
    if (path) {
      // Reload current lecture to pick up new subtitle
      const updated = await window.api.lectures.getById(lectureId)
      if (updated) {
        // Only update if it's the currently playing lecture or in the list
        setLecture(updated as Lecture, lectures)
      }
    }
  }, [lectures, setLecture])

  const tabs: { id: TabId; icon: React.ElementType; label: string }[] = [
    { id: 'overview', icon: BookOpen, label: 'Overview' },
    { id: 'notes', icon: StickyNote, label: 'Notes' },
    { id: 'ai', icon: MessageSquare, label: 'AI Assistant' },
    { id: 'quiz', icon: HelpCircle, label: 'Quiz' },
  ]

  const completionPct = courseProgress && courseProgress.total > 0
    ? Math.round((courseProgress.completed / courseProgress.total) * 100)
    : 0

  if (!currentCourse) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <div className="animate-pulse" style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading course...</div>
      </div>
    )
  }

  return (
    <div style={{ 
      display: 'flex', 
      height: '100%', 
      overflow: 'hidden', 
      background: 'var(--bg-base)',
      animation: 'fadeIn 0.2s ease' 
    }}>
      {/* ── Main area ─────────────────────────────────────────────────────────── */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        minWidth: 0, 
        overflow: 'hidden',
        background: 'var(--bg-primary)',
        height: '100%'
      }}>

        {/* Top bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '10px 16px', borderBottom: '1px solid var(--border)',
          flexShrink: 0, background: 'var(--bg-secondary)'
        }}>
          <button className="btn-ghost" onClick={onBack} style={{ gap: 4 }}>
            <ChevronLeft size={16} /> Back
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {currentCourse.title}
            </h3>
            {currentLecture && (
              <p style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentLecture.title}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ProgressRing pct={completionPct} size={40} strokeWidth={3} />
            <button
              className="btn-icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              data-tooltip={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            >
              {sidebarOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
            </button>
          </div>
        </div>

        {/* Video player */}
        <div style={{ background: '#000', flexShrink: 0, width: '100%' }}>
          {currentLecture ? (
            <VideoPlayer
              key={currentLecture.id}
              lecture={currentLecture}
              onNext={handleNext}
              onPrev={handlePrev}
              onComplete={handleComplete}
            />
          ) : (
            <div style={{
              aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)', fontSize: 14, width: '100%'
            }}>
              Select a lecture to begin
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="tab-bar" style={{ background: 'var(--bg-secondary)', flexShrink: 0 }}>
          {tabs.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              className={`tab-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="scroll-area" style={{ flex: 1, background: 'var(--bg-primary)' }}>
          {activeTab === 'overview' && currentLecture && (
            <div style={{ padding: '20px 24px', animation: 'fadeIn 0.2s ease' }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{currentLecture.title}</h2>
              {currentCourse.description && (
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
                  {currentCourse.description}
                </p>
              )}
              {/* Subtitle section */}
              <div className="card" style={{ padding: 16, marginTop: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileText size={16} color="var(--text-secondary)" />
                    <span style={{ fontSize: 13, fontWeight: 500 }}>Subtitles</span>
                  </div>
                  {currentLecture.subtitle_path ? (
                    <span className="badge badge-green">Loaded automatically</span>
                  ) : (
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: 12, padding: '5px 12px' }}
                      onClick={() => handleImportSubtitle(currentLecture.id)}
                    >
                      <Upload size={13} /> Import .srt / .vtt
                    </button>
                  )}
                </div>
                {currentLecture.subtitle_path && (
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                    {currentLecture.subtitle_path}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notes' && currentLecture && (
            <NotesPanel lecture={currentLecture} />
          )}

          {activeTab === 'ai' && currentLecture && (
            <AIAssistant
              courseTitle={currentCourse.title}
              currentLecture={currentLecture}
            />
          )}

          {activeTab === 'quiz' && (
            <QuizPanel courseId={courseId} />
          )}
        </div>
      </div>

      {/* ── Course sidebar ─────────────────────────────────────────────────────── */}
      <div style={{
        width: sidebarOpen ? 'var(--sidebar-width)' : '0',
        flexShrink: 0,
        borderLeft: sidebarOpen ? '1px solid var(--border)' : '0px solid transparent',
        background: 'var(--bg-sidebar)',
        transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ width: 'var(--sidebar-width)', height: '100%', flexShrink: 0 }}>
          <CourseSidebar
            sections={sections}
            lectures={lectures}
            currentLectureId={currentLecture?.id ?? null}
            courseProgress={courseProgress}
            onSelectLecture={handleSelectLecture}
            onUpdateSection={(id, title) => updateSection(id, title, courseId)}
            onUpdateLecture={(id, title) => updateLectureTitle(id, title, courseId)}
            onToggleLectureCompletion={(id, completed) => updateLectureCompleted(id, completed, courseId)}
          />
        </div>
      </div>

      {/* Completion celebration */}
      {completionEffect && <CompletionOverlay onClose={() => setCompletionEffect(false)} />}
    </div>
  )
}

function CompletionOverlay({ onClose }: { onClose: () => void }) {
  const colors = ['#a435f0', '#22c55e', '#f59e0b', '#3b82f6', '#ef4444', '#ec4899']

  return (
    <div className="modal-backdrop" onClick={onClose}>
      {/* Confetti */}
      {Array.from({ length: 50 }).map((_, i) => (
        <div
          key={i}
          className="confetti-piece"
          style={{
            left: `${Math.random() * 100}%`,
            top: '-20px',
            background: colors[Math.floor(Math.random() * colors.length)],
            width: `${6 + Math.random() * 8}px`,
            height: `${6 + Math.random() * 8}px`,
            animationDuration: `${2 + Math.random() * 3}s`,
            animationDelay: `${Math.random() * 1}s`,
          }}
        />
      ))}

      <div className="modal-box animate-pop" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>🎉</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Course Complete!</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
          Congratulations! You've completed the entire course.
        </p>
        <button className="btn btn-primary" onClick={onClose} style={{ width: '100%' }}>
          Continue Learning
        </button>
      </div>
    </div>
  )
}
