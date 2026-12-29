'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Minus,
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Scan,
  Sun,
} from 'lucide-react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useWakeLock } from '@/hooks/use-wake-lock'
import { fitBounds, getLayersBounds } from '@/lib/boardGeometry'
import type { KeyRow, LabelContext, LiveProgram, LiveSong } from '@/lib/boardSongs'
import { transposeKeyName } from '@/lib/chordEngine'
import { cancelStageMotion, moveStageTo } from '@/lib/stageMotion'
import type { Song } from '@/types/database'
import { cn } from '@/lib/utils'
import { CanvasBoard } from './LazyBoard'

type DisplayFormat = 'letters' | 'nashville' | 'solfege'

const FORMATS: { id: DisplayFormat; label: string }[] = [
  { id: 'letters', label: 'Litere' },
  { id: 'nashville', label: 'Nashville' },
  { id: 'solfege', label: 'Solfegiu' },
]
const SCROLL_SPEEDS = [0.5, 1, 1.8]

interface LiveStageProps {
  title: string
  program: LiveProgram
  songs: Song[]
  /** The key each row of the program is in */
  rows: KeyRow[]
  /** How chords outside any song read; without it they follow the song on screen */
  loose?: { key: string; steps: number }
  /** The program row to open first, or else the library song */
  initialItemId?: string | null
  initialSongId?: string | null
  transpose: (song: LiveSong | undefined) => number
  onTranspose: (song: LiveSong | undefined, delta: number) => void
  format: DisplayFormat
  onFormatChange: (format: DisplayFormat) => void
  onSongChange?: (song: LiveSong) => void
  onExit: () => void
  exitLabel?: string
  exitOnEscape?: boolean
  emptyState?: React.ReactNode
  /** Extra stage content such as audio cards */
  children?: React.ReactNode
}

