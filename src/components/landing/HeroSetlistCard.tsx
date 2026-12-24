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
      rx: (0.5 - py) * 5.2,
      ry: (px - 0.5) * 6.2,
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
        'relative w-full max-w-[500px] lg:ml-auto',
        animateIn ? 'sl-card-rise' : 'opacity-0'
      )}
      style={{
        animationDelay: '260ms',
        perspective: '1100px',
      }}
    >
      {/* Subtle architectural offset backing frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 -right-3 inset-x-3 top-3 rounded-[24px] border border-[#3A5A5E]/25 bg-[#3A5A5E]/[0.06]"
      />

      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative rounded-[22px] bg-[#2A2A2A] text-[#E6EBEF] border border-[#8FB3C8]/18 overflow-hidden shadow-[0_28px_64px_-18px_rgba(46,52,64,0.42),0_8px_24px_-8px_rgba(46,52,64,0.28)]"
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
        {/* Specular light tracking cursor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: tilt.hovering ? 1 : 0,
            background: `radial-gradient(380px circle at ${tilt.gx}% ${tilt.gy}%, rgba(143, 179, 200, 0.14), transparent 62%)`,
          }}
        />

        {/* Card Header */}
        <div className="relative z-10 px-6 sm:px-7 pt-6 pb-4 border-b border-[#8FB3C8]/16">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#8FB3C8]">
              <span
                className={cn(
                  'w-2 h-2 rounded-full',
                  activeOption.source === 'pco' || isCachedAccount
                    ? 'bg-[#8FB3C8]'
                    : 'bg-[#8FB3C8]/65'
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
                  className="p-1.5 rounded-lg text-[#B5C6D1] hover:text-[#E6EBEF] hover:bg-[#3A5A5E]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isSyncingPco && 'animate-spin')} />
                </button>
              )}
              <span className="text-[11px] font-mono tabular-nums text-[#B5C6D1]">
                {activeOption.songs.length} {activeOption.songs.length === 1 ? 'piesă' : 'piese'}
              </span>
            </div>
          </div>

          <h2 className="text-[22px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#E6EBEF] leading-tight">
            {activeOption.label}
          </h2>
          <p className="text-[13px] text-[#B5C6D1] mt-1">{activeOption.subtitle}</p>

          {/* Switcher if user has multiple cached setlists */}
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
                      'shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]',
                      active
                        ? 'bg-[#3A5A5E] text-[#E6EBEF]'
                        : 'bg-white/[0.06] text-[#B5C6D1] hover:bg-white/[0.11] hover:text-[#E6EBEF]'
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
          className="relative z-10 divide-y divide-[#8FB3C8]/12"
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
                style={{ animationDelay: `${380 + idx * 75}ms` }}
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
                    'w-full px-5 sm:px-7 py-4 flex items-center justify-between gap-2.5 sm:gap-4 text-left transition-colors cursor-pointer group focus-visible:outline-none focus-visible:bg-[#3A5A5E]/30',
                    isExpanded ? 'bg-[#3A5A5E]/22' : 'hover:bg-white/[0.04]'
                  )}
                >
                  <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <span className="font-mono text-[11px] tabular-nums text-[#8FB3C8]/75 w-4 shrink-0 mt-0.5 sm:mt-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] sm:text-[15px] font-semibold text-[#E6EBEF] leading-snug sm:truncate group-hover:text-white transition-colors">
                        {song.title}
                      </p>
                      {(song.note || song.meter) && (
                        <p className="text-[11px] text-[#B5C6D1] mt-0.5 truncate">
                          {song.note ? `${song.note} · ` : ''}
                          {song.meter}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {/* Prominent Musical Key */}
                    <span className="font-mono text-[20px] sm:text-[22px] font-bold leading-none text-[#8FB3C8] min-w-[1.6ch] sm:min-w-[2.2ch] text-right tabular-nums">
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
                        'flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-lg border transition-all min-w-[68px] sm:min-w-[82px] justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]',
                        isPlaying
                          ? 'bg-[#3A5A5E] border-[#8FB3C8]/55 text-[#E6EBEF]'
                          : 'bg-white/[0.04] border-white/[0.08] text-[#B5C6D1] hover:border-[#8FB3C8]/45 hover:text-[#E6EBEF]'
                      )}
                    >
                      <span className="font-mono text-[11px] font-semibold tabular-nums">
                        {song.bpm ? (
                          <>
                            {song.bpm}
                            <span className="hidden sm:inline"> BPM</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </span>
                      {song.bpm ? (
                        isPlaying ? (
                          <Volume2 className="w-3 h-3 text-[#8FB3C8] shrink-0" />
                        ) : (
                          <span className="relative flex w-2 h-2 shrink-0">
                            <span
                              className="sl-bpm-pulse absolute inset-0 rounded-full bg-[#8FB3C8]/70"
                              style={{ animationDuration: pulseDuration }}
                            />
                            <span
                              className="sl-bpm-dot relative w-2 h-2 rounded-full bg-[#8FB3C8]"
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
                        'w-3.5 h-3.5 text-[#8FB3C8]/70 transition-transform duration-300',
                        isExpanded && 'rotate-180 text-[#E6EBEF]'
                      )}
                    />
                  </div>
                </div>

                {/* Smoothly Expanded Inline Preview */}
                <div
                  className={cn(
                    'grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                    isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="px-6 sm:px-7 pb-4 pt-1 flex flex-wrap items-center justify-between gap-3 bg-[#3A5A5E]/16">
                      <div className="flex flex-col gap-1.5 min-w-0">
                        {song.progression ? (
                          <span className="font-mono text-[12px] text-[#E6EBEF]/90 tracking-wide">
                            {song.progression}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[#B5C6D1]">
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
                                        ? 'bg-[#E6EBEF]'
                                        : 'bg-[#8FB3C8]'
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3A5A5E] hover:bg-[#497075] text-[#E6EBEF] text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]"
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
        <div className="relative z-10 px-6 sm:px-7 py-3.5 bg-[#232425] border-t border-[#8FB3C8]/14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopClick()
              onOpenSetlist(activeOption)
            }}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#E6EBEF] hover:text-[#8FB3C8] transition-colors focus-visible:outline-none focus-visible:underline"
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-[#3A5A5E] text-[#E6EBEF] text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]"
          >
            <Radio className="w-3.5 h-3.5 text-[#8FB3C8]" />
            Mod Live
          </button>
        </div>
      </div>
    </div>
  )
}
