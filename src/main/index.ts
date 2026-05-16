import { app, shell, BrowserWindow, ipcMain, dialog, protocol } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { existsSync, readFileSync } from 'fs'
import icon from '../../resources/icon.png?asset'

// ─── Register Protocol Privileges ───────────────────────────────────────────
// This must be called BEFORE the app is ready.
// It allows the 'local-video' scheme to bypass CORS and support streaming.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'local-video',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true
    }
  }
])

// ─── Load .env before anything else ─────────────────────────────────────────
// Supports both development (project root) and production (resources dir)
function loadEnv(): void {
  const envPaths = [
    join(process.cwd(), '.env'),
    join(app.getAppPath(), '.env'),
    join(__dirname, '../../.env'),
  ]
  for (const envPath of envPaths) {
    if (!existsSync(envPath)) continue
    try {
      const content = readFileSync(envPath, 'utf-8')
      for (const line of content.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) continue
        const eqIdx = trimmed.indexOf('=')
        if (eqIdx === -1) continue
        const key = trimmed.slice(0, eqIdx).trim()
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^"|"$/g, '').replace(/^'|'$/g, '')
        if (key && val && !process.env[key]) {
          process.env[key] = val
        }
      }
      console.log('[LocalAcademy] Loaded .env from:', envPath)
      break
    } catch (e) {
      console.warn('[LocalAcademy] Could not read .env:', e)
    }
  }
}

loadEnv()

// DB
import { getDb } from './db/schema'
import * as queries from './db/queries'

// Modules
import { scanFolder, findSubtitleForVideo, getFlatVideoList } from './scanner'
import { organizeCourseWithAI, generateQuizForSection, answerQuestion, summarizeSection } from './ai-organizer'

