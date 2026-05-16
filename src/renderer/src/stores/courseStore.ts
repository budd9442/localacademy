import { create } from 'zustand'
import type { Course, Section, Lecture, CourseProgress } from '../types'

interface CourseState {
  courses: Course[]
  currentCourse: Course | null
  sections: Section[]
  lectures: Lecture[]
  courseProgress: CourseProgress | null
  loading: boolean
  scanStatus: { status: string; message: string } | null

  // Actions
  loadCourses: () => Promise<void>
  loadCourse: (courseId: number) => Promise<void>
  scanFolder: (folderPath: string) => Promise<{ success: boolean; error?: string }>
  archiveCourse: (id: number) => Promise<void>
  deleteCourse: (id: number) => Promise<void>
  updateCourse: (id: number, data: { title: string; description?: string }) => Promise<void>
  updateSection: (id: number, title: string, courseId: number) => Promise<void>
  updateLectureTitle: (id: number, title: string, courseId: number) => Promise<void>
  updateLectureCompleted: (id: number, completed: boolean, courseId: number) => Promise<void>
  setScanStatus: (status: { status: string; message: string } | null) => void
  refreshProgress: (courseId: number) => Promise<void>
}

export const useCourseStore = create<CourseState>((set, get) => ({
  courses: [],
  currentCourse: null,
  sections: [],
  lectures: [],
  courseProgress: null,
  loading: false,
  scanStatus: null,

  loadCourses: async () => {
    set({ loading: true })
    try {
      const courses = await window.api.courses.getAll()
      set({ courses, loading: false })
    } catch {
      set({ loading: false })
    }
  },

  loadCourse: async (courseId: number) => {
    set({ loading: true })
    try {
      const [course, sections, lectures, progress] = await Promise.all([
        window.api.courses.getById(courseId),
        window.api.sections.getByCourse(courseId),
        window.api.lectures.getByCourse(courseId),
        window.api.progress.getCourse(courseId),
      ])
      window.api.courses.updateAccess(courseId)
      set({
        currentCourse: course,
        sections,
        lectures,
        courseProgress: progress,
        loading: false,
      })
    } catch {
      set({ loading: false })
    }
  },

  scanFolder: async (folderPath: string) => {
    const result = await window.api.courses.scan(folderPath)
    if (result.success) {
      await get().loadCourses()
    }
    return result
  },

  archiveCourse: async (id: number) => {
    await window.api.courses.archive(id)
    await get().loadCourses()
  },

  deleteCourse: async (id: number) => {
    await window.api.courses.delete(id)
    await get().loadCourses()
  },

  updateCourse: async (id: number, data: { title: string; description?: string }) => {
    await window.api.courses.update(id, data)
    await get().loadCourse(id)
    await get().loadCourses()
  },

  updateSection: async (id: number, title: string, courseId: number) => {
    await window.api.sections.update(id, title)
    await get().loadCourse(courseId)
  },

  updateLectureTitle: async (id: number, title: string, courseId: number) => {
    await window.api.lectures.updateTitle(id, title)
    await get().loadCourse(courseId)
  },

  updateLectureCompleted: async (id: number, completed: boolean, courseId: number) => {
    const lecture = get().lectures.find((l) => l.id === id)
    await window.api.progress.upsert({
      lecture_id: id,
      completed,
      watched_seconds: completed ? (lecture?.duration_seconds ?? 0) : 0,
      total_seconds: lecture?.duration_seconds ?? 0
    })
    await get().loadCourse(courseId)
  },

  setScanStatus: (status) => set({ scanStatus: status }),

  refreshProgress: async (courseId: number) => {
    const progress = await window.api.progress.getCourse(courseId)
    set({ courseProgress: progress })

    // Also refresh lectures to update completion status
    const lectures = await window.api.lectures.getByCourse(courseId)
    set({ lectures })
  },
}))
