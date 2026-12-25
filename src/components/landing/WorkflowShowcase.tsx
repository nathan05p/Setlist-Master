'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Minus, Plus, Mic, Square, Play, Pause, Volume2 } from 'lucide-react'
import { formatChord, parseChord } from '@/lib/chordEngine'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { playMetronomeTick } from '@/lib/landingSetlist'
import { ScrollReveal, StarburstBadge } from './LandingMotion'
import { cn } from '@/lib/utils'

const BASE_CHORDS = ['G', 'Em7', 'C', 'D']
const KEYS_BY_SEMITONE = ['G', 'Ab', 'A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#']
const WAVE_BARS = [
  24, 42, 68, 36, 82, 54, 92, 46, 74, 38, 88, 60, 44, 78, 52, 95, 64, 40, 72, 48, 32, 58, 42, 26,
]

const FAN_CARDS = [
  {
    id: 'setlist',
    title: 'Setlist',
    tag: '01',
    bg: '#1F1F1D',
    ink: '#FAF9F6',
    accent: '#8BA5BE',
    items: ['Drag & drop vizual', 'Ordine pentru duminică', 'Note per tranziție'],
    baseRot: -5.5,
    baseY: 14,
  },
  {
    id: 'acorduri',
    title: 'Acorduri',
    tag: '02',
    bg: '#354659',
    ink: '#FAF9F6',
    accent: '#D9CCA8',
    items: ['Transpunere instant ±12', 'Audit audio real', 'Import ChordPro'],
    baseRot: -2.8,
    baseY: 4,
  },
  {
    id: 'audio',
    title: 'Audio & Click',
    tag: '03',
    bg: '#FAF9F6',
    ink: '#1A1A18',
    accent: '#8E7334',
    items: ['Voice memo pe tablă', 'Click track WAV / MP4', 'BPM pulse live'],
    baseRot: 0,
    baseY: -6,
  },
  {
    id: 'live',
    title: 'Mod Live',
    tag: '04',
    bg: '#3E463D',
    ink: '#FAF9F6',
    accent: '#C8D0C6',
    items: ['Vizibil de la distanță', 'Cheie & tempo clare', 'PWA mobil rapid'],
    baseRot: 2.8,
    baseY: 4,
  },
  {
    id: 'pco',
    title: 'PCO Sync',
    tag: '05',
    bg: '#ECE9E2',
    ink: '#1A1A18',
    accent: '#354659',
    items: ['Planuri viitoare auto', 'Echipă & roluri', 'Export înapoi PCO'],
    baseRot: 5.5,
    baseY: 14,
  },
]

interface WorkflowShowcaseProps {
  rootRef?: React.RefObject<HTMLElement | null>
}

