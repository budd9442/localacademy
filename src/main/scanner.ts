import { readdirSync, statSync, existsSync } from 'fs'
import { join, extname, basename, dirname } from 'path'

export const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v', '.flv', '.wmv', '.ts', '.m2ts'])
export const SUBTITLE_EXTS = new Set(['.srt', '.vtt', '.ass', '.ssa', '.sub'])
export const RESOURCE_EXTS = new Set(['.pdf', '.pptx', '.ppt', '.docx', '.doc', '.zip', '.xlsx', '.txt', '.md'])

export interface ScannedFile {
  name: string
  path: string
  ext: string
  type: 'video' | 'subtitle' | 'resource' | 'other'
  size: number
}

export interface ScannedFolder {
  name: string
  path: string
  files: ScannedFile[]
  subfolders: ScannedFolder[]
  depth: number
}

export function scanFolder(folderPath: string, maxDepth = 4, depth = 0): ScannedFolder | null {
  if (!existsSync(folderPath)) return null
  if (depth > maxDepth) return null

  let entries
  try {
    entries = readdirSync(folderPath, { withFileTypes: true })
  } catch {
    return null
  }

  const files: ScannedFile[] = []
  const subfolders: ScannedFolder[] = []

  for (const entry of entries) {
    const fullPath = join(folderPath, entry.name)

    if (entry.isDirectory()) {
      // Skip hidden and system folders
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '$RECYCLE.BIN') continue
      const sub = scanFolder(fullPath, maxDepth, depth + 1)
      if (sub) subfolders.push(sub)
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase()
      let type: ScannedFile['type'] = 'other'
      if (VIDEO_EXTS.has(ext)) type = 'video'
      else if (SUBTITLE_EXTS.has(ext)) type = 'subtitle'
      else if (RESOURCE_EXTS.has(ext)) type = 'resource'

      if (type !== 'other') {
        let size = 0
        try { size = statSync(fullPath).size } catch { /* ignore */ }
        files.push({ name: entry.name, path: fullPath, ext, type, size })
      }
    }
  }

  // Sort: numbered files first, then alphabetical
  files.sort((a, b) => {
    const numA = extractLeadingNumber(a.name)
    const numB = extractLeadingNumber(b.name)
    if (numA !== null && numB !== null) return numA - numB
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })

  subfolders.sort((a, b) => {
    const numA = extractLeadingNumber(a.name)
    const numB = extractLeadingNumber(b.name)
    if (numA !== null && numB !== null) return numA - numB
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })

  return {
    name: basename(folderPath),
    path: folderPath,
    files,
    subfolders,
    depth
  }
}

function extractLeadingNumber(name: string): number | null {
  const match = name.match(/^(\d+)/)
  return match ? parseInt(match[1], 10) : null
}

export function findSubtitleForVideo(videoPath: string): string | null {
  const dir = dirname(videoPath)
  const base = basename(videoPath, extname(videoPath))

  // Priority order for subtitle file lookup
  const searchPaths = [
    // Same folder, exact match
    ...Array.from(SUBTITLE_EXTS).map((ext) => join(dir, `${base}${ext}`)),
    // Language variants: en, english
    ...Array.from(SUBTITLE_EXTS).flatMap((ext) => [
      join(dir, `${base}.en${ext}`),
      join(dir, `${base}.english${ext}`),
    ]),
    // Subtitle subdirectories
    ...Array.from(SUBTITLE_EXTS).flatMap((ext) => [
      join(dir, 'Subtitles', `${base}${ext}`),
      join(dir, 'Subs', `${base}${ext}`),
      join(dir, 'CC', `${base}${ext}`),
      join(dir, 'subtitles', `${base}${ext}`),
      join(dir, 'subs', `${base}${ext}`),
    ]),
  ]

  for (const p of searchPaths) {
    if (existsSync(p)) return p
  }

  // Fuzzy: any subtitle in same folder with similar name
  try {
    const allFiles = readdirSync(dir)
    const subtitleFiles = allFiles.filter((f) => SUBTITLE_EXTS.has(extname(f).toLowerCase()))
    const lowerBase = base.toLowerCase()
    for (const sf of subtitleFiles) {
      const sfBase = basename(sf, extname(sf)).toLowerCase()
      if (sfBase.includes(lowerBase) || lowerBase.includes(sfBase)) {
        return join(dir, sf)
      }
    }
  } catch { /* ignore */ }

  return null
}

export function getFlatVideoList(folder: ScannedFolder): ScannedFile[] {
  const videos: ScannedFile[] = []

  function traverse(f: ScannedFolder) {
    for (const file of f.files) {
      if (file.type === 'video') videos.push(file)
    }
    for (const sub of f.subfolders) traverse(sub)
  }

  traverse(folder)
  return videos
}

export function folderToSimpleTree(folder: ScannedFolder, parentPath = ''): string[] {
  const currentPath = parentPath ? `${parentPath}/${folder.name}` : folder.name
  let files: string[] = []

  // Add videos in this folder
  for (const f of folder.files) {
    if (f.type === 'video') {
      files.push(`${currentPath}/${f.name}`)
    }
  }

  // Add videos in subfolders
  for (const sub of folder.subfolders) {
    files = files.concat(folderToSimpleTree(sub, currentPath))
  }

  return files
}
