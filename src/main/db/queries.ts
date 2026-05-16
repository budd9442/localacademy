import { getDb } from './schema'

// ─── Course Queries ──────────────────────────────────────────────────────────

export function getAllCourses() {
  const db = getDb()
  return db
    .prepare(
      `
    SELECT c.*,
      COUNT(DISTINCT l.id) as total_lectures_count,
      COALESCE(SUM(CASE WHEN p.completed = 1 THEN 1 ELSE 0 END), 0) as completed_lectures,
      MAX(p.last_watched_at) as last_activity
    FROM courses c
    LEFT JOIN lectures l ON l.course_id = c.id
    LEFT JOIN progress p ON p.lecture_id = l.id
    WHERE c.is_archived = 0
    GROUP BY c.id
    ORDER BY last_activity DESC NULLS LAST, c.created_at DESC
  `
    )
    .all()
}

export function getCourseById(id: number) {
  return getDb().prepare('SELECT * FROM courses WHERE id = ?').get(id)
}

export function upsertCourse(data: {
  title: string
  folder_path: string
  thumbnail_path?: string
  description?: string
  ai_summary?: string
  difficulty?: string
  category?: string
  total_lectures?: number
  total_duration_seconds?: number
}) {
  const db = getDb()
  const params = {
    thumbnail_path: null,
    description: null,
    ai_summary: null,
    difficulty: 'Intermediate',
    category: 'General',
    total_lectures: 0,
    total_duration_seconds: 0,
    ...data
  }
  return db
    .prepare(
      `
    INSERT INTO courses (title, folder_path, thumbnail_path, description, ai_summary, difficulty, category, total_lectures, total_duration_seconds)
    VALUES (@title, @folder_path, @thumbnail_path, @description, @ai_summary, @difficulty, @category, @total_lectures, @total_duration_seconds)
    ON CONFLICT(folder_path) DO UPDATE SET
      title = excluded.title,
      thumbnail_path = COALESCE(excluded.thumbnail_path, thumbnail_path),
      description = COALESCE(excluded.description, description),
      ai_summary = COALESCE(excluded.ai_summary, ai_summary),
      difficulty = COALESCE(excluded.difficulty, difficulty),
      category = COALESCE(excluded.category, category),
      total_lectures = excluded.total_lectures,
      total_duration_seconds = excluded.total_duration_seconds
    RETURNING id
  `
    )
    .get(params) as { id: number }
}

export function updateCourseAccess(courseId: number) {
  getDb()
    .prepare('UPDATE courses SET last_accessed_at = strftime(\'%s\',\'now\') WHERE id = ?')
    .run(courseId)
}

export function archiveCourse(id: number) {
  getDb().prepare('UPDATE courses SET is_archived = 1 WHERE id = ?').run(id)
}

export function deleteCourse(id: number) {
  getDb().prepare('DELETE FROM courses WHERE id = ?').run(id)
}

export function updateCourse(id: number, data: { title: string; description?: string }) {
  getDb()
    .prepare('UPDATE courses SET title = ?, description = ? WHERE id = ?')
    .run(data.title, data.description || '', id)
}

// ─── Section Queries ─────────────────────────────────────────────────────────

export function getSectionsByCourse(courseId: number) {
  return getDb()
    .prepare(
      `
    SELECT s.*,
      COUNT(l.id) as lecture_count,
      COALESCE(SUM(CASE WHEN p.completed = 1 THEN 1 ELSE 0 END), 0) as completed_count,
      COALESCE(SUM(l.duration_seconds), 0) as total_duration
    FROM sections s
    LEFT JOIN lectures l ON l.section_id = s.id
    LEFT JOIN progress p ON p.lecture_id = l.id
    WHERE s.course_id = ?
    GROUP BY s.id
    ORDER BY s.order_index ASC
  `
    )
    .all(courseId)
}

export function insertSection(data: {
  course_id: number
  title: string
  order_index: number
  description?: string
}) {
  const params = {
    description: null,
    ...data
  }
  return getDb()
    .prepare(
      'INSERT INTO sections (course_id, title, order_index, description) VALUES (@course_id, @title, @order_index, @description) RETURNING id'
    )
    .get(params) as { id: number }
}

export function clearSectionsForCourse(courseId: number) {
  getDb().prepare('DELETE FROM sections WHERE course_id = ?').run(courseId)
}

export function updateSection(id: number, title: string) {
  getDb().prepare('UPDATE sections SET title = ? WHERE id = ?').run(title, id)
}

// ─── Lecture Queries ─────────────────────────────────────────────────────────

export function getLecturesBySection(sectionId: number) {
  return getDb()
    .prepare(
      `
    SELECT l.*, p.watched_seconds, p.completed, p.last_watched_at
    FROM lectures l
    LEFT JOIN progress p ON p.lecture_id = l.id
    WHERE l.section_id = ?
    ORDER BY l.order_index ASC
  `
    )
    .all(sectionId)
}