export function WorkflowShowcase({ rootRef }: WorkflowShowcaseProps) {
  const [hoveredFan, setHoveredFan] = useState<string | null>(null)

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
      className="bg-[#F5F4F0] text-[#1A1A18] sl-grid-paper overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-28">
        {/* Part A: Elastic Fanned Card Deck in Studio Monochrome Palette */}
        <ScrollReveal rootRef={rootRef}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <StarburstBadge color="#8E7334" className="w-6 h-6" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#706E67]">
                  Unelte integrate
                </span>
              </div>
              <h2 className="text-[clamp(2rem,4vw,3.35rem)] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#1A1A18]">
                Tot ce ai nevoie{' '}
                <span className="text-[#354659]">într&#8209;un singur studio.</span>
              </h2>
            </div>

            <p className="text-[15px] leading-[1.6] text-[#6C6961] max-w-[40ch]">
              Treci cu mouse-ul peste cărți ca să le desfaci — exact aceleași module
              pe care le ai pe tabla ta de lucru.
            </p>
          </div>
        </ScrollReveal>

        {/* Elastic Fanned Deck */}
        <div
          className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-0 lg:-mx-2 mb-24 items-stretch"
          onMouseLeave={() => setHoveredFan(null)}
        >
          {FAN_CARDS.map((card, i) => {
            const isActive = hoveredFan === card.id
            const activeIdx = FAN_CARDS.findIndex((c) => c.id === hoveredFan)
            const pushX = activeIdx === -1 || isActive ? 0 : i < activeIdx ? -16 : 16

            return (
              <div
                key={card.id}
                onMouseEnter={() => setHoveredFan(card.id)}
                className="sl-fan-card relative rounded-[22px] p-6 min-h-[252px] flex flex-col justify-between cursor-pointer lg:-mx-2 shadow-[0_20px_44px_-22px_rgba(26,26,24,0.28)] border border-[#1A1A18]/10"
                style={{
                  backgroundColor: card.bg,
                  color: card.ink,
                  zIndex: isActive ? 30 : 10 + i,
                  transform: `translate3d(${pushX}px, ${isActive ? -16 : card.baseY}px, 0) rotate(${isActive ? 0 : card.baseRot}deg) scale(${isActive ? 1.045 : 1})`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full border border-current/15 opacity-80"
                    style={{ color: card.ink }}
                  >
                    {card.tag}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: card.accent }}
                  />
                </div>

                <div>
                  <h3 className="text-[22px] font-extrabold leading-tight tracking-[-0.025em] mb-4">
                    {card.title}
                  </h3>
                  <ul className="space-y-1.5 text-[12.5px] font-medium opacity-85">
                    {card.items.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <span
                          className="w-1 h-1 rounded-full shrink-0"
                          style={{ backgroundColor: card.accent }}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )
          })}
        </div>

        {/* Part B: 3 Staggered Interactive Studio Cards */}
        <ScrollReveal rootRef={rootRef}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 pt-10 border-t border-[#DFDDD5]">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E7334] block mb-3">
                Încearcă acum · Fără cont
              </span>
              <h2 className="text-[clamp(1.85rem,3.6vw,2.9rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#1A1A18]">
                Trei pași de la idee la scenă.
              </h2>
            </div>
            <p className="text-[15px] text-[#6C6961] max-w-[40ch]">
              Apasă pe acorduri ca să le auzi, testează captura audio sau pornește
              metronomul live direct din pagină.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
          {/* Card 1: Warm Stone — Pregătești */}
          <ScrollReveal rootRef={rootRef} delayMs={0}>
            <div className="h-full rounded-[22px] overflow-hidden border border-[#DFDDD5] bg-[#FAF9F6] text-[#1A1A18] flex flex-col shadow-[0_14px_34px_-24px_rgba(26,26,24,0.25)]">
              <div className="p-6 pb-5 bg-[#ECE9E2] border-b border-[#DFDDD5]">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#706E67]">
                  <span>01 · Pregătești</span>
                  <span className="font-mono text-[#354659]">±12 ST</span>
                </div>
                <h3 className="text-[24px] font-extrabold tracking-[-0.025em] leading-tight mt-2.5 text-[#1A1A18]">
                  Transpunere live
                </h3>
                <p className="text-[13px] font-medium mt-1.5 text-[#6C6961]">
                  Schimbă tonalitatea și ascultă fiecare acord instant.
                </p>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#6C6961]">
                    <Volume2 className="w-3.5 h-3.5 text-[#354659]" />
                    <span>Gama</span>
                    <span className="font-mono font-bold text-[#1A1A18] text-[14px] tabular-nums">
                      {targetKey}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-full bg-[#ECE9E2] border border-[#DFDDD5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTranspose((t) => t - 1)}
                      aria-label="Coboară un semiton"
                      className="p-1.5 rounded-full text-[#1A1A18] hover:bg-[#1F1F1D] hover:text-[#FAF9F6] transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[11px] font-bold text-[#1A1A18] min-w-[3ch] text-center tabular-nums">
                      {transpose > 0 ? `+${transpose}` : transpose}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTranspose((t) => t + 1)}
                      aria-label="Urcă un semiton"
                      className="p-1.5 rounded-full text-[#1A1A18] hover:bg-[#1F1F1D] hover:text-[#FAF9F6] transition-colors"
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
                          'h-12 rounded-xl border font-mono text-[13px] font-bold transition-all active:scale-95',
                          active
                            ? 'bg-[#354659] border-[#354659] text-[#FAF9F6] -translate-y-0.5'
                            : 'bg-white border-[#DFDDD5] text-[#1A1A18] hover:border-[#354659]'
                        )}
                      >
                        {chord}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 2: Muted Slate — Prinzi ideile */}
          <ScrollReveal rootRef={rootRef} delayMs={70}>
            <div className="h-full rounded-[22px] overflow-hidden border border-[#354659]/20 bg-[#354659] text-[#FAF9F6] flex flex-col lg:translate-y-4 shadow-[0_20px_44px_-22px_rgba(31,31,29,0.38)]">
              <div className="p-6 pb-5 border-b border-white/12">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#D0DCE8]">
                  <span>02 · Prinzi ideile</span>
                  <span className="font-mono">AUDIO</span>
                </div>
                <h3 className="text-[24px] font-extrabold tracking-[-0.025em] leading-tight mt-2.5 text-[#FAF9F6]">
                  Voice memo rapid
                </h3>
                <p className="text-[13px] font-medium mt-1.5 text-[#D0DCE8]/85">
                  Înregistrează riff-uri sau refrene direct pe tablă.
                </p>
              </div>

              <div className="p-5 flex-1 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    if (!isRecording) setRecSeconds(0)
                    setIsRecording((r) => !r)
                  }}
                  aria-label={isRecording ? 'Oprește demonstrația' : 'Simulează înregistrare'}
                  className={cn(
                    'w-12 h-12 rounded-full shrink-0 flex items-center justify-center transition-all active:scale-95',
                    isRecording
                      ? 'bg-[#8E7334] text-[#FAF9F6]'
                      : 'bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D]'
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
                    <span className="text-[#FAF9F6] truncate">
                      {isRecording ? 'Captură demo activă' : 'Refren acustic — draft'}
                    </span>
                    <span className="font-mono tabular-nums text-[#D9CCA8] shrink-0 ml-2">
                      {formatTimer(recSeconds)}
                    </span>
                  </div>
                  <div className="h-10 flex items-center gap-[3px]" aria-hidden="true">
                    {WAVE_BARS.map((height, i) => (
                      <span
                        key={i}
                        className={cn(
                          'flex-1 rounded-full transition-colors duration-300',
                          isRecording ? 'sl-wave-bar bg-[#D9CCA8]' : 'bg-white/25'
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
          </ScrollReveal>

          {/* Card 3: Studio Obsidian — Cânți / Live Click */}
          <ScrollReveal rootRef={rootRef} delayMs={140}>
            <div className="h-full rounded-[22px] overflow-hidden border border-[#1F1F1D] bg-[#1F1F1D] text-[#FAF9F6] flex flex-col shadow-[0_20px_44px_-22px_rgba(31,31,29,0.45)]">
              <div className="p-6 pb-5 border-b border-white/10">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#8BA5BE]">
                  <span>03 · Cânți</span>
                  <span className="font-mono">4/4</span>
                </div>
                <h3 className="text-[24px] font-extrabold tracking-[-0.025em] leading-tight mt-2.5 text-[#FAF9F6]">
                  Click live precis
                </h3>
                <p className="text-[13px] font-medium mt-1.5 text-[#A5A29A]">
                  Tempo selectabil cu puls vizual clar pentru trupă.
                </p>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2 font-mono">
                    <span className="text-[30px] font-bold leading-none text-[#FAF9F6] tabular-nums">
                      {stageBpm}
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#8BA5BE]">
                      BPM
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-white/[0.06] rounded-full p-0.5 border border-white/10">
                      {[68, 96, 128].map((bpm) => (
                        <button
                          key={bpm}
                          type="button"
                          onClick={() => setStageBpm(bpm)}
                          className={cn(
                            'px-2.5 py-1 rounded-full font-mono text-[11px] font-bold tabular-nums transition-colors',
                            stageBpm === bpm
                              ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                              : 'text-[#A5A29A] hover:text-white'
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
                        'w-9 h-9 rounded-full flex items-center justify-center transition-colors',
                        stageRunning
                          ? 'bg-[#8E7334] text-[#FAF9F6]'
                          : 'bg-[#354659] hover:bg-[#43586F] text-[#FAF9F6]'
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

                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((beat) => {
                    const active = stageRunning && stageBeat === beat
                    return (
                      <div
                        key={beat}
                        className={cn(
                          'h-2.5 rounded-full transition-all duration-100',
                          active
                            ? beat === 1
                              ? 'bg-[#FAF9F6] scale-y-125'
                              : 'bg-[#8BA5BE]'
                            : 'bg-white/[0.12]'
                        )}
                      />
                    )
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}
