'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useClickStore } from '@/store/useClickStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { DEFAULT_BOARD_SETLIST, useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { clickLiveScheduler, VisualBeatState } from '@/lib/click/liveScheduler'
import { auditionChordText, soundEngine } from '@/lib/audio/soundEngine'
import { parseChord, transposeKeyName } from '@/lib/chordEngine'
import { useBoardProgram } from '@/hooks/use-board-program'
import { chooseKey } from '@/data/songKey'
import { KEY_CHOICES, keysFrom } from '@/domain/key'
import type { ClickConfig } from '@/lib/click/beatPlan'
import { applySongClick, isClickRunning } from '@/lib/click/songClick'
import { cn } from '@/lib/utils'
import {
  GripVertical,
  ListMusic,
  Minus,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react'

const MAJOR_ROOTS = KEY_CHOICES.slice(0, 12)
const MINOR_ROOTS = KEY_CHOICES.slice(12).map((key) => key.replace('m', ''))
const METERS = ['4/4', '3/4', '6/8', '2/4', '5/4', '7/8'] as const

type PitchMode = 'note' | 'major' | 'minor'

interface DawTransportDockProps {
  boardId: string
  isDarkSurface?: boolean
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export function DawTransportDock({
  boardId,
  isDarkSurface = false,
  containerRef,
}: DawTransportDockProps) {
  const { config, updateConfig, setNumerator } = useClickStore()
  const { boardKey, setBoardMusicSettings } = useCanvasStore()
  const { setClickModalOpen, setSoundPaletteOpen } = useWorkspaceStore()

  const boardSetlist = useBoardSetlistStore((s) => s.byBoard[boardId] || DEFAULT_BOARD_SETLIST)
  const toggleSetlistVisible = useBoardSetlistStore((s) => s.toggleVisible)

  const [isPlaying, setIsPlaying] = useState(isClickRunning)
  const [activeBeat, setActiveBeat] = useState<number>(-1)
  const [pitchMode, setPitchMode] = useState<PitchMode>('major')
  const [isAuditioning, setIsAuditioning] = useState(false)
  const [bpmDraft, setBpmDraft] = useState(String(config.bpm))

  // Draggable offset relative to top-center
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)
  const tapTimesRef = useRef<number[]>([])

  useEffect(() => {
    setBpmDraft(String(config.bpm))
  }, [config.bpm])

  // The click starts from the tempo, meter and key of the song being worked on
  // A row can have its own key and tempo for this program
  // A song whose key is unknown leaves the board's key, which its chords are read in
  const { rows, song, currentRow, keyTarget, program } = useBoardProgram()
  const songKey =
    currentRow?.key ||
    (song?.original_key ? transposeKeyName(song.original_key, song.transpose_steps || 0) : null)
  // Playing the key of the song chosen before would mislead whoever tunes to it
  const isKeyUnknown = !!song && !songKey
  const roots = pitchMode === 'minor' ? MINOR_ROOTS : MAJOR_ROOTS
  const root = roots[parseChord((song ? songKey : boardKey) || 'G')?.rootIndex ?? 7]
  // A song is offered whole keys, so that what is saved is what was read; major and minor alike
  // while its key is unknown
  const known = keysFrom(song?.original_key || '')
  const songKeys = known.length ? known : KEY_CHOICES
  const offered = !song ? roots : songKey && !songKeys.includes(songKey) ? [songKey, ...songKeys] : songKeys
  // Without a chosen song, the metronome attached to the program is meant
  const programClick = song ? null : program?.metronome
  const songTempo = currentRow?.bpm || song?.tempo || programClick?.bpm
  const songMeter = currentRow?.meter || song?.time_signature || programClick?.meter
  useEffect(() => {
    if (!songKey) {
      setPitchMode('major')
      return
    }
    setBoardMusicSettings({ boardKey: songKey })
    setPitchMode(/m$/.test(songKey) ? 'minor' : 'major')
  }, [song?.id, songKey, setBoardMusicSettings])

  // Someone may be playing to a running click, so selecting a layer must not change it. Rows and
  // Live set it themselves. The bar catches up at the stop, unless the click was changed by hand.
  const heldConfig = useRef<ClickConfig | null>(null)
  useEffect(() => {
    if (isClickRunning()) heldConfig.current = useClickStore.getState().config
    else applySongClick({ bpm: songTempo, meter: songMeter })
  }, [song?.id, songTempo, songMeter])
  useEffect(() => {
    if (isPlaying || !heldConfig.current) return
    if (heldConfig.current === useClickStore.getState().config) {
      applySongClick({ bpm: songTempo, meter: songMeter })
    }
    heldConfig.current = null
  }, [isPlaying, songTempo, songMeter])

  // Subscribe to live metronome beat & state
  useEffect(() => {
    const unsub = clickLiveScheduler.subscribe(
      (state: VisualBeatState) => {
        if (state.subIndex === 0) {
          setActiveBeat(state.beat)
        }
      },
      (playing, paused) => {
        setIsPlaying(playing && !paused)
        if (!playing || paused) setActiveBeat(-1)
      }
    )
    return unsub
  }, [])

  // Keep running click live-synced when BPM or meter changes
  useEffect(() => {
    if (isPlaying) {
      clickLiveScheduler.updateConfig({
        ...config,
        lengthMode: 'infinite',
        countInBars: 0,
      })
    }
  }, [config, isPlaying])

  // Pointer drag for moving the DAW bar anywhere on the board
  useEffect(() => {
    if (!isDragging) return
    const onMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return
      const dx = e.clientX - dragStartRef.current.px
      const dy = e.clientY - dragStartRef.current.py
      const bounds = containerRef?.current?.getBoundingClientRect()
      const maxX = bounds ? bounds.width / 2 - 140 : 420
      const maxY = bounds ? bounds.height - 96 : 520
      setOffset({
        x: Math.max(-maxX, Math.min(maxX, dragStartRef.current.ox + dx)),
        y: Math.max(0, Math.min(maxY, dragStartRef.current.oy + dy)),
      })
    }
    const onUp = () => {
      setIsDragging(false)
      dragStartRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [isDragging, containerRef])

  const handleTogglePlay = () => {
    if (isPlaying) {
      clickLiveScheduler.stop()
    } else {
      // DAW instant click: infinite loop, 0 count-in so it fires on the very first click
      clickLiveScheduler.start({
        ...config,
        lengthMode: 'infinite',
        countInBars: 0,
      })
    }
  }

  const applyBpm = (val: number) => {
    const clamped = Math.max(20, Math.min(300, Math.round(val)))
    updateConfig({ bpm: clamped })
    setBpmDraft(String(clamped))
  }

  const handleTapTempo = () => {
    const now = performance.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2400)
    recent.push(now)
    tapTimesRef.current = recent.slice(-5)
    if (recent.length >= 2) {
      const diffs: number[] = []
      for (let i = 1; i < recent.length; i++) diffs.push(recent[i] - recent[i - 1])
      const avgMs = diffs.reduce((a, b) => a + b, 0) / diffs.length
      if (avgMs > 180 && avgMs < 3000) {
        applyBpm(60000 / avgMs)
      }
    }
  }

  const currentMeter = `${config.numerator}/${config.denominator}`
  const handleMeterChange = (meterStr: string) => {
    const [nStr, dStr] = meterStr.split('/')
    const num = parseInt(nStr, 10)
    const den = parseInt(dStr, 10) as 2 | 4 | 8 | 16
    setNumerator(num)
    updateConfig({ denominator: den })
  }

  /** The key of a song is changed in the program; without a song, only the reference pitch */
  const handleKeyChange = (chosen: string) => {
    if (keyTarget) chooseKey(keyTarget, chosen)
    else setBoardMusicSettings({ boardKey: `${chosen}${pitchMode === 'minor' ? 'm' : ''}` })
  }

  const handlePitchModeCycle = () => {
    const next: PitchMode =
      pitchMode === 'major' ? 'minor' : pitchMode === 'minor' ? 'note' : 'major'
    setPitchMode(next)
    if (!song) setBoardMusicSettings({ boardKey: `${root}${next === 'minor' ? 'm' : ''}` })
  }

  const handlePlayPitch = async () => {
    setIsAuditioning(true)
    try {
      if (pitchMode === 'note') {
        await soundEngine.playSingleNote(`${root}4`)
      } else {
        const symbol = pitchMode === 'minor' ? `${root}m` : root
        await auditionChordText(symbol, 4)
      }
    } catch {
      // ignore
    }
    setTimeout(() => setIsAuditioning(false), 680)
  }

  const beatCount = Math.min(8, Math.max(1, config.numerator))

  return (
    <div
      className="absolute top-3.5 left-1/2 z-30 pointer-events-auto select-none max-w-[calc(100%-16px)]"
      style={{
        transform: `translate3d(calc(-50% + ${offset.x}px), ${offset.y}px, 0)`,
      }}
    >
      <div
        className={cn(
          'flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-2xl border backdrop-blur-2xl shadow-lg transition-shadow overflow-x-auto',
          isDragging && 'shadow-2xl ring-2 ring-[#1F1F1D]/25',
          isDarkSurface
            ? 'bg-[#1C1C1A]/94 border-[#2E2E2B] text-[#F2F1EC]'
            : 'bg-[#FDFCFA]/94 border-[#E2E0D8] text-[#1A1A18]'
        )}
      >
        {/* Drag Handle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            setIsDragging(true)
            dragStartRef.current = {
              px: e.clientX,
              py: e.clientY,
              ox: offset.x,
              oy: offset.y,
            }
          }}
          onDoubleClick={() => setOffset({ x: 0, y: 0 })}
          title="Trage bara oriunde pe tablă (dublu-click pentru recentrare)"
          className="p-1 rounded-lg opacity-50 hover:opacity-100 cursor-grab active:cursor-grabbing touch-none"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>

        {/* === 1. METRONOME PLAY / STOP + BEAT LEDS === */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            title={isPlaying ? 'Oprește metronomul' : 'Pornește metronomul direct'}
            className={cn(
              'flex items-center gap-1.5 h-8 px-3 rounded-xl font-extrabold text-xs transition-all active:scale-95',
              isPlaying
                ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-[0_0_14px_rgba(26,26,24,0.28)]'
                : isDarkSurface
                ? 'bg-[#282825] hover:bg-[#32322E] text-[#F2F1EC]'
                : 'bg-[#F0EDE6] hover:bg-[#E6E3DA] text-[#1A1A18]'
            )}
          >
            {isPlaying ? (
              <Square className="w-3 h-3 fill-current text-[#C75D4B]" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span className="hidden sm:inline">{isPlaying ? 'Stop' : 'Click'}</span>
          </button>

          {/* Live Beat Indicator Dots */}
          <div className="hidden md:flex items-center gap-1 px-1">
            {Array.from({ length: beatCount }).map((_, idx) => {
              const lit = isPlaying && activeBeat === idx
              const isDownbeat = idx === 0
              return (
                <span
                  key={idx}
                  className={cn(
                    'w-2 h-2 rounded-full transition-all duration-75',
                    lit
                      ? isDownbeat
                        ? 'bg-[#B84A39] scale-125 shadow-[0_0_8px_rgba(184,74,57,0.55)]'
                        : isDarkSurface
                        ? 'bg-[#E6E5DF] scale-115 shadow-[0_0_6px_rgba(230,229,223,0.4)]'
                        : 'bg-[#1F1F1D] scale-115 shadow-[0_0_6px_rgba(31,31,29,0.3)]'
                      : isDarkSurface
                      ? 'bg-white/15'
                      : 'bg-[#1A1A18]/15'
                  )}
                />
              )
            })}
          </div>
        </div>

        {/* === 2. BPM STEPPER + TAP TEMPO + METER === */}
        <div
          className={cn(
            'flex items-center gap-0.5 px-1 py-0.5 rounded-xl border',
            isDarkSurface
              ? 'bg-[#161615] border-[#2C2C29]'
              : 'bg-[#F3F1EB] border-[#E2E0D8]'
          )}
        >
          <button
            type="button"
            onClick={() => applyBpm(config.bpm - 1)}
            className="p-1 rounded-lg hover:bg-current/10 transition-colors"
            title="-1 BPM"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input aria-label="Tempo BPM"
            type="number"
            min={20}
            max={300}
            value={bpmDraft}
            onChange={(e) => setBpmDraft(e.target.value)}
            onBlur={() => {
              const n = parseInt(bpmDraft, 10)
              if (!isNaN(n)) applyBpm(n)
              else setBpmDraft(String(config.bpm))
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const n = parseInt(bpmDraft, 10)
                if (!isNaN(n)) applyBpm(n)
                ;(e.target as HTMLInputElement).blur()
              }
            }}
            className="w-10 text-center bg-transparent font-mono font-extrabold text-xs focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            title="Tempo BPM"
          />
          <span className="text-[11px] font-bold opacity-80 pr-0.5">BPM</span>
          <button
            type="button"
            onClick={() => applyBpm(config.bpm + 1)}
            className="p-1 rounded-lg hover:bg-current/10 transition-colors"
            title="+1 BPM"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleTapTempo}
          title="Apasă în ritm pentru Tap Tempo"
          className={cn(
            'h-8 px-2.5 rounded-xl font-mono font-extrabold text-[11px] uppercase tracking-wider border transition-all active:scale-90',
            isDarkSurface
              ? 'bg-[#262623] hover:bg-[#30302C] border-[#363632] text-[#D8D5CA]'
              : 'bg-[#F3F1EB] hover:bg-[#EAE7DF] border-[#DFDDD5] text-[#3A3832]'
          )}
        >
          TAP
        </button>

        <select aria-label="Măsură (Time Signature)"
          value={METERS.includes(currentMeter as any) ? currentMeter : '4/4'}
          onChange={(e) => handleMeterChange(e.target.value)}
          title="Măsură"
          className={cn(
            'h-8 px-1.5 rounded-xl font-mono font-extrabold text-[12px] border focus:outline-none cursor-pointer',
            isDarkSurface
              ? 'bg-[#161615] border-[#2C2C29] text-[#F2F1EC]'
              : 'bg-[#F3F1EB] border-[#E2E0D8] text-[#1A1A18]'
          )}
        >
          {METERS.map((m) => (
            <option key={m} value={m} className="text-[#1A1A18]">
              {m}
            </option>
          ))}
        </select>

        <div className="h-5 w-px bg-current opacity-15" />

        {/* === 3. MUSICAL NOTE / KEY REFERENCE + 1-CLICK LISTEN === */}
        <div className="flex items-center gap-1">
          <select
            aria-label={song ? 'Tonalitatea piesei alese' : 'Tonalitate de referință'}
            value={song ? (songKey ?? '') : root}
            onChange={(e) => handleKeyChange(e.target.value)}
            title={
              isKeyUnknown
                ? 'Piesa nu are încă o tonalitate. Alege-o aici.'
                : song
                  ? 'Tonalitatea piesei alese'
                  : 'Tonalitate de referință'
            }
            className={cn(
              'h-8 px-1.5 rounded-xl font-mono font-extrabold text-xs border focus:outline-none cursor-pointer',
              isDarkSurface
                ? 'bg-[#22272D] border-[#323A44] text-[#9BB4CC]'
                : 'bg-[#EFF1F4] border-[#DCE1E8] text-[#354659]'
            )}
          >
            {isKeyUnknown && (
              <option value="" className="text-[#1A1A18]">
                Alege tonalitatea
              </option>
            )}
            {offered.map((r) => (
              <option key={r} value={r} className="text-[#1A1A18]">
                {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handlePitchModeCycle}
            title="Schimbă modul de redare: Acord Major / Minor / Notă simplă"
            className={cn(
              'h-8 px-2 rounded-xl font-mono font-bold text-[11px] border transition-colors',
              isDarkSurface
                ? 'bg-[#242421] border-[#343430] text-[#C8C5BA] hover:text-white'
                : 'bg-[#F3F1EB] border-[#DFDDD5] text-[#5C5A54] hover:bg-[#EAE7DF]'
            )}
          >
            {pitchMode === 'major' ? 'Maj' : pitchMode === 'minor' ? 'Min' : 'Notă'}
          </button>

          <button
            type="button"
            onClick={handlePlayPitch}
            onDoubleClick={() => setSoundPaletteOpen(true)}
            disabled={isKeyUnknown}
            aria-label={isKeyUnknown ? 'Ascultă tonalitatea: alege întâi tonalitatea' : `Ascultă ${root}${pitchMode === 'minor' ? 'm' : ''}`}
            title={
              isKeyUnknown
                ? 'Alege întâi tonalitatea piesei'
                : 'Ascultă instant nota / acordul (dublu-click pentru toate sunetele)'
            }
            className={cn(
              'h-8 px-2.5 rounded-xl font-bold text-xs flex items-center gap-1 border transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60',
              isAuditioning
                ? 'bg-[#354659] border-[#354659] text-white shadow-sm'
                : isDarkSurface
                ? 'bg-[#22272D] hover:bg-[#2A3038] border-[#323A44] text-[#9BB4CC]'
                : 'bg-[#EFF1F4] hover:bg-[#E4E8EE] border-[#DCE1E8] text-[#354659]'
            )}
          >
            <Volume2 className={cn('w-3.5 h-3.5', isAuditioning && 'animate-pulse')} />
            <span className="hidden lg:inline">
              {isKeyUnknown ? '—' : `${root}${pitchMode === 'minor' ? 'm' : ''}`}
            </span>
          </button>
        </div>

        <div className="h-5 w-px bg-current opacity-15" />

        {/* === 4. SMART SETLIST ORDER TOGGLE + ADVANCED CLICK === */}
        <button
          type="button"
          onClick={() => toggleSetlistVisible(boardId)}
          title="Arată sau ascunde ordinea pieselor pe tablă"
          className={cn(
            'h-8 px-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 border',
            boardSetlist.visible
              ? isDarkSurface
                ? 'bg-[#F2F1EC] border-[#F2F1EC] text-[#1A1A18] shadow-xs'
                : 'bg-[#1F1F1D] border-[#1F1F1D] text-[#FAF9F6] shadow-xs'
              : isDarkSurface
              ? 'bg-[#262623] hover:bg-[#30302C] border-[#363632] text-[#D8D5CA]'
              : 'bg-[#F0EDE6] hover:bg-[#E6E3DA] border-[#DDDAD0] text-[#1A1A18]'
          )}
        >
          <ListMusic className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Piese</span>
          {rows.length > 0 && (
            <span
              className={cn(
                'px-1.5 py-0 rounded-md font-mono text-[11px] font-extrabold',
                boardSetlist.visible
                  ? isDarkSurface
                    ? 'bg-[#1A1A18]/12 text-[#1A1A18]'
                    : 'bg-white/15 text-white'
                  : isDarkSurface
                  ? 'bg-white/10 text-[#E6E5DF]'
                  : 'bg-[#1F1F1D]/10 text-[#1F1F1D]'
              )}
            >
              {rows.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setClickModalOpen(true)}
          title="Setări avansate Click & Export WAV/MP4"
          className="p-1.5 rounded-xl opacity-65 hover:opacity-100 hover:bg-current/10 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
