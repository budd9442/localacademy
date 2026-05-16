import { create } from 'zustand'
import type { Lecture } from '../types'

interface PlayerState {
  currentLecture: Lecture | null
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  playbackRate: number
  isFullscreen: boolean
  isTheaterMode: boolean
  showControls: boolean
  subtitlesEnabled: boolean
  subtitleContent: string | null
  autoPlay: boolean
  lectureQueue: Lecture[]

  // Actions
  setLecture: (lecture: Lecture, queue?: Lecture[]) => void
  setPlaying: (playing: boolean) => void
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  setPlaybackRate: (rate: number) => void
  toggleFullscreen: () => void
  toggleTheaterMode: () => void
  setShowControls: (show: boolean) => void
  toggleSubtitles: () => void
  setSubtitleContent: (content: string | null) => void
  setAutoPlay: (autoPlay: boolean) => void
  nextLecture: () => Lecture | null
  prevLecture: () => Lecture | null
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentLecture: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,
  playbackRate: 1,
  isFullscreen: false,
  isTheaterMode: false,
  showControls: true,
  subtitlesEnabled: true,
  subtitleContent: null,
  autoPlay: true,
  lectureQueue: [],

  setLecture: (lecture, queue = []) => set({
    currentLecture: lecture,
    currentTime: lecture.watched_seconds ?? 0,
    subtitleContent: null,
    isPlaying: false,
    lectureQueue: queue,
  }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume, isMuted: volume === 0 }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  setPlaybackRate: (playbackRate) => set({ playbackRate }),
  toggleFullscreen: () => set((s) => ({ isFullscreen: !s.isFullscreen })),
  toggleTheaterMode: () => set((s) => ({ isTheaterMode: !s.isTheaterMode })),
  setShowControls: (showControls) => set({ showControls }),
  toggleSubtitles: () => set((s) => ({ subtitlesEnabled: !s.subtitlesEnabled })),
  setSubtitleContent: (subtitleContent) => set({ subtitleContent }),
  setAutoPlay: (autoPlay) => set({ autoPlay }),

  nextLecture: () => {
    const { currentLecture, lectureQueue } = get()
    if (!currentLecture || lectureQueue.length === 0) return null
    const idx = lectureQueue.findIndex((l) => l.id === currentLecture.id)
    return idx >= 0 && idx < lectureQueue.length - 1 ? lectureQueue[idx + 1] : null
  },

  prevLecture: () => {
    const { currentLecture, lectureQueue } = get()
    if (!currentLecture || lectureQueue.length === 0) return null
    const idx = lectureQueue.findIndex((l) => l.id === currentLecture.id)
    return idx > 0 ? lectureQueue[idx - 1] : null
  },
}))
