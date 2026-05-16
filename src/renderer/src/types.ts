// Global API type augmentation
export {}

declare global {
  interface Window {
    api: {
      window: {
        minimize: () => void
        maximize: () => void
        close: () => void
      }
      dialog: {
        openFolder: () => Promise<string | null>
        openSubtitle: () => Promise<string | null>
      }
      courses: {
        scan: (folderPath: string) => Promise<{ success: boolean; courseId?: number; error?: string }>
        getAll: () => Promise<Course[]>
        getById: (id: number) => Promise<Course | null>
        archive: (id: number) => Promise<void>
        delete: (id: number) => Promise<void>
        update: (id: number, data: { title: string; description?: string }) => Promise<void>
        updateAccess: (id: number) => Promise<void>
      }
      sections: {
        getByCourse: (courseId: number) => Promise<Section[]>
        update: (id: number, title: string) => Promise<void>
      }
      lectures: {
        getBySection: (sectionId: number) => Promise<Lecture[]>
        getByCourse: (courseId: number) => Promise<Lecture[]>
        getById: (id: number) => Promise<Lecture | null>
        updateTitle: (id: number, title: string) => Promise<void>
        getLastWatched: (courseId: number) => Promise<Lecture | null>
        updateDuration: (lectureId: number, duration: number) => Promise<boolean>
      }
      progress: {
        upsert: (data: ProgressData) => Promise<boolean>
        markComplete: (lectureId: number) => Promise<boolean>
        getCourse: (courseId: number) => Promise<CourseProgress>
      }
      notes: {
        getByLecture: (lectureId: number) => Promise<Note[]>
        getAll: (courseId?: number) => Promise<Note[]>
        insert: (data: { lecture_id: number; course_id: number; timestamp_seconds: number; content: string }) => Promise<{ id: number }>
        update: (id: number, content: string) => Promise<void>
        delete: (id: number) => Promise<void>
      }
      bookmarks: {
        getByLecture: (lectureId: number) => Promise<Bookmark[]>
        insert: (data: { lecture_id: number; timestamp_seconds: number; label?: string }) => Promise<{ id: number }>
        delete: (id: number) => Promise<void>
      }
      subtitle: {
        readFile: (filePath: string) => Promise<string | null>
        import: (lectureId: number) => Promise<string | null>
      }
      quiz: {
        getByCourse: (courseId: number) => Promise<QuizQuestion[]>
        recordAttempt: (questionId: number, selectedIndex: number, isCorrect: boolean) => Promise<void>
      }
      ai: {
        answer: (question: string, courseContext: string, currentLecture: string) => Promise<string>
        summarize: (sectionTitle: string, topics: string[]) => Promise<string>
      }
      settings: {
        get: (key: string) => Promise<string | null>
        set: (key: string, value: string) => Promise<boolean>
      }
      stats: {
        getActivity: (days?: number) => Promise<DailyActivity[]>
        getOverall: () => Promise<OverallStats>
      }
      video: {
        getUrl: (filePath: string) => Promise<string | null>
      }
      path: {
        exists: (filePath: string) => Promise<boolean>
      }
      on: {
        scanProgress: (callback: (data: ScanProgress) => void) => () => void
        quizReady: (callback: (data: { courseId: number }) => void) => () => void
      }
    }
  }
}

// ─── Data Types ───────────────────────────────────────────────────────────────

export interface Course {
  id: number
  title: string
  folder_path: string
  thumbnail_path?: string
  description?: string
  ai_summary?: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  category?: string
  total_lectures: number
  total_duration_seconds: number
  created_at: number
  last_accessed_at?: number
  is_archived: number
  // Computed from JOIN
  total_lectures_count?: number
  completed_lectures?: number
  last_activity?: number
}

export interface Section {
  id: number
  course_id: number
  title: string
  order_index: number
  description?: string
  // Computed
  lecture_count?: number
  completed_count?: number
  total_duration?: number
}

export interface Lecture {
  id: number
  section_id: number
  course_id: number
  title: string
  file_path: string
  file_type: string
  duration_seconds: number
  order_index: number
  subtitle_path?: string
  resources_json?: string
  thumbnail_path?: string
  // From progress JOIN
  watched_seconds?: number
  completed?: number
  last_watched_at?: number
  // From sections JOIN
  section_title?: string
  section_order?: number
}

export interface Note {
  id: number
  lecture_id: number
  course_id: number
  timestamp_seconds: number
  content: string
  created_at: number
  updated_at: number
  // From JOIN
  lecture_title?: string
  course_title?: string
}

export interface Bookmark {
  id: number
  lecture_id: number
  timestamp_seconds: number
  label: string
  created_at: number
}

export interface QuizQuestion {
  id: number
  section_id?: number
  course_id: number
  question: string
  options_json: string
  answer_index: number
  explanation?: string
}

export interface ProgressData {
  lecture_id: number
  watched_seconds: number
  total_seconds: number
  completed: boolean
}

export interface CourseProgress {
  total: number
  completed: number
  watched_seconds: number
  total_seconds: number
}

export interface DailyActivity {
  date: string
  watch_seconds: number
  lectures_completed: number
}

export interface OverallStats {
  totalWatchSeconds: number
  completedCourses: number
  streak: number
}

export interface ScanProgress {
  status: 'scanning' | 'ai' | 'saving' | 'done' | 'error'
  message: string
}
