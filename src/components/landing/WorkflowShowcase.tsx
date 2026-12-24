'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Minus, Plus, Mic, Square, Play, Pause, Volume2 } from 'lucide-react'
import { formatChord, parseChord } from '@/lib/chordEngine'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { playMetronomeTick } from '@/lib/landingSetlist'
import { ScrollReveal } from './LandingMotion'
import { cn } from '@/lib/utils'

const BASE_CHORDS = ['G', 'Em7', 'C', 'D']
const BASE_KEY = 'G'
const KEYS_BY_SEMITONE = ['G', 'Ab', 'A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#']
const WAVE_BARS = [
  24, 42, 68, 36, 82, 54, 92, 46, 74, 38, 88, 60, 44, 78, 52, 95, 64, 40, 72, 48, 32, 58, 42, 26,
]

interface WorkflowShowcaseProps {
  rootRef?: React.RefObject<HTMLElement | null>
}

export function WorkflowShowcase({ rootRef }: WorkflowShowcaseProps) {
  // Interactive 1: Chord transposition & real audio audition
  const [transpose, setTranspose] = useState(0)
  const [activeChordIdx, setActiveChordIdx] = useState<number | null>(null)

  const targetKey = KEYS_BY_SEMITONE[((transpose % 12) + 12) % 12]
  const transposedChords = BASE_CHORDS.map((c) => {
    const parsed = parseChord(c)
    return parsed ? formatChord(parsed, transpose, targetKey, 'letters') : c
  })

  const handlePlayChord = (chord: string, idx: number) => {
    setActiveChordIdx(idx)
    try {
      auditionChordText(chord)
    } catch {
      // ignore if audio engine unavailable
    }
    setTimeout(() => {
      setActiveChordIdx((cur) => (cur === idx ? null : cur))
    }, 650)
  }

  // Interactive 2: Voice memo recording simulation
  const [isRecording, setIsRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(14)
  useEffect(() => {
    if (!isRecording) return
    const id = setInterval(() => setRecSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [isRecording])

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // Interactive 3: Live Stage click preview
  const [stageBpm, setStageBpm] = useState(96)
  const [stageRunning, setStageRunning] = useState(false)
  const [stageBeat, setStageBeat] = useState(1)
  const stageTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!stageRunning) {
      if (stageTimerRef.current) {
        clearInterval(stageTimerRef.current)
        stageTimerRef.current = null
      }
      return
    }
    let step = 0
    setStageBeat(1)
    playMetronomeTick(true)
    const ms = Math.round(60000 / stageBpm)
    stageTimerRef.current = setInterval(() => {
      step = (step + 1) % 4
      setStageBeat(step + 1)
      playMetronomeTick(step === 0)
    }, ms)
    return () => {
      if (stageTimerRef.current) {
        clearInterval(stageTimerRef.current)
        stageTimerRef.current = null
      }
    }
  }, [stageRunning, stageBpm])

  return (
    <section
      id="flux"
      className="mx-auto w-full max-w-[1160px] px-6 sm:px-10 py-10 sm:py-16"
    >
      <div className="border-t border-[#C9D3DC]">
        {/* Row 1: Pregătești */}
        <ScrollReveal rootRef={rootRef}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 py-10 sm:py-12 border-b border-[#C9D3DC] items-center">
            <div className="lg:col-span-3">
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.025em] text-[#2E3440]">
                Pregătești
              </h2>
            </div>

            <div className="lg:col-span-4">
              <p className="text-[16px] leading-[1.6] text-[#505B69] max-w-[42ch]">
                Pui piesele în ordine, transpui tonalitatea pe loc și asculți fiecare acord înainte de repetiție.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#505B69]">
                    <Volume2 className="w-3.5 h-3.5 text-[#3A5A5E]" />
                    <span>Gama</span>
                    <span className="font-mono font-bold text-[#2E3440] text-[13px] tabular-nums">
                      {targetKey}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[#E6EBEF] border border-[#C9D3DC] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTranspose((t) => t - 1)}
                      aria-label="Coboară un semiton"
                      className="p-1.5 rounded-md text-[#2E3440] hover:bg-[#3A5A5E] hover:text-[#E6EBEF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[11px] font-bold text-[#2E3440] min-w-[3.2ch] text-center tabular-nums">
                      {transpose > 0 ? `+${transpose}` : transpose}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTranspose((t) => t + 1)}
                      aria-label="Urcă un semiton"
                      className="p-1.5 rounded-md text-[#2E3440] hover:bg-[#3A5A5E] hover:text-[#E6EBEF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {transposedChords.map((chord, idx) => {
                    const active = activeChordIdx === idx
                    return (
                      <button
                        key={`${idx}-${chord}`}
                        type="button"
                        onClick={() => handlePlayChord(chord, idx)}
                        className={cn(
                          'h-12 rounded-xl border font-mono text-[14px] font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]',
                          active
                            ? 'bg-[#3A5A5E] border-[#3A5A5E] text-[#E6EBEF] shadow-[0_8px_18px_-6px_rgba(58,90,94,0.55)] -translate-y-0.5'
                            : 'bg-white border-[#C9D3DC] text-[#2E3440] hover:border-[#3A5A5E] hover:text-[#3A5A5E]'
                        )}
                      >
                        {chord}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Row 2: Prinzi ideile */}
        <ScrollReveal rootRef={rootRef} delayMs={60}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 py-10 sm:py-12 border-b border-[#C9D3DC] items-center">
            <div className="lg:col-span-3">
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.025em] text-[#2E3440]">
                Prinzi ideile
              </h2>
            </div>

            <div className="lg:col-span-4">
              <p className="text-[16px] leading-[1.6] text-[#505B69] max-w-[42ch]">
                Înregistrezi o idee audio direct pe tablă, cu formă de undă vizibilă, înainte să se piardă.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] p-4 sm:p-5 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!isRecording) setRecSeconds(0)
                    setIsRecording((r) => !r)
                  }}
                  aria-label={isRecording ? 'Oprește demonstrația' : 'Simulează înregistrare'}
                  className={cn(
                    'w-11 h-11 rounded-full shrink-0 flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F2F5F7]',
                    isRecording
                      ? 'bg-[#2A2A2A] text-[#8FB3C8]'
                      : 'bg-[#3A5A5E] hover:bg-[#2F4B4E] text-[#E6EBEF]'
                  )}
                >
                  {isRecording ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-2">
                    <span className="text-[#2E3440] truncate">
                      {isRecording ? 'Captură demo activă' : 'Refren acustic — idee rapidă'}
                    </span>
                    <span className="font-mono tabular-nums text-[#505B69] shrink-0 ml-2">
                      {formatTimer(recSeconds)}
                    </span>
                  </div>

                  <div className="h-9 flex items-center gap-[3px]" aria-hidden="true">
                    {WAVE_BARS.map((height, i) => (
                      <span
                        key={i}
                        className={cn(
                          'flex-1 rounded-full transition-colors duration-300',
                          isRecording ? 'sl-wave-bar bg-[#3A5A5E]' : 'bg-[#8FB3C8]/75'
                        )}
                        style={{
                          height: `${height}%`,
                          animationDelay: isRecording ? `${(i % 8) * -0.17}s` : undefined,
                          animationDuration: isRecording ? `${0.85 + (i % 5) * 0.16}s` : undefined,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Row 3: Cânți */}
        <ScrollReveal rootRef={rootRef} delayMs={120}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 py-10 sm:py-12 items-center">
            <div className="lg:col-span-3">
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.025em] text-[#2E3440]">
                Cânți
              </h2>
            </div>

            <div className="lg:col-span-4">
              <p className="text-[16px] leading-[1.6] text-[#505B69] max-w-[42ch]">
                Generezi click-ul și treci în modul Live: tonalitatea și tempo-ul se văd clar de departe.
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#2A2A2A] border border-[#8FB3C8]/18 p-4 sm:p-5 text-[#E6EBEF]">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono text-[32px] font-bold leading-none text-[#8FB3C8] tabular-nums">
                      D
                    </span>
                    <div className="flex flex-col">
                      <span className="font-mono text-[15px] font-bold tabular-nums leading-none">
                        {stageBpm} BPM
                      </span>
                      <span className="text-[11px] text-[#B5C6D1] mt-1">4/4 · Mod Live</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-white/[0.06] rounded-lg p-0.5">
                      {[68, 96, 128].map((bpm) => (
                        <button
                          key={bpm}
                          type="button"
                          onClick={() => setStageBpm(bpm)}
                          className={cn(
                            'px-2 py-1 rounded-md font-mono text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]',
                            stageBpm === bpm
                              ? 'bg-[#3A5A5E] text-[#E6EBEF]'
                              : 'text-[#B5C6D1] hover:text-[#E6EBEF]'
                          )}
                        >
                          {bpm}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setStageRunning((r) => !r)}
                      aria-label={stageRunning ? 'Oprește metronomul' : 'Pornește metronomul'}
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3C8]',
                        stageRunning
                          ? 'bg-[#8FB3C8] text-[#2A2A2A]'
                          : 'bg-[#3A5A5E] hover:bg-[#497075] text-[#E6EBEF]'
                      )}
                    >
                      {stageRunning ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Crisp 4/4 Live Beat Bar */}
                <div className="grid grid-cols-4 gap-2 mt-4">
                  {[1, 2, 3, 4].map((beat) => {
                    const active = stageRunning && stageBeat === beat
                    return (
                      <div
                        key={beat}
                        className={cn(
                          'h-2.5 rounded-full transition-all duration-100',
                          active
                            ? beat === 1
                              ? 'bg-[#E6EBEF] scale-y-110'
                              : 'bg-[#8FB3C8]'
                            : 'bg-white/[0.12]'
                        )}
                      />
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