export function getLecturesByCourse(courseId: number) {
  return getDb()
    .prepare(
      `
    SELECT l.*, p.watched_seconds, p.completed, p.last_watched_at,
           s.title as section_title, s.order_index as section_order
    FROM lectures l
    LEFT JOIN progress p ON p.lecture_id = l.id
    LEFT JOIN sections s ON s.id = l.section_id
    WHERE l.course_id = ?
    ORDER BY s.order_index ASC, l.order_index ASC
  `
    )
    .all(courseId)
}

export function getLectureById(id: number) {
  return getDb()
    .prepare(
      `
    SELECT l.*, p.watched_seconds, p.completed, p.last_watched_at
    FROM lectures l
    LEFT JOIN progress p ON p.lecture_id = l.id
    WHERE l.id = ?
  `
    )
    .get(id)
}

export function insertLecture(data: {
  section_id: number
  course_id: number
  title: string
  file_path: string
  file_type?: string
  duration_seconds?: number
  order_index: number
  subtitle_path?: string
  resources_json?: string
}) {
  const params = {
    file_type: 'video',
    duration_seconds: 0,
    subtitle_path: null,
    resources_json: '[]',
    ...data
  }
  return getDb()
    .prepare(
      `
    INSERT INTO lectures (section_id, course_id, title, file_path, file_type, duration_seconds, order_index, subtitle_path, resources_json)
    VALUES (@section_id, @course_id, @title, @file_path, @file_type, @duration_seconds, @order_index, @subtitle_path, @resources_json)
    ON CONFLICT DO NOTHING
    RETURNING id
  `
    )
    .get(params) as { id: number } | undefined
}

export function updateLectureSubtitle(lectureId: number, subtitlePath: string) {
  getDb().prepare('UPDATE lectures SET subtitle_path = ? WHERE id = ?').run(subtitlePath, lectureId)
}

export function updateLectureTitle(id: number, title: string) {
  getDb().prepare('UPDATE lectures SET title = ? WHERE id = ?').run(title, id)
}

// ─── Progress Queries ─────────────────────────────────────────────────────────

export function upsertProgress(data: {
  lecture_id: number
  watched_seconds: number
  total_seconds: number
  completed: boolean
}) {
  const db = getDb()
  db.prepare(
    `
    INSERT INTO progress (lecture_id, watched_seconds, total_seconds, completed, last_watched_at)
    VALUES (@lecture_id, @watched_seconds, @total_seconds, @completed, strftime('%s','now'))
    ON CONFLICT(lecture_id) DO UPDATE SET
      watched_seconds = @watched_seconds,
      total_seconds = @total_seconds,
      completed = CASE WHEN excluded.completed = 1 AND progress.completed = 0
                       THEN 1 ELSE progress.completed END,
      completion_count = CASE WHEN excluded.completed = 1 AND progress.completed = 0
                              THEN progress.completion_count + 1 ELSE progress.completion_count END,
      last_watched_at = strftime('%s','now')
  `
  ).run({ ...data, completed: data.completed ? 1 : 0 })

  // Update daily activity
  const today = new Date().toISOString().split('T')[0]
  db.prepare(
    `
    INSERT INTO daily_activity (date, watch_seconds) VALUES (?, 5)
    ON CONFLICT(date) DO UPDATE SET watch_seconds = watch_seconds + 5
  `
  ).run(today)
}

export function markLectureComplete(lectureId: number) {
  const today = new Date().toISOString().split('T')[0]
  const db = getDb()
  db.prepare(
    `
    INSERT INTO progress (lecture_id, completed, last_watched_at)
    VALUES (?, 1, strftime('%s','now'))
    ON CONFLICT(lecture_id) DO UPDATE SET
      completed = 1,
      completion_count = completion_count + 1,
      last_watched_at = strftime('%s','now')
  `
  ).run(lectureId)
  db.prepare(
    `
    INSERT INTO daily_activity (date, lectures_completed) VALUES (?, 1)
    ON CONFLICT(date) DO UPDATE SET lectures_completed = lectures_completed + 1
  `
  ).run(today)
}

export function getCourseProgress(courseId: number) {
  return getDb()
    .prepare(
      `
    SELECT
      COUNT(l.id) as total,
      COALESCE(SUM(CASE WHEN p.completed = 1 THEN 1 ELSE 0 END), 0) as completed,
      COALESCE(SUM(p.watched_seconds), 0) as watched_seconds,
      COALESCE(SUM(l.duration_seconds), 0) as total_seconds
    FROM lectures l
    LEFT JOIN progress p ON p.lecture_id = l.id
    WHERE l.course_id = ?
  `
    )
    .get(courseId) as {
    total: number
    completed: number
    watched_seconds: number
    total_seconds: number
  }
}

export function getLastWatchedLecture(courseId: number) {
  return getDb()
    .prepare(
      `
    SELECT l.*, p.watched_seconds, p.completed
    FROM lectures l
    JOIN progress p ON p.lecture_id = l.id
    WHERE l.course_id = ? AND p.completed = 0 AND p.watched_seconds > 0
    ORDER BY p.last_watched_at DESC
    LIMIT 1
  `
    )
    .get(courseId)
}

// ─── Notes Queries ────────────────────────────────────────────────────────────