export function LiveStage({
  title,
  program,
  songs,
  rows,
  loose,
  initialItemId,
  initialSongId,
  transpose,
  onTranspose,
  format,
  onFormatChange,
  onSongChange,
  onExit,
  exitLabel = 'Ieși din Live',
  exitOnEscape = true,
  emptyState,
  children,
}: LiveStageProps) {
  const {
    liveTheme,
    setLiveTheme,
    liveAutoScroll,
    setLiveAutoScroll,
    liveScrollSpeed,
    setLiveScrollSpeed,
  } = useWorkspaceStore()
  const stageScale = useCanvasStore((s) => s.stageScale)
  const setStageConfig = useCanvasStore((s) => s.setStageConfig)

  const stageRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [index, setIndex] = useState(() => {
    const row = program.songs.findIndex((s) => s.itemId && s.itemId === initialItemId)
    if (row !== -1) return row
    return Math.max(0, program.songs.findIndex((s) => s.songId && s.songId === initialSongId))
  })

  const count = program.songs.length
  const safeIndex = Math.min(index, Math.max(0, count - 1))
  const current = program.songs[safeIndex]
  const previous = program.songs[safeIndex - 1]
  const next = program.songs[safeIndex + 1]
  const isDark = liveTheme === 'dark'
  const isEmpty = program.layers.length === 0

  const { boardKey, boardTranspose, boardDisplayFormat } = useCanvasStore()
  const presentation = useMemo(() => {
    const labels: LabelContext = {
      songs,
      rows,
      activeSongId: (!loose && current?.songId) || null,
      activeItemId: loose ? null : current?.itemId,
      board: loose
        ? { boardKey: loose.key, boardTranspose: loose.steps, boardDisplayFormat: format }
        : { boardKey, boardTranspose, boardDisplayFormat },
    }
    return { layers: program.layers, labels }
  }, [program.layers, songs, rows, loose, current, format, boardKey, boardTranspose, boardDisplayFormat])

  useWakeLock(true)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const sync = () => setViewport({ width: el.clientWidth, height: el.clientHeight })
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The view follows the song. Bounds are read through a ref so transposing never moves the page.
  const programRef = useRef(program)
  programRef.current = program
  const showSong = useCallback(
    (at: number, animate = true) => {
      const { songs: list, layers } = programRef.current
      const target = list[at]?.bounds ?? getLayersBounds(layers)
      if (!target || viewport.width === 0) return
      const compact = viewport.width < 640
      moveStageTo(
        fitBounds(target, {
          viewport,
          inset: compact
            ? { top: 76, right: 8, bottom: 92, left: 8 }
            : { top: 92, right: 40, bottom: 104, left: 40 },
          minScale: 0.45,
          maxScale: 1.7,
          readingScale: 1.25,
        }),
        animate ? 320 : 0
      )
    },
    [viewport]
  )

  const hasFramed = useRef(false)
  useEffect(() => {
    showSong(safeIndex, hasFramed.current)
    if (viewport.width > 0) hasFramed.current = true
  }, [safeIndex, showSong, viewport.width])

  const goTo = useCallback(
    (at: number) => {
      const song = programRef.current.songs[at]
      if (!song) return
      setLiveAutoScroll(false)
      setIndex(at)
      onSongChange?.(song)
    },
    [onSongChange, setLiveAutoScroll]
  )

  const scrollBy = useCallback((dy: number) => {
    const { stagePosition: p, stageScale: scale } = useCanvasStore.getState()
    moveStageTo({ scale, position: { x: p.x, y: p.y - dy } }, 220)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (document.querySelector('[role="dialog"]')) return
      switch (e.key) {
        case 'Escape':
          if (exitOnEscape) onExit()
          break
        // Bluetooth page-turner pedals send either arrows or Page Up / Page Down
        case 'ArrowRight':
        case 'PageDown':
          e.preventDefault()
          // Held down it repeats, and one press is one song
          if (!e.repeat) goTo(safeIndex + 1)
          break
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault()
          if (!e.repeat) goTo(safeIndex - 1)
          break
        case 'ArrowDown':
          e.preventDefault()
          scrollBy(viewport.height * 0.5)
          break
        case 'ArrowUp':
          e.preventDefault()
          scrollBy(-viewport.height * 0.5)
          break
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [exitOnEscape, goTo, onExit, safeIndex, scrollBy, viewport.height])

  // Auto-scroll stops by itself once the end of the song is on screen
  useEffect(() => {
    if (!liveAutoScroll) return
    cancelStageMotion()
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const { stagePosition: pos, stageScale: scale } = useCanvasStore.getState()
      const { songs: list, layers } = programRef.current
      const area = list[safeIndex]?.bounds ?? getLayersBounds(layers)
      if (!area || (area.y + area.height) * scale + pos.y < viewport.height * 0.6) {
        setLiveAutoScroll(false)
        return
      }
      setStageConfig({ position: { x: pos.x, y: pos.y - 28 * liveScrollSpeed * dt } })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [liveAutoScroll, liveScrollSpeed, safeIndex, setLiveAutoScroll, setStageConfig, viewport.height])

  // Zooming keeps the middle of the screen where it is
  const zoomBy = (factor: number) => {
    const { stagePosition: p, stageScale: scale } = useCanvasStore.getState()
    const target = Math.min(3, Math.max(0.25, scale * factor))
    const cx = viewport.width / 2
    const cy = viewport.height / 2
    moveStageTo(
      {
        scale: target,
        position: {
          x: cx - ((cx - p.x) / scale) * target,
          y: cy - ((cy - p.y) / scale) * target,
        },
      },
      160
    )
  }

  const steps = transpose(current)
  const surface = isDark
    ? 'bg-[#232321] border-[#3A3A36] text-[#F2F1EC]'
    : 'bg-[#FDFCFA] border-[#DFDDD5] text-[#1A1A18]'
  const control = cn(
    'inline-flex items-center justify-center rounded-xl transition-colors disabled:opacity-35 disabled:cursor-not-allowed',
    isDark ? 'enabled:hover:bg-white/10' : 'enabled:hover:bg-[#ECE9E2]'
  )
  const selected = isDark ? 'bg-[#F2F1EC] text-[#1A1A18]' : 'bg-[#1F1F1D] text-[#FAF9F6]'
  const divider = <div aria-hidden="true" className="h-6 w-px bg-current opacity-15 shrink-0" />

  return (
    <div
      ref={stageRef}
      className={cn(
        'relative h-full w-full flex-1 overflow-hidden transition-colors duration-300',
        isDark ? 'bg-[#161615]' : 'bg-[#F5F4F0]'
      )}
    >
      <div className="absolute inset-0 z-10">
        <CanvasBoard
          isDarkSurface={isDark}
          presentation={presentation}
        />
      </div>
      {children}

      {isEmpty &&
        (emptyState ?? (
          <div className="absolute inset-0 z-20 flex items-center justify-center px-6">
            <div className={cn('max-w-md rounded-3xl border p-8 text-center', surface)}>
              <Music aria-hidden="true" className="mx-auto mb-3 h-9 w-9 opacity-60" />
              <h2 className="text-lg font-bold">Nu ai încă piese pe această tablă</h2>
              <p className="mt-2 text-sm opacity-80">
                Adaugă piese în program sau așază versuri și acorduri pe tablă, apoi revino în Live.
              </p>
              <button
                type="button"
                onClick={onExit}
                className={cn('mt-5 h-11 rounded-xl px-5 text-sm font-bold', selected)}
              >
                Înapoi la editare
              </button>
            </div>
          </div>
        ))}

      {/* Top bar: where we are, transposition, exit */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-50 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-4">
        <div
          className={cn(
            'pointer-events-auto flex min-h-[52px] min-w-0 items-center gap-3 rounded-2xl border px-3.5 py-2 shadow-lg',
            surface
          )}
        >
          <span
            className={cn(
              'flex shrink-0 items-center gap-1.5 text-xs font-extrabold',
              isDark ? 'text-[#F0907E]' : 'text-[#A33E2F]'
            )}
          >
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current" />
            Live
          </span>
          {divider}
          <div className="min-w-0">
            <p data-testid="live-title" className="truncate text-sm font-bold leading-tight">{current?.title || title}</p>
            <p className="mt-0.5 flex items-center gap-2 text-[13px] leading-tight opacity-90">
              {current?.songKey && (
                <span
                  className={cn('font-bold', isDark ? 'text-[#A9C1D8]' : 'text-[#354659]')}
                >
                  {transposeKeyName(current.songKey, steps)}
                </span>
              )}
              {current?.bpm ? (
                <span className={cn('tabular-nums', isDark ? 'text-[#D9CCA8]' : 'text-[#6B561F]')}>
                  {current.bpm} BPM
                </span>
              ) : null}
              {current && <span className="hidden truncate sm:inline">{title}</span>}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <div
            className={cn(
              'hidden min-h-[52px] items-center gap-2 rounded-2xl border px-2 shadow-lg lg:flex',
              surface
            )}
          >
            <div role="group" aria-label="Transpune piesa" className="flex items-center">
              <button
                type="button"
                aria-label="Coboară cu un semiton"
                onClick={() => onTranspose(current, -1)}
                className={cn(control, 'h-9 w-9')}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span aria-live="polite" className="w-9 text-center text-sm font-bold tabular-nums">
                {steps > 0 ? `+${steps}` : steps}
              </span>
              <button
                type="button"
                aria-label="Urcă cu un semiton"
                onClick={() => onTranspose(current, 1)}
                className={cn(control, 'h-9 w-9')}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {divider}
            <div role="group" aria-label="Notația acordurilor" className="flex items-center gap-0.5">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={format === f.id}
                  onClick={() => onFormatChange(f.id)}
                  className={cn(
                    'h-9 rounded-xl px-3 text-[13px] font-bold transition-colors',
                    format === f.id ? selected : isDark ? 'hover:bg-white/10' : 'hover:bg-[#ECE9E2]'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLiveTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Treci pe fundal deschis' : 'Treci pe fundal închis'}
            title={isDark ? 'Fundal deschis' : 'Fundal închis'}
            className={cn(
              'inline-flex h-[52px] w-[52px] items-center justify-center rounded-2xl border shadow-lg transition-colors',
              surface,
              isDark ? 'hover:bg-[#2E2E2B]' : 'hover:bg-[#F0EDE6]'
            )}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onExit}
            className={cn(
              'inline-flex h-[52px] items-center gap-2 rounded-2xl border px-4 text-sm font-bold shadow-lg transition-colors',
              surface,
              isDark ? 'hover:bg-[#2E2E2B]' : 'hover:bg-[#F0EDE6]'
            )}
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">{exitLabel}</span>
          </button>
        </div>
      </div>

      {/* Bottom bar: the controls used while playing, sized for a finger */}
      {!isEmpty && (
        <div
          className="pointer-events-none absolute inset-x-3 z-50 flex justify-center"
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div
            className={cn(
              'pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl border p-1.5 shadow-xl sm:gap-2',
              surface
            )}
          >
            {count > 1 && (
              <>
                <button
                  type="button"
                  disabled={!previous}
                  onClick={() => goTo(safeIndex - 1)}
                  aria-label={previous ? `Piesa anterioară: ${previous.title}` : 'Prima piesă'}
                  title="Piesa anterioară (←)"
                  className={cn(control, 'h-12 w-12 shrink-0')}
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <span
                  aria-live="polite"
                  className="shrink-0 px-1 text-center text-sm font-bold tabular-nums"
                >
                  <span className="sr-only">{current?.title}, piesa </span>
                  {safeIndex + 1}/{count}
                </span>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => goTo(safeIndex + 1)}
                  aria-label={next ? `Piesa următoare: ${next.title}` : 'Ultima piesă'}
                  title="Piesa următoare (→)"
                  className={cn(control, 'h-12 min-w-12 shrink gap-2 overflow-hidden px-3')}
                >
                  <span className="hidden max-w-[180px] truncate text-[13px] font-semibold md:inline">
                    {next ? next.title : 'Ultima piesă'}
                  </span>
                  <ChevronRight className="h-6 w-6 shrink-0" />
                </button>
                {divider}
              </>
            )}

            <button
              type="button"
              aria-pressed={liveAutoScroll}
              onClick={() => setLiveAutoScroll(!liveAutoScroll)}
              aria-label="Derulare automată"
              className={cn(
                'inline-flex h-12 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] font-bold transition-colors',
                liveAutoScroll ? selected : isDark ? 'hover:bg-white/10' : 'hover:bg-[#ECE9E2]'
              )}
            >
              {liveAutoScroll ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span className="hidden sm:inline">Derulare</span>
            </button>
            {liveAutoScroll && (
              <div role="group" aria-label="Viteza de derulare" className="flex items-center">
                {SCROLL_SPEEDS.map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    aria-pressed={liveScrollSpeed === speed}
                    onClick={() => setLiveScrollSpeed(speed)}
                    className={cn(
                      'h-10 rounded-lg px-2.5 text-[13px] font-bold tabular-nums transition-colors',
                      liveScrollSpeed === speed
                        ? selected
                        : isDark
                          ? 'hover:bg-white/10'
                          : 'hover:bg-[#ECE9E2]'
                    )}
                  >
                    {speed.toLocaleString('ro')}×
                  </button>
                ))}
              </div>
            )}

            <div className="hidden items-center sm:flex">
              {divider}
              <button
                type="button"
                aria-label="Micșorează"
                onClick={() => zoomBy(1 / 1.15)}
                className={cn(control, 'ml-1 h-12 w-11')}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-12 text-center text-[13px] font-bold tabular-nums">
                {Math.round(stageScale * 100)}%
              </span>
              <button
                type="button"
                aria-label="Mărește"
                onClick={() => zoomBy(1.15)}
                className={cn(control, 'h-12 w-11')}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Înapoi la începutul piesei"
              title="Înapoi la începutul piesei"
              onClick={() => {
                setLiveAutoScroll(false)
                showSong(safeIndex)
              }}
              className={cn(control, 'h-12 w-11 shrink-0')}
            >
              <Scan className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
