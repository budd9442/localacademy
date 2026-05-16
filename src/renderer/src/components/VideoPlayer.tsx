import {
  useRef, useEffect, useCallback, useState, memo
} from 'react'
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize,
  SkipForward, SkipBack, Subtitles, Bookmark,
  ChevronLeft, ChevronRight, Settings2, Tv2
} from 'lucide-react'
import { usePlayerStore } from '../stores/playerStore'
import type { Lecture } from '../types'

// SRT → VTT converter (in-memory)
function srtToVtt(srt: string): string {
  return 'WEBVTT\n\n' + srt
    .replace(/\r\n/g, '\n')
    .replace(/(\d+:\d+:\d+),(\d+)/g, '$1.$2')
    .trim()
}

interface VideoPlayerProps {
  lecture: Lecture
  onNext?: () => void
  onPrev?: () => void
  onComplete?: (lectureId: number) => void
}

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const COMPLETION_THRESHOLD = 0.8
const SAVE_INTERVAL_MS = 5000

export const VideoPlayer = memo(({ lecture, onNext, onPrev, onComplete }: VideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const subtitleBlobUrl = useRef<string | null>(null)
  const hasMarkedComplete = useRef(false)
  const lastResumedId = useRef<number | null>(null)
  const [showRates, setShowRates] = useState(false)
  const [currentSubtitle, setCurrentSubtitle] = useState('')
  const [isDragging, _setIsDragging] = useState(false)
  const [buffered, setBuffered] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  const {
    isPlaying, currentTime, duration, volume, isMuted,
    playbackRate, isFullscreen, isTheaterMode, showControls,
    subtitlesEnabled, subtitleContent, autoPlay,
    setPlaying, setCurrentTime, setDuration, setVolume,
    toggleMute, setPlaybackRate, setShowControls,
    toggleSubtitles, setSubtitleContent, toggleTheaterMode,
  } = usePlayerStore()

  // ── Load video URL and set SRC manually ─────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    window.api.video.getUrl(lecture.file_path).then((url) => {
      if (url && video.src !== url) {
        // Stop current video immediately to release resources
        video.pause()
        video.removeAttribute('src')
        video.load()
        
        setIsLoading(true)
        video.src = url
        lastResumedId.current = null // Allow resume for this new video
      }
    })
  }, [lecture.file_path])

  // ── Load subtitles ──────────────────────────────────────────────────────────
  useEffect(() => {
    setSubtitleContent(null)
    setCurrentSubtitle('')

    if (!lecture.subtitle_path) return

    window.api.subtitle.readFile(lecture.subtitle_path).then((content) => {
      if (!content) return
      // Convert SRT to VTT if needed
      const vttContent = lecture.subtitle_path!.toLowerCase().endsWith('.srt')
        ? srtToVtt(content)
        : content
      setSubtitleContent(vttContent)
    })
  }, [lecture.subtitle_path, lecture.id])

  // ── Attach subtitle blob to video ───────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current
    if (!video || !subtitleContent) return

    // Clean previous blob
    if (subtitleBlobUrl.current) URL.revokeObjectURL(subtitleBlobUrl.current)

    const blob = new Blob([subtitleContent], { type: 'text/vtt' })
    const url = URL.createObjectURL(blob)
    subtitleBlobUrl.current = url

    // Remove old tracks
    while (video.textTracks.length > 0) {
      const track = video.textTracks[0]
      if (track.mode !== undefined) track.mode = 'disabled'
    }
    Array.from(video.querySelectorAll('track')).forEach((t) => t.remove())

    const trackEl = document.createElement('track')
    trackEl.kind = 'subtitles'
    trackEl.label = 'Subtitles'
    trackEl.src = url
    trackEl.default = true
    video.appendChild(trackEl)

    // Watch for cue changes to drive our custom subtitle display
    const handleCueChange = () => {
      const track = video.textTracks[0]
      if (!track || !track.activeCues || track.activeCues.length === 0) {
        setCurrentSubtitle('')
        return
      }
      const cue = track.activeCues[0] as VTTCue
      setCurrentSubtitle(cue.text.replace(/<[^>]+>/g, ''))
    }

    video.textTracks[0]?.addEventListener('cuechange', handleCueChange)

    return () => {
      video.textTracks[0]?.removeEventListener('cuechange', handleCueChange)
    }
  }, [subtitleContent])

  // ── Sync video state ─────────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.volume = isMuted ? 0 : volume
    video.playbackRate = playbackRate
  }, [volume, isMuted, playbackRate])

  // Reset completion flag when lecture changes
  useEffect(() => {
    hasMarkedComplete.current = false
  }, [lecture.id])

  // ── Auto-hide controls ───────────────────────────────────────────────────────
  const resetControlsTimer = useCallback(() => {
    setShowControls(true)
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current)
    controlsTimerRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false)
    }, 3000)
  }, [isPlaying])

  // ── Progress saving ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (saveTimerRef.current) clearInterval(saveTimerRef.current)

    saveTimerRef.current = setInterval(() => {
      const video = videoRef.current
      if (!video || video.paused || video.duration === 0) return
      const watched = Math.floor(video.currentTime)
      const total = Math.floor(video.duration)
      const completed = video.currentTime / video.duration >= COMPLETION_THRESHOLD

      window.api.progress.upsert({
        lecture_id: lecture.id,
        watched_seconds: watched,
        total_seconds: total,
        completed,
      })

      if (completed && !hasMarkedComplete.current) {
        hasMarkedComplete.current = true
        onComplete?.(lecture.id)
      }
    }, SAVE_INTERVAL_MS)

    return () => { if (saveTimerRef.current) clearInterval(saveTimerRef.current) }
  }, [lecture.id, onComplete])

  // ── Keyboard shortcuts ───────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't intercept when typing in inputs
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return

      const video = videoRef.current
      if (!video) return

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault()
          video.paused ? video.play() : video.pause()
          break
        case 'ArrowRight':
          video.currentTime = Math.min(video.currentTime + (e.shiftKey ? 30 : 10), video.duration)
          resetControlsTimer()
          break
        case 'ArrowLeft':
          video.currentTime = Math.max(video.currentTime - (e.shiftKey ? 30 : 10), 0)
          resetControlsTimer()
          break
        case 'ArrowUp':
          e.preventDefault()
          setVolume(Math.min(volume + 0.1, 1))
          break
        case 'ArrowDown':
          e.preventDefault()
          setVolume(Math.max(volume - 0.1, 0))
          break
        case 'f':
          handleFullscreen()
          break
        case 'c':
          toggleSubtitles()
          break
        case 'n':
          onNext?.()
          break
        case 't':
          toggleTheaterMode()
          break
        case 'm':
          toggleMute()
          break
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [volume, isPlaying, onNext, resetControlsTimer])

  // ── Video event handlers ──────────────────────────────────────────────────────
  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
    window.api.lectures.updateDuration(lecture.id, video.duration)
    
    // Resume from last watched - ONLY ONCE PER LECTURE
    if (lastResumedId.current !== lecture.id) {
      if (lecture.watched_seconds) {
        video.currentTime = lecture.watched_seconds
      }
      lastResumedId.current = lecture.id

      if (autoPlay) {
        video.play().catch(() => {})
      }
    }
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current
    if (!video || isDragging) return
    setCurrentTime(video.currentTime)

    // Update buffered
    if (video.buffered.length > 0) {
      setBuffered((video.buffered.end(video.buffered.length - 1) / video.duration) * 100)
    }
  }

  const handleEnded = () => {
    setPlaying(false)
    if (!hasMarkedComplete.current) {
      hasMarkedComplete.current = true
      window.api.progress.markComplete(lecture.id)
      onComplete?.(lecture.id)
    }
    if (autoPlay) setTimeout(() => onNext?.(), 1500)
  }

  const handlePlay = () => setPlaying(true)
  const handlePause = () => setPlaying(false)

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play().catch(e => console.error('[LocalAcademy] Play failed:', e))
    } else {
      video.pause()
    }
    resetControlsTimer()
  }

  // ── Seek bar ────────────────────────────────────────────────────────────────
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current
    if (!video) return
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = (e.clientX - rect.left) / rect.width
    video.currentTime = pct * duration
    setCurrentTime(video.currentTime)
  }

  // ── Fullscreen ───────────────────────────────────────────────────────────────
  const handleFullscreen = () => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) {
      document.exitFullscreen()
    } else {
      el.requestFullscreen()
    }
  }

  useEffect(() => {
    const handler = () => {
      usePlayerStore.getState().toggleFullscreen()
    }
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  // ── Bookmark ──────────────────────────────────────────────────────────────────
  const addBookmark = () => {
    window.api.bookmarks.insert({
      lecture_id: lecture.id,
      timestamp_seconds: currentTime,
      label: formatTime(currentTime),
    })
  }

  // ── Format time ──────────────────────────────────────────────────────────────
  const formatTime = (s: number) => {
    if (!isFinite(s)) return '0:00'
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = Math.floor(s % 60)
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    return `${m}:${String(sec).padStart(2, '0')}`
  }

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div
      ref={containerRef}
      className={`player-container ${isTheaterMode ? 'theater' : ''}`}
      onMouseMove={resetControlsTimer}
      onMouseLeave={() => { if (isPlaying) setShowControls(false) }}
      style={{ background: '#000', cursor: showControls ? 'default' : 'none' }}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        className="player-video"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => setIsLoading(false)}
        onCanPlay={() => setIsLoading(false)}
        onEnded={handleEnded}
        onPlay={handlePlay}
        onPause={handlePause}
        onClick={togglePlay}
        playsInline
        preload="auto"
      />

      {/* Loading Overlay */}
      {isLoading && (
        <div style={{
          position: 'absolute', inset: 0, 
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)',
          zIndex: 5
        }}>
          <div className="spinner-loader" />
        </div>
      )}

      {/* Custom subtitle display */}
      {subtitlesEnabled && currentSubtitle && (
        <div className="subtitle-display">
          <span className="subtitle-text">{currentSubtitle}</span>
        </div>
      )}

      {/* Controls overlay */}
      <div className={`player-controls-overlay ${showControls ? '' : 'hidden'}`}>

        {/* Seek bar */}
        <div className="seek-bar-container" onClick={handleSeek}>
          <div className="seek-bar-track">
            <div className="seek-bar-buffered" style={{ width: `${buffered}%` }} />
            <div className="seek-bar-played" style={{ width: `${progressPct}%` }} />
            <div className="seek-bar-thumb" style={{ left: `${progressPct}%` }} />
          </div>
        </div>

        {/* Controls row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
          {/* Left controls */}
          <button className="btn-icon" style={{ color: 'white' }} onClick={() => { videoRef.current!.currentTime -= 10 }} data-tooltip="Back 10s (←)">
            <SkipBack size={18} />
          </button>

          <button className="btn-icon" style={{ color: 'white', transform: 'scale(1.2)' }} onClick={togglePlay} data-tooltip={isPlaying ? 'Pause (Space)' : 'Play (Space)'}>
            {isPlaying ? <Pause size={22} fill="white" /> : <Play size={22} fill="white" />}
          </button>

          <button className="btn-icon" style={{ color: 'white' }} onClick={() => { videoRef.current!.currentTime += 10 }} data-tooltip="Forward 10s (→)">
            <SkipForward size={18} />
          </button>

          {onPrev && (
            <button className="btn-icon" style={{ color: 'rgba(255,255,255,0.7)' }} onClick={onPrev} data-tooltip="Previous lecture">
              <ChevronLeft size={16} />
            </button>
          )}
          {onNext && (
            <button className="btn-icon" style={{ color: 'rgba(255,255,255,0.7)' }} onClick={onNext} data-tooltip="Next lecture (N)">
              <ChevronRight size={16} />
            </button>
          )}

          {/* Volume */}
          <button className="btn-icon" style={{ color: 'white' }} onClick={toggleMute}>
            {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range" min={0} max={1} step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="volume-slider"
          />

          {/* Time */}
          <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: 500, marginLeft: 4, whiteSpace: 'nowrap' }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <div style={{ flex: 1 }} />

          {/* Right controls */}
          <button className="btn-icon" style={{ color: 'white' }} onClick={addBookmark} data-tooltip="Add bookmark">
            <Bookmark size={15} />
          </button>

          {/* Subtitles */}
          <button
            className="btn-icon"
            style={{ color: subtitlesEnabled ? 'var(--accent)' : 'rgba(255,255,255,0.5)' }}
            onClick={toggleSubtitles}
            data-tooltip="Toggle subtitles (C)"
          >
            <Subtitles size={16} />
          </button>

          {/* Playback rate */}
          <div style={{ position: 'relative' }}>
            <button
              className="btn-icon"
              style={{ color: 'white', fontSize: 12, fontWeight: 600, width: 'auto', padding: '4px 8px' }}
              onClick={() => setShowRates(!showRates)}
              data-tooltip="Playback speed"
            >
              <Settings2 size={14} />
              {playbackRate}x
            </button>
            {showRates && (
              <div style={{
                position: 'absolute', bottom: '100%', right: 0, marginBottom: 6,
                background: 'rgba(15,15,25,0.95)', border: '1px solid var(--border)',
                borderRadius: 8, padding: 4, minWidth: 80,
                boxShadow: 'var(--shadow-lg)'
              }}>
                {RATES.map((r) => (
                  <button
                    key={r}
                    onClick={() => { setPlaybackRate(r); setShowRates(false) }}
                    style={{
                      display: 'block', width: '100%', padding: '6px 12px',
                      background: r === playbackRate ? 'var(--accent-muted)' : 'none',
                      color: r === playbackRate ? 'var(--accent)' : 'white',
                      border: 'none', cursor: 'pointer', borderRadius: 4,
                      fontSize: 13, fontWeight: 500, textAlign: 'left'
                    }}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Theater mode */}
          <button className="btn-icon" style={{ color: 'white' }} onClick={toggleTheaterMode} data-tooltip="Theater mode (T)">
            <Tv2 size={16} />
          </button>

          {/* Fullscreen */}
          <button className="btn-icon" style={{ color: 'white' }} onClick={handleFullscreen} data-tooltip="Fullscreen (F)">
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>

      {/* Big play overlay on pause */}
      {!isPlaying && (
        <div
          onClick={togglePlay}
          style={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', pointerEvents: showControls ? 'auto' : 'none'
          }}
        >
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'rgba(164,53,240,0.9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 32px rgba(164,53,240,0.5)',
            animation: 'popIn 0.2s ease'
          }}>
            <Play size={32} fill="white" color="white" style={{ marginLeft: 4 }} />
          </div>
        </div>
      )}
    </div>
  )
})
