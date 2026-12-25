'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Radio,
  Volume2,
  VolumeX,
  RefreshCw,
} from 'lucide-react'
import {
  LandingSetlistOption,
  LandingSetlistSong,
  playMetronomeTick,
} from '@/lib/landingSetlist'
import { cn } from '@/lib/utils'

interface HeroSetlistCardProps {
  options: LandingSetlistOption[]
  selectedIdx: number
  onSelectIdx: (idx: number) => void
  onOpenSetlist: (option: LandingSetlistOption) => void
  onOpenSong: (song: LandingSetlistSong, option: LandingSetlistOption) => void
  onOpenLive: (option: LandingSetlistOption) => void
  isSyncingPco?: boolean
  onRefreshPco?: () => void
  isCachedAccount: boolean
  animateIn?: boolean
}

export function HeroSetlistCard({
  options,
  selectedIdx,
  onSelectIdx,
  onOpenSetlist,
  onOpenSong,
  onOpenLive,
  isSyncingPco = false,
  onRefreshPco,
  isCachedAccount,
  animateIn = true,
}: HeroSetlistCardProps) {
  const activeOption = options[selectedIdx] || options[0]
  const [expandedSongId, setExpandedSongId] = useState<string | null>(null)
  const [playingSongId, setPlayingSongId] = useState<string | null>(null)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30, hovering: false })
  const cardRef = useRef<HTMLDivElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopClick = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setPlayingSongId(null)
    setCurrentBeat(0)
  }

  useEffect(() => {
    stopClick()
    setExpandedSongId(null)
  }, [activeOption?.id])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const toggleSongClick = (e: React.MouseEvent, song: LandingSetlistSong) => {
    e.stopPropagation()
    if (!song.bpm) return
    if (playingSongId === song.id) {
      stopClick()
      return
    }
    stopClick()
    const beatsPerBar = parseInt((song.meter || '4/4').split('/')[0], 10) || 4
    const intervalMs = Math.max(260, Math.round(60000 / song.bpm))
    let step = 0
    setPlayingSongId(song.id)
    setCurrentBeat(1)
    playMetronomeTick(true)
    timerRef.current = setInterval(() => {
      step = (step + 1) % beatsPerBar
      setCurrentBeat(step + 1)
      playMetronomeTick(step === 0)
    }, intervalMs)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: (0.5 - py) * 4.5,
      ry: (px - 0.5) * 5.5,
      gx: px * 100,
      gy: py * 100,
      hovering: true,
    })
  }

  const handleMouseLeave = () => {
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, hovering: false }))
  }

  if (!activeOption) return null

  const hasMultiple = options.length > 1

  return (
    <div
      className={cn(
        'relative w-full max-w-[520px] lg:ml-auto',
        animateIn ? 'sl-card-rise' : 'opacity-0'
      )}
      style={{
        animationDelay: '240ms',
        perspective: '1200px',
      }}
    >
      {/* Subtle architectural offset backing frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-3 inset-x-3 top-3 rounded-[26px] border border-[#FAF9F6]/12 bg-[#354659]/20"
      />

      {/* Minimal Floating Sticker Tag */}
      <div
        aria-hidden="true"
        className="sl-sticker hidden sm:inline-flex items-center gap-1.5 absolute -top-3.5 right-6 z-20 px-3 py-1 rounded-full bg-[#FAF9F6] text-[#1F1F1D] text-[10.5px] font-bold uppercase tracking-[0.1em] border border-[#DFDDD5] shadow-md"
        style={{ ['--sl-rot' as string]: '3deg' }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#8E7334]" />
        Live Ready
      </div>

      {/* Main Card: Dark Studio Canvas Aesthetic */}
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative rounded-[24px] bg-[#1A1A18] text-[#FAF9F6] border border-[#FAF9F6]/14 overflow-hidden shadow-[0_30px_70px_-18px_rgba(0,0,0,0.65)]"
        style={{
          transform: tilt.hovering
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : 'rotateX(0deg) rotateY(0deg)',
          transition: tilt.hovering
            ? 'transform 140ms ease-out'
            : 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)',
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Subtle cursor-tracking specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: tilt.hovering ? 1 : 0,
            background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(139, 165, 190, 0.14), transparent 62%)`,
          }}
        />

        {/* Card Header */}
        <div className="relative z-10 px-6 sm:px-7 pt-6 pb-4 border-b border-white/[0.09]">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8BA5BE]">
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  activeOption.source === 'pco' || isCachedAccount
                    ? 'bg-[#9BB099]'
                    : 'bg-[#D9CCA8]'
                )}
              />
              {activeOption.sourceBadge}
            </span>

            <div className="flex items-center gap-1.5">
              {onRefreshPco && (
                <button
                  type="button"
                  onClick={onRefreshPco}
                  disabled={isSyncingPco}
                  title="Sincronizează cu Planning Center"
                  className="p-1.5 rounded-full text-[#C8C5BA] hover:text-[#FAF9F6] hover:bg-white/10 transition-colors"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isSyncingPco && 'animate-spin')} />
                </button>
              )}
              <span className="text-[11px] font-mono tabular-nums text-[#A5A29A]">
                {activeOption.songs.length}{' '}
                {activeOption.songs.length === 1 ? 'piesă' : 'piese'}
              </span>
            </div>
          </div>

          <h2 className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.025em] text-[#FAF9F6] leading-tight">
            {activeOption.label}
          </h2>
          <p className="text-[12.5px] text-[#A5A29A] mt-1">{activeOption.subtitle}</p>

          {hasMultiple && (
            <div className="flex items-center gap-1.5 mt-4 overflow-x-auto pb-0.5">
              {options.map((opt, idx) => {
                const active = idx === selectedIdx
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectIdx(idx)}
                    className={cn(
                      'shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition-all',
                      active
                        ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                        : 'bg-white/[0.07] text-[#C8C5BA] hover:bg-white/[0.14] hover:text-[#FAF9F6]'
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Song Rows */}
        <ul
          key={activeOption.id}
          className="relative z-10 divide-y divide-white/[0.07]"
          aria-label="Ordinea pieselor din program"
        >
          {activeOption.songs.map((song, idx) => {
            const isExpanded = expandedSongId === song.id
            const isPlaying = playingSongId === song.id
            const pulseDuration = song.bpm ? `${Math.max(0.32, 60 / song.bpm).toFixed(3)}s` : '1s'
            const beatsTotal = parseInt((song.meter || '4/4').split('/')[0], 10) || 4

            return (
              <li
                key={song.id}
                className={animateIn ? 'sl-row-stagger' : 'opacity-0'}
                style={{ animationDelay: `${340 + idx * 70}ms` }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedSongId(isExpanded ? null : song.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setExpandedSongId(isExpanded ? null : song.id)
                    }
                  }}
                  className={cn(
                    'w-full px-5 sm:px-7 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group',
                    isExpanded ? 'bg-[#354659]/25' : 'hover:bg-white/[0.035]'
                  )}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono text-[11px] tabular-nums text-[#8A9688] w-5 shrink-0 mt-0.5 sm:mt-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-bold text-[#FAF9F6] leading-snug sm:truncate group-hover:text-white transition-colors">
                        {song.title}
                      </p>
                      {(song.note || song.meter) && (
                        <p className="text-[11px] text-[#A5A29A] mt-0.5 truncate">
                          {song.note ? `${song.note} · ` : ''}
                          {song.meter}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {/* Prominent Musical Key */}
                    <span className="font-mono text-[20px] sm:text-[22px] font-bold leading-none text-[#8BA5BE] min-w-[1.6ch] sm:min-w-[2.1ch] text-right tabular-nums">
                      {song.key}
                    </span>

                    {/* Tempo + Live Pulse Trigger */}
                    <button
                      type="button"
                      onClick={(e) => toggleSongClick(e, song)}
                      disabled={!song.bpm}
                      title={
                        song.bpm
                          ? isPlaying
                            ? 'Oprește click-ul'
                            : `Ascultă tempo-ul la ${song.bpm} BPM`
                          : 'Tempo nesetat'
                      }
                      className={cn(
                        'flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-full border transition-all min-w-[68px] sm:min-w-[82px] justify-between',
                        isPlaying
                          ? 'bg-[#8E7334] border-[#8E7334] text-[#FAF9F6]'
                          : 'bg-white/[0.04] border-white/[0.12] text-[#C8C5BA] hover:border-[#8BA5BE]/60 hover:text-[#FAF9F6]'
                      )}
                    >
                      <span className="font-mono text-[11px] font-bold tabular-nums">
                        {song.bpm ? (
                          <>
                            {song.bpm}
                            <span className="hidden sm:inline opacity-70"> BPM</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </span>
                      {song.bpm ? (
                        isPlaying ? (
                          <Volume2 className="w-3 h-3 shrink-0" />
                        ) : (
                          <span className="relative flex w-2 h-2 shrink-0">
                            <span
                              className="sl-bpm-pulse absolute inset-0 rounded-full bg-[#8BA5BE]/70"
                              style={{ animationDuration: pulseDuration }}
                            />
                            <span
                              className="sl-bpm-dot relative w-2 h-2 rounded-full bg-[#8BA5BE]"
                              style={{ animationDuration: pulseDuration }}
                            />
                          </span>
                        )
                      ) : (
                        <VolumeX className="w-3 h-3 opacity-40 shrink-0" />
                      )}
                    </button>

                    <ChevronDown
                      className={cn(
                        'w-3.5 h-3.5 text-[#A5A29A] transition-transform duration-300',
                        isExpanded && 'rotate-180 text-[#FAF9F6]'
                      )}
                    />
                  </div>
                </div>

                {/* Inline Preview Drawer */}
                <div
                  className={cn(
                    'grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                    isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="px-6 sm:px-7 pb-4 pt-2 flex flex-wrap items-center justify-between gap-3 bg-[#354659]/18 border-t border-white/[0.06]">
                      <div className="flex flex-col gap-1.5 min-w-0">
                        {song.progression ? (
                          <span className="font-mono text-[12px] text-[#E6EBF0] tracking-wide">
                            {song.progression}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[#A5A29A]">
                            Acorduri și structură disponibile în Studio
                          </span>
                        )}
                        {isPlaying && (
                          <div className="flex items-center gap-1.5" aria-live="polite">
                            {Array.from({ length: beatsTotal }).map((_, b) => {
                              const active = currentBeat === b + 1
                              return (
                                <span
                                  key={b}
                                  className={cn(
                                    'w-5 h-1.5 rounded-full transition-all duration-100',
                                    active
                                      ? b === 0
                                        ? 'bg-[#FAF9F6]'
                                        : 'bg-[#8E7334]'
                                      : 'bg-white/15'
                                  )}
                                />
                              )
                            })}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          stopClick()
                          onOpenSong(song, activeOption)
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D] text-[12px] font-bold transition-colors"
                      >
                        Deschide piesa
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        {/* Card Footer Quick Actions */}
        <div className="relative z-10 px-6 sm:px-7 py-3.5 bg-[#141413] border-t border-white/[0.08] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopClick()
              onOpenSetlist(activeOption)
            }}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#FAF9F6] hover:text-[#8BA5BE] transition-colors"
          >
            Deschide în Studio
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              stopClick()
              onOpenLive(activeOption)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#354659] hover:bg-[#43586F] text-[#FAF9F6] text-[12px] font-bold transition-colors"
          >
            <Radio className="w-3.5 h-3.5 text-[#8BA5BE]" />
            Mod Live
          </button>
        </div>
      </div>
    </div>
  )
}
