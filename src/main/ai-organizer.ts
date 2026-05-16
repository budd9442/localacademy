import axios from 'axios'
import { folderToSimpleTree, ScannedFolder, ScannedFile } from './scanner'
import { getSetting } from './db/queries'

export interface AISection {
  title: string
  description?: string
  lectures: AILecture[]
}

export interface AILecture {
  title: string
  fileId: string
  order: number
}

export interface AICourseStructure {
  course_title: string
  course_description: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  category: string
  sections: AISection[]
}

const XAI_API_URL = 'https://api.x.ai/v1/chat/completions'

async function callGrok(prompt: string, systemPrompt: string): Promise<string> {
  const apiKey = getSetting('xai_api_key')
  if (!apiKey) throw new Error('xAI API key not configured')

  const response = await axios.post(
    XAI_API_URL,
    {
      model: 'grok-4-1-fast-reasoning',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0,
      max_tokens: 8192
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      timeout: 180000
    }
  )

  return response.data.choices[0].message.content
}

export async function organizeCourseWithAI(
  folder: ScannedFolder,
  allVideoFiles: ScannedFile[]
): Promise<AICourseStructure> {
  const paths = folderToSimpleTree(folder)
  const videoListWithIds = allVideoFiles.map((f, i) => `ID_${i}: ${f.name}`).join('\n')

  const systemPrompt = `You are an expert curriculum architect. 
Goal: Map video files to logical Sections.
Rules:
- Include EVERY SINGLE video ID provided.
- Create 10-20 Sections based on the folder paths.
- Return a compact JSON mapping.
- NO MARKDOWN. NO EXPLANATION. ONLY THE JSON.`

  const userPrompt = `Video paths:
${paths.join('\n')}

Video IDs to map:
${videoListWithIds}

Return this EXACT JSON format:
{
  "course_title": "Title",
  "course_description": "Description",
  "difficulty": "Beginner" | "Intermediate" | "Advanced",
  "category": "Category",
  "sections": [
    {
      "title": "Section Title",
      "lecture_ids": ["ID_0", "ID_1", "..."]
    }
  ]
}`

  try {
    const rawText = await callGrok(userPrompt, systemPrompt)
    console.log(`[LocalAcademy] AI Response Length: ${rawText.length} bytes`)
    
    const structure = extractJSON(rawText) as any
    
    // Transform compact structure back to AICourseStructure
    const finalStructure: AICourseStructure = {
      course_title: structure.course_title || cleanTitle(folder.name),
      course_description: structure.course_description || '',
      difficulty: structure.difficulty || 'Intermediate',
      category: structure.category || 'Other',
      sections: (structure.sections || []).map((s: any) => ({
        title: s.title,
        lectures: (s.lecture_ids || []).map((id: string, idx: number) => {
          const fileIdx = parseInt(id.replace('ID_', ''), 10)
          const file = allVideoFiles[fileIdx]
          return {
            title: cleanTitle(file ? file.name.replace(/\.[^/.]+$/, '') : `Lecture ${idx + 1}`),
            fileId: id,
            order: idx + 1
          }
        })
      }))
    }

    // Ensure all videos are included. If AI missed any, add them to a "Miscellaneous" section.
    const includedIds = new Set(finalStructure.sections.flatMap(s => s.lectures.map(l => l.fileId)))
    const missingLectures: AILecture[] = []
    
    allVideoFiles.forEach((f, i) => {
      const id = `ID_${i}`
      if (!includedIds.has(id)) {
        missingLectures.push({
          title: cleanTitle(f.name),
          fileId: id,
          order: missingLectures.length + 1
        })
      }
    })

    if (missingLectures.length > 0) {
      finalStructure.sections.push({
        title: 'More Content',
        lectures: missingLectures
      })
    }

    return finalStructure
  } catch (error) {
    console.error('AI organizer failed, using fallback:', error)
    return buildFallbackStructure(folder, allVideoFiles)
  }
}

function extractJSON(text: string): any {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('No JSON found in response')
  
  const jsonStr = text.substring(start, end + 1)
  try {
    return JSON.parse(jsonStr)
  } catch (e) {
    const fixed = jsonStr
      .replace(/,\s*([\]}])/g, '$1') // Remove trailing commas
      .replace(/([{,]\s*)(\w+):/g, '$1"$2":') // Quote unquoted keys
    return JSON.parse(fixed)
  }
}

export async function generateQuizForSection(
  sectionTitle: string,
  lectureTopics: string[]
): Promise<{ question: string; options: string[]; answerIndex: number; explanation: string }[]> {
  const systemPrompt = `You are an expert quiz generator for educational courses. 
Generate multiple-choice questions that test understanding of the lecture topics.
Return ONLY raw JSON array. No markdown.`

  const userPrompt = `Section: "${sectionTitle}"
Lecture topics covered: ${lectureTopics.join(', ')}

Generate 3 multiple-choice questions. Return JSON array:
[
  {
    "question": "Question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answerIndex": 0,
    "explanation": "Brief explanation why this is correct"
  }
]`

  try {
    const raw = await callGrok(userPrompt, systemPrompt)
    const parsed = extractJSON(raw) as {
      question: string
      options: string[]
      answerIndex: number
      explanation: string
    }[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export async function answerQuestion(
  question: string,
  courseContext: string,
  currentLecture: string
): Promise<string> {
  const systemPrompt = `You are an AI learning assistant for a course on ${courseContext}. 
The student is currently watching: "${currentLecture}".
Answer questions clearly and concisely. Be helpful and educational.`

  try {
    const raw = await callGrok(question, systemPrompt)
    return raw
  } catch {
    return 'I was unable to answer that question. Please check your xAI API key in settings.'
  }
}

export async function summarizeSection(
  sectionTitle: string,
  lectureTopics: string[]
): Promise<string> {
  const systemPrompt = `You are an AI learning assistant. Summarize course sections concisely.`
  const userPrompt = `Summarize the key takeaways from section "${sectionTitle}" which covers: ${lectureTopics.join(', ')}`
  try {
    return await callGrok(userPrompt, systemPrompt)
  } catch {
    return 'Summary unavailable. Please check your xAI API key in settings.'
  }
}

// Fallback when AI is unavailable - Recursive grouping
function buildFallbackStructure(folder: ScannedFolder, allVideoFiles: ScannedFile[]): AICourseStructure {
  const sections: AISection[] = []

  function processFolder(current: ScannedFolder, path: string) {
    const videos = current.files.filter(f => f.type === 'video')
    
    if (videos.length > 0) {
      sections.push({
        title: cleanTitle(path || current.name),
        lectures: videos.map((v, i) => {
          const idx = allVideoFiles.findIndex(f => f.path === v.path)
          return {
            title: cleanTitle(v.name),
            fileId: idx >= 0 ? `ID_${idx}` : `ID_UNKNOWN_${Math.random()}`,
            order: i + 1
          }
        })
      })
    }

    for (const sub of current.subfolders) {
      processFolder(sub, path ? `${path} > ${sub.name}` : sub.name)
    }
  }

  processFolder(folder, '')

  return {
    course_title: cleanTitle(folder.name),
    course_description: `Course content from ${folder.name}`,
    difficulty: 'Intermediate',
    category: 'General',
    sections: sections.filter(s => s.lectures.length > 0)
  }
}

function cleanTitle(name: string): string {
  return name
    .replace(/^\d+[\s._\-]+/, '') // Remove leading numbers
    .replace(/[_\-]+/g, ' ')
    .replace(/\.(mp4|mkv|avi|mov|webm|m4v|flv|wmv|ts|m2ts)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase()) // Title case
}
