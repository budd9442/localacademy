import { contextBridge, ipcRenderer } from 'electron'

// ─── Typed API Bridge ─────────────────────────────────────────────────────────
const api = {
  // Window controls
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },

  // Dialogs
  dialog: {
    openFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:openFolder'),
    openSubtitle: (): Promise<string | null> => ipcRenderer.invoke('dialog:openSubtitle'),
  },

  // Course management
  courses: {
    scan: (folderPath: string) => ipcRenderer.invoke('course:scan', folderPath),
    getAll: () => ipcRenderer.invoke('courses:getAll'),
    getById: (id: number) => ipcRenderer.invoke('courses:getById', id),
    archive: (id: number) => ipcRenderer.invoke('courses:archive', id),
    delete: (id: number) => ipcRenderer.invoke('courses:delete', id),
    update: (id: number, data: { title: string; description?: string }) =>
      ipcRenderer.invoke('courses:update', id, data),
    updateAccess: (id: number) => ipcRenderer.invoke('courses:updateAccess', id),
  },

  // Sections & Lectures
  sections: {
    getByCourse: (courseId: number) => ipcRenderer.invoke('sections:getByCourse', courseId),
    update: (id: number, title: string) => ipcRenderer.invoke('sections:update', id, title),
  },
  lectures: {
    getBySection: (sectionId: number) => ipcRenderer.invoke('lectures:getBySection', sectionId),
    getByCourse: (courseId: number) => ipcRenderer.invoke('lectures:getByCourse', courseId),
    getById: (id: number) => ipcRenderer.invoke('lectures:getById', id),
    updateTitle: (id: number, title: string) => ipcRenderer.invoke('lectures:updateTitle', id, title),
    getLastWatched: (courseId: number) => ipcRenderer.invoke('lectures:getLastWatched', courseId),
    updateDuration: (lectureId: number, duration: number) =>
      ipcRenderer.invoke('lectures:updateDuration', lectureId, duration),
  },

  // Progress
  progress: {
    upsert: (data: { lecture_id: number; watched_seconds: number; total_seconds: number; completed: boolean }) =>
      ipcRenderer.invoke('progress:upsert', data),
    markComplete: (lectureId: number) => ipcRenderer.invoke('progress:markComplete', lectureId),
    getCourse: (courseId: number) => ipcRenderer.invoke('progress:getCourse', courseId),
  },

  // Notes
  notes: {
    getByLecture: (lectureId: number) => ipcRenderer.invoke('notes:getByLecture', lectureId),
    getAll: (courseId?: number) => ipcRenderer.invoke('notes:getAll', courseId),
    insert: (data: { lecture_id: number; course_id: number; timestamp_seconds: number; content: string }) =>
      ipcRenderer.invoke('notes:insert', data),
    update: (id: number, content: string) => ipcRenderer.invoke('notes:update', id, content),
    delete: (id: number) => ipcRenderer.invoke('notes:delete', id),
  },

  // Bookmarks
  bookmarks: {
    getByLecture: (lectureId: number) => ipcRenderer.invoke('bookmarks:getByLecture', lectureId),
    insert: (data: { lecture_id: number; timestamp_seconds: number; label?: string }) =>
      ipcRenderer.invoke('bookmarks:insert', data),
    delete: (id: number) => ipcRenderer.invoke('bookmarks:delete', id),
  },

  // Subtitles
  subtitle: {
    readFile: (filePath: string): Promise<string | null> => ipcRenderer.invoke('subtitle:readFile', filePath),
    import: (lectureId: number): Promise<string | null> => ipcRenderer.invoke('subtitle:import', lectureId),
  },

  // Quiz
  quiz: {
    getByCourse: (courseId: number) => ipcRenderer.invoke('quiz:getByCourse', courseId),
    recordAttempt: (questionId: number, selectedIndex: number, isCorrect: boolean) =>
      ipcRenderer.invoke('quiz:recordAttempt', questionId, selectedIndex, isCorrect),
  },

  // AI
  ai: {
    answer: (question: string, courseContext: string, currentLecture: string) =>
      ipcRenderer.invoke('ai:answer', question, courseContext, currentLecture),
    summarize: (sectionTitle: string, topics: string[]) =>
      ipcRenderer.invoke('ai:summarize', sectionTitle, topics),
  },

  // Settings
  settings: {
    get: (key: string): Promise<string | null> => ipcRenderer.invoke('settings:get', key),
    set: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  },

  // Stats
  stats: {
    getActivity: (days?: number) => ipcRenderer.invoke('stats:getActivity', days ?? 365),
    getOverall: () => ipcRenderer.invoke('stats:getOverall'),
  },

  // Video
  video: {
    getUrl: (filePath: string): Promise<string | null> => ipcRenderer.invoke('video:getUrl', filePath),
  },

  // Path utilities
  path: {
    exists: (filePath: string): Promise<boolean> => ipcRenderer.invoke('path:exists', filePath),
  },

  // Event listeners
  on: {
    scanProgress: (callback: (data: { status: string; message: string }) => void) => {
      const handler = (_: Electron.IpcRendererEvent, data: { status: string; message: string }) => callback(data)
      ipcRenderer.on('scan:progress', handler)
      return () => ipcRenderer.removeListener('scan:progress', handler)
    },
    quizReady: (callback: (data: { courseId: number }) => void) => {
      const handler = (_: Electron.IpcRendererEvent, data: { courseId: number }) => callback(data)
      ipcRenderer.on('course:quizReady', handler)
      return () => ipcRenderer.removeListener('course:quizReady', handler)
    },
  },
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.api = api
}