let mainWindow: BrowserWindow

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f0f0f',
    titleBarStyle: 'hiddenInset',
    frame: false,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      contextIsolation: true,
      nodeIntegration: false,
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    if (is.dev) mainWindow.webContents.openDevTools({ mode: 'detach' })
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ─── Register Custom local-video:// Protocol ─────────────────────────────────
// This allows the renderer to stream local video files securely
function registerVideoProtocol(): void {
  // We use the older registerFileProtocol because it is significantly more stable 
  // for seeking/streaming large local video files than the modern protocol.handle.
  protocol.registerFileProtocol('local-video', (request, callback) => {
    try {
      let filePath = decodeURIComponent(request.url.replace('local-video://local/', ''))
      
      if (process.platform === 'win32') {
        if (filePath.startsWith('/')) filePath = filePath.slice(1)
        filePath = filePath.replace(/\//g, '\\')
      }

      callback({ path: filePath })
    } catch (e) {
      console.error('[LocalAcademy] Protocol error:', e)
      callback({ error: -105 }) // ERR_NAME_NOT_RESOLVED
    }
  })
}

// ─── Seed SQLite settings from .env on first launch ──────────────────────────
function seedSettingsFromEnv(): void {
  const envMap: Record<string, string> = {
    XAI_API_KEY: 'xai_api_key',
    COMPLETION_THRESHOLD: 'completion_threshold',
    AUTO_PLAY: 'auto_play',
  }
  for (const [envKey, dbKey] of Object.entries(envMap)) {
    const val = process.env[envKey]
    // Only seed if env has a non-empty value and DB doesn't already have it
    if (val && val.trim() && val !== 'xai-') {
      const existing = queries.getSetting(dbKey)
      if (!existing) {
        queries.setSetting(dbKey, val.trim())
        console.log(`[LocalAcademy] Seeded setting '${dbKey}' from .env`)
      }
    }
  }
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.localacademy')
  registerVideoProtocol()

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize DB
  getDb()

  // Seed settings from .env if not already set
  seedSettingsFromEnv()

  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

function registerIpcHandlers(): void {

  // ── Window Controls ────────────────────────────────────────────────────────
  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize()
    else mainWindow?.maximize()
  })
  ipcMain.on('window:close', () => mainWindow?.close())

  // ── Folder Picker ──────────────────────────────────────────────────────────
  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Select Course Folder'
    })
    return result.canceled ? null : result.filePaths[0]
  })

  // ── File Dialog for SRT Import ─────────────────────────────────────────────
  ipcMain.handle('dialog:openSubtitle', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      title: 'Import Subtitle File',
      filters: [{ name: 'Subtitles', extensions: ['srt', 'vtt', 'ass'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  // ── Course Scanning ────────────────────────────────────────────────────────
  ipcMain.handle('course:scan', async (_, folderPath: string) => {
    try {
      mainWindow.webContents.send('scan:progress', { status: 'scanning', message: 'Reading folder structure...' })

      const folder = scanFolder(folderPath)
      if (!folder) return { success: false, error: 'Could not read folder' }

      const allVideos = getFlatVideoList(folder)
      if (allVideos.length === 0) return { success: false, error: 'No video files found in folder' }

      mainWindow.webContents.send('scan:progress', { 
        status: 'ai', 
        message: `AI is analyzing ${allVideos.length} video files... (This may take 1-2 minutes for large courses)` 
      })

      const aiStructure = await organizeCourseWithAI(folder, allVideos)

      mainWindow.webContents.send('scan:progress', { status: 'saving', message: 'Saving to library...' })

      // Map filename → full path for quick lookup
      const fileMap = new Map<string, string>()
      for (const v of allVideos) fileMap.set(v.name, v.path)

      // ─── Save to Database (Atomic Transaction) ──────────────────────────────
      const db = getDb()
      const saveCourseTransaction = db.transaction(() => {
        // Save course
        const { id: courseId } = queries.upsertCourse({
          title: aiStructure.course_title,
          folder_path: folderPath,
          description: aiStructure.course_description,
          ai_summary: aiStructure.course_description,
          difficulty: aiStructure.difficulty,
          category: aiStructure.category,
          total_lectures: allVideos.length,
          total_duration_seconds: 0
        })

        // Clear old sections (if re-scanning)
        queries.clearSectionsForCourse(courseId)

        // Save sections + lectures
        for (let si = 0; si < aiStructure.sections.length; si++) {
          const sec = aiStructure.sections[si]
          
          // Send progress for each section
          mainWindow.webContents.send('scan:progress', { 
            status: 'saving', 
            message: `Saving Section ${si + 1}/${aiStructure.sections.length}: ${sec.title}` 
          })

          const { id: sectionId } = queries.insertSection({
            course_id: courseId,
            title: sec.title,
            order_index: si,
            description: sec.description
          })

          console.log(`[LocalAcademy] Saving section: ${sec.title} with ${sec.lectures.length} lectures`)
          for (let li = 0; li < sec.lectures.length; li++) {
            const lec = sec.lectures[li]
            
            // Look up file by ID (ID_0, ID_1, etc)
            const idMatch = lec.fileId.match(/ID_(\d+)/)
            const fileIdx = idMatch ? parseInt(idMatch[1], 10) : -1
            const videoFile = allVideos[fileIdx]
            
            if (!videoFile) {
              console.warn(`[LocalAcademy] AI returned invalid fileId: "${lec.fileId}"`)
              continue
            }

            const filePath = videoFile.path
            const subtitlePath = findSubtitleForVideo(filePath)

            queries.insertLecture({
              section_id: sectionId,
              course_id: courseId,
              title: lec.title,
              file_path: filePath,
              file_type: 'video',
              duration_seconds: 0,
              order_index: li,
              subtitle_path: subtitlePath ?? undefined,
              resources_json: '[]'
            })
          }
        }
        return courseId
      })

      const courseId = saveCourseTransaction()

      // Generate quizzes in background (non-blocking)
      setImmediate(async () => {
        try {
          for (const sec of aiStructure.sections) {
            const topics = sec.lectures.map((l) => l.title)
            const questions = await generateQuizForSection(sec.title, topics)
            
            // Sub-transaction for quiz questions to keep DB responsive
            const saveQuizTx = db.transaction(() => {
              for (const q of questions) {
                queries.insertQuizQuestion({
                  course_id: courseId,
                  question: q.question,
                  options_json: JSON.stringify(q.options),
                  answer_index: q.answerIndex,
                  explanation: q.explanation
                })
              }
            })
            saveQuizTx()
          }
          mainWindow?.webContents.send('course:quizReady', { courseId })
        } catch (e) {
          console.error('[LocalAcademy] Quiz generation failed:', e)
        }
      })

      mainWindow.webContents.send('scan:progress', { status: 'done', message: 'Course added!' })
      return { success: true, courseId }
    } catch (error: unknown) {
      console.error('[LocalAcademy] Scan failed:', error)
      const msg = error instanceof Error ? error.message : String(error)
      return { success: false, error: msg }
    }
  })

  // ── Course Queries ─────────────────────────────────────────────────────────
  ipcMain.handle('courses:getAll', () => queries.getAllCourses())
  ipcMain.handle('courses:getById', (_, id: number) => queries.getCourseById(id))
  ipcMain.handle('courses:archive', (_, id: number) => queries.archiveCourse(id))
  ipcMain.handle('courses:delete', (_, id: number) => queries.deleteCourse(id))
  ipcMain.handle('courses:update', (_, id: number, data: { title: string; description?: string }) => queries.updateCourse(id, data))
  ipcMain.handle('courses:updateAccess', (_, id: number) => queries.updateCourseAccess(id))

  // ── Sections & Lectures ────────────────────────────────────────────────────
  ipcMain.handle('sections:getByCourse', (_, courseId: number) => queries.getSectionsByCourse(courseId))
  ipcMain.handle('sections:update', (_, id: number, title: string) => queries.updateSection(id, title))
  ipcMain.handle('lectures:getBySection', (_, sectionId: number) => queries.getLecturesBySection(sectionId))
  ipcMain.handle('lectures:getByCourse', (_, courseId: number) => queries.getLecturesByCourse(courseId))
  ipcMain.handle('lectures:getById', (_, id: number) => queries.getLectureById(id))
  ipcMain.handle('lectures:updateTitle', (_, id: number, title: string) => queries.updateLectureTitle(id, title))
  ipcMain.handle('lectures:getLastWatched', (_, courseId: number) => queries.getLastWatchedLecture(courseId))

  // ── Progress ───────────────────────────────────────────────────────────────
  ipcMain.handle('progress:upsert', (_, data: {
    lecture_id: number; watched_seconds: number; total_seconds: number; completed: boolean
  }) => {
    queries.upsertProgress(data)
    return true
  })
  ipcMain.handle('progress:markComplete', (_, lectureId: number) => {
    queries.markLectureComplete(lectureId)
    return true
  })
  ipcMain.handle('progress:getCourse', (_, courseId: number) => queries.getCourseProgress(courseId))

  // ── Notes ──────────────────────────────────────────────────────────────────
  ipcMain.handle('notes:getByLecture', (_, lectureId: number) => queries.getNotesByLecture(lectureId))
  ipcMain.handle('notes:getAll', (_, courseId?: number) => queries.getAllNotes(courseId))
  ipcMain.handle('notes:insert', (_, data: { lecture_id: number; course_id: number; timestamp_seconds: number; content: string }) =>
    queries.insertNote(data)
  )
  ipcMain.handle('notes:update', (_, id: number, content: string) => queries.updateNote(id, content))
  ipcMain.handle('notes:delete', (_, id: number) => queries.deleteNote(id))

  // ── Bookmarks ──────────────────────────────────────────────────────────────
  ipcMain.handle('bookmarks:getByLecture', (_, lectureId: number) => queries.getBookmarksByLecture(lectureId))
  ipcMain.handle('bookmarks:insert', (_, data: { lecture_id: number; timestamp_seconds: number; label?: string }) =>
    queries.insertBookmark(data)
  )
  ipcMain.handle('bookmarks:delete', (_, id: number) => queries.deleteBookmark(id))

  // ── Subtitles ──────────────────────────────────────────────────────────────
  ipcMain.handle('subtitle:readFile', (_, filePath: string) => {
    if (!existsSync(filePath)) return null
    return readFileSync(filePath, 'utf-8')
  })

  ipcMain.handle('subtitle:import', async (_, lectureId: number) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      title: 'Import Subtitle File',
      filters: [{ name: 'Subtitles', extensions: ['srt', 'vtt', 'ass'] }]
    })
    if (result.canceled || !result.filePaths[0]) return null
    const subtitlePath = result.filePaths[0]
    queries.updateLectureSubtitle(lectureId, subtitlePath)
    return subtitlePath
  })

  // ── Quiz ───────────────────────────────────────────────────────────────────
  ipcMain.handle('quiz:getByCourse', (_, courseId: number) => queries.getQuizByCourse(courseId))
  ipcMain.handle('quiz:recordAttempt', (_, questionId: number, selectedIndex: number, isCorrect: boolean) =>
    queries.recordQuizAttempt(questionId, selectedIndex, isCorrect)
  )

  // ── AI Assistant ───────────────────────────────────────────────────────────
  ipcMain.handle('ai:answer', async (_, question: string, courseContext: string, currentLecture: string) =>
    answerQuestion(question, courseContext, currentLecture)
  )
  ipcMain.handle('ai:summarize', async (_, sectionTitle: string, topics: string[]) =>
    summarizeSection(sectionTitle, topics)
  )

  // ── Settings ───────────────────────────────────────────────────────────────
  ipcMain.handle('settings:get', (_, key: string) => queries.getSetting(key))
  ipcMain.handle('settings:set', (_, key: string, value: string) => {
    queries.setSetting(key, value)
    return true
  })

  // ── Stats ──────────────────────────────────────────────────────────────────
  ipcMain.handle('stats:getActivity', (_, days: number) => queries.getDailyActivity(days))
  ipcMain.handle('stats:getOverall', () => queries.getOverallStats())

  // ── Lecture Duration Update ────────────────────────────────────────────────
  ipcMain.handle('lectures:updateDuration', (_, lectureId: number, durationSeconds: number) => {
    getDb()
      .prepare('UPDATE lectures SET duration_seconds = ? WHERE id = ? AND duration_seconds = 0')
      .run(Math.round(durationSeconds), lectureId)
    return true
  })

  // ── Video File Path → Protocol URL ────────────────────────────────────────
  ipcMain.handle('video:getUrl', (_, filePath: string) => {
    if (!existsSync(filePath)) return null
    // Use a hostname-like structure so URL constructor works reliably
    return `local-video://local/${filePath.replace(/\\/g, '/')}`
  })

  // ── Get video path as file URL (for subtitle reading) ─────────────────────
  ipcMain.handle('path:exists', (_, filePath: string) => existsSync(filePath))
}
