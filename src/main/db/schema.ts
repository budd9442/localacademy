import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'fs'

let db: Database.Database

export function getDb(): Database.Database {
  if (db) return db

  const userDataPath = app.getPath('userData')
  const dbDir = join(userDataPath, 'localacademy')
  mkdirSync(dbDir, { recursive: true })

  db = new Database(join(dbDir, 'data.db'))
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('foreign_keys = ON')
  db.pragma('cache_size = -32000') // 32MB cache

  runMigrations(db)
  return db
}

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      folder_path TEXT NOT NULL UNIQUE,
      thumbnail_path TEXT,
      description TEXT,
      ai_summary TEXT,
      difficulty TEXT DEFAULT 'Intermediate',
      category TEXT,
      total_lectures INTEGER DEFAULT 0,
      total_duration_seconds INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s','now')),
      last_accessed_at INTEGER,
      is_archived INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS lectures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL DEFAULT 'video',
      duration_seconds INTEGER DEFAULT 0,
      order_index INTEGER NOT NULL,
      subtitle_path TEXT,
      resources_json TEXT DEFAULT '[]',
      thumbnail_path TEXT,
      is_preview INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE UNIQUE,
      watched_seconds INTEGER DEFAULT 0,
      total_seconds INTEGER DEFAULT 0,
      completed INTEGER DEFAULT 0,
      last_watched_at INTEGER DEFAULT (strftime('%s','now')),
      completion_count INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
      course_id INTEGER NOT NULL,
      timestamp_seconds REAL DEFAULT 0,
      content TEXT NOT NULL,
      created_at INTEGER DEFAULT (strftime('%s','now')),
      updated_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
      timestamp_seconds REAL NOT NULL,
      label TEXT DEFAULT '',
      created_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
      course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      answer_index INTEGER NOT NULL,
      explanation TEXT,
      ai_generated INTEGER DEFAULT 1,
      created_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
      selected_index INTEGER NOT NULL,
      is_correct INTEGER NOT NULL,
      attempted_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      watch_seconds INTEGER DEFAULT 0,
      lectures_completed INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_lectures_section ON lectures(section_id);
    CREATE INDEX IF NOT EXISTS idx_lectures_course ON lectures(course_id);
    CREATE INDEX IF NOT EXISTS idx_progress_lecture ON progress(lecture_id);
    CREATE INDEX IF NOT EXISTS idx_notes_lecture ON notes(lecture_id);
    CREATE INDEX IF NOT EXISTS idx_notes_course ON notes(course_id);
    CREATE INDEX IF NOT EXISTS idx_daily_activity_date ON daily_activity(date);
  `)
}