export function getNotesByLecture(lectureId: number) {
  return getDb()
    .prepare('SELECT * FROM notes WHERE lecture_id = ? ORDER BY timestamp_seconds ASC')
    .all(lectureId)
}

export function getAllNotes(courseId?: number) {
  if (courseId) {
    return getDb()
      .prepare(
        `
      SELECT n.*, l.title as lecture_title, c.title as course_title
      FROM notes n
      JOIN lectures l ON l.id = n.lecture_id
      JOIN courses c ON c.id = n.course_id
      WHERE n.course_id = ?
      ORDER BY n.created_at DESC
    `
      )
      .all(courseId)
  }
  return getDb()
    .prepare(
      `
    SELECT n.*, l.title as lecture_title, c.title as course_title
    FROM notes n
    JOIN lectures l ON l.id = n.lecture_id
    JOIN courses c ON c.id = n.course_id
    ORDER BY n.created_at DESC
  `
    )
    .all()
}

export function insertNote(data: {
  lecture_id: number
  course_id: number
  timestamp_seconds: number
  content: string
}) {
  return getDb()
    .prepare(
      'INSERT INTO notes (lecture_id, course_id, timestamp_seconds, content) VALUES (@lecture_id, @course_id, @timestamp_seconds, @content) RETURNING id'
    )
    .get(data) as { id: number }
}

export function updateNote(id: number, content: string) {
  getDb()
    .prepare('UPDATE notes SET content = ?, updated_at = strftime(\'%s\',\'now\') WHERE id = ?')
    .run(content, id)
}

export function deleteNote(id: number) {
  getDb().prepare('DELETE FROM notes WHERE id = ?').run(id)
}

// ─── Bookmarks ────────────────────────────────────────────────────────────────

export function getBookmarksByLecture(lectureId: number) {
  return getDb()
    .prepare('SELECT * FROM bookmarks WHERE lecture_id = ? ORDER BY timestamp_seconds ASC')
    .all(lectureId)
}

export function insertBookmark(data: {
  lecture_id: number
  timestamp_seconds: number
  label?: string
}) {
  return getDb()
    .prepare(
      'INSERT INTO bookmarks (lecture_id, timestamp_seconds, label) VALUES (@lecture_id, @timestamp_seconds, @label) RETURNING id'
    )
    .get(data) as { id: number }
}

export function deleteBookmark(id: number) {
  getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id)
}

// ─── Quiz Queries ─────────────────────────────────────────────────────────────

export function getQuizByCourse(courseId: number) {
  return getDb()
    .prepare(
      'SELECT * FROM quiz_questions WHERE course_id = ? ORDER BY RANDOM() LIMIT 10'
    )
    .all(courseId)
}

export function insertQuizQuestion(data: {
  section_id?: number
  course_id: number
  question: string
  options_json: string
  answer_index: number
  explanation?: string
}) {
  getDb()
    .prepare(
      `INSERT INTO quiz_questions (section_id, course_id, question, options_json, answer_index, explanation)
     VALUES (@section_id, @course_id, @question, @options_json, @answer_index, @explanation)`
    )
    .run(data)
}

export function recordQuizAttempt(questionId: number, selectedIndex: number, isCorrect: boolean) {
  getDb()
    .prepare(
      'INSERT INTO quiz_attempts (question_id, selected_index, is_correct) VALUES (?, ?, ?)'
    )
    .run(questionId, selectedIndex, isCorrect ? 1 : 0)
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  return row?.value ?? null
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value)
}

// ─── Stats ───────────────────────────────────────────────────────────────────

export function getDailyActivity(days = 365) {
  return getDb()
    .prepare(
      `
    SELECT date, watch_seconds, lectures_completed
    FROM daily_activity
    ORDER BY date DESC
    LIMIT ?
  `
    )
    .all(days)
}

export function getOverallStats() {
  const db = getDb()
  const totalWatched = db
    .prepare('SELECT COALESCE(SUM(watch_seconds), 0) as total FROM daily_activity')
    .get() as { total: number }
  const completedCourses = db
    .prepare(
      `
    SELECT COUNT(*) as count FROM courses c
    WHERE (SELECT COUNT(*) FROM lectures WHERE course_id = c.id) > 0
    AND (SELECT COUNT(*) FROM lectures l LEFT JOIN progress p ON p.lecture_id = l.id
         WHERE l.course_id = c.id AND (p.completed IS NULL OR p.completed = 0)) = 0
  `
    )
    .get() as { count: number }

  // Calculate streak
  const activities = db
    .prepare(
      `
    SELECT date FROM daily_activity WHERE watch_seconds > 60 ORDER BY date DESC
  `
    )
    .all() as { date: string }[]

  let streak = 0
  const today = new Date()
  for (let i = 0; i < activities.length; i++) {
    const actDate = new Date(activities[i].date)
    const diff = Math.floor((today.getTime() - actDate.getTime()) / 86400000)
    if (diff === i || (i === 0 && diff === 1)) {
      streak++
    } else break
  }

  return {
    totalWatchSeconds: totalWatched.total,
    completedCourses: completedCourses.count,
    streak
  }
}
