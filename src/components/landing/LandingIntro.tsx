'use client'

import React, { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface LandingIntroProps {
  onLiftStart?: () => void
  onComplete?: () => void
}

const STEM_LANES = [
  {
    id: 'drums',
    label: '01  DRUMS',
    color: 'rgba(139,165,190,0.42)',
    offsetY: -54,
    delay: '0ms',
    wave: 'M0 10 Q16 10 26 2 T52 10 Q66 10 76 4 T104 10 Q120 10 132 1 T160 10 Q180 10 192 5 T220 10 Q242 10 256 2 T284 10 Q306 10 320 6 T360 10 L400 10',
  },
  {
    id: 'bass',
    label: '02  BASS',
    color: 'rgba(217,204,168,0.46)',
    offsetY: -18,
    delay: '70ms',
    wave: 'M0 10 C30 2, 60 18, 90 10 C120 2, 150 18, 180 10 C210 2, 240 18, 270 10 C300 2, 330 18, 360 10 C380 5, 390 12, 400 10',
  },
  {
    id: 'keys',
    label: '03  KEYS',
    color: 'rgba(250,249,246,0.34)',
    offsetY: 18,
    delay: '140ms',
    wave: 'M0 10 C20 6, 36 14, 58 10 C82 3, 108 17, 134 10 C162 4, 188 16, 214 10 C244 2, 274 18, 304 10 C334 5, 362 14, 400 10',
  },
  {
    id: 'vocals',
    label: '04  VOX',
    color: 'rgba(139,165,190,0.36)',
    offsetY: 54,
    delay: '210ms',
    wave: 'M0 10 Q22 10 40 6 Q58 2 76 12 Q94 20 116 9 Q142 0 168 11 Q196 20 222 8 Q250 1 278 12 Q306 18 336 9 Q368 4 400 10',
  },
]

const WORDMARK_STEMS = [
  { id: 's1', color: 'rgba(139,165,190,0.45)', startY: -34, startScale: 1.03, delay: '60ms' },
  { id: 's2', color: 'rgba(217,204,168,0.45)', startY: -12, startScale: 1.015, delay: '120ms' },
  { id: 's3', color: 'rgba(250,249,246,0.35)', startY: 12, startScale: 1.015, delay: '180ms' },
  { id: 's4', color: 'rgba(139,165,190,0.38)', startY: 34, startScale: 1.03, delay: '240ms' },
]

/**
 * "Stem Bounce -> Master Print" cinematic studio entrance:
 * No left-to-right loading sweep. Four separate audio stem layers & typographic
 * planes converge vertically along the Y-axis, locking into one crisp, solid
 * SetlistMaster master print, then parting via a symmetrical gatefold seam.
 */
export function LandingIntro({ onLiftStart, onComplete }: LandingIntroProps) {
  const [phase, setPhase] = useState<'stems' | 'locked' | 'exit' | 'done'>('stems')
  const [statusLabel, setStatusLabel] = useState('BOUNCING STEMS · 01/04')
  const [meterLabel, setMeterLabel] = useState('−14.2 dB')

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setPhase('done')
      onLiftStart?.()
      onComplete?.()
      return
    }

    const t1 = setTimeout(() => {
      setStatusLabel('BOUNCING STEMS · 02/04')
      setMeterLabel('−9.6 dB')
    }, 260)
    const t2 = setTimeout(() => {
      setStatusLabel('BOUNCING STEMS · 03/04')
      setMeterLabel('−4.8 dB')
    }, 520)
    const t3 = setTimeout(() => {
      setStatusLabel('SUMMING MASTER · 04/04')
      setMeterLabel('−1.2 dB')
    }, 780)
    const tLock = setTimeout(() => {
      setPhase('locked')
      setStatusLabel('MASTER PRINTED')
      setMeterLabel('0.0 dB TP')
    }, 1060)
    const tExit = setTimeout(() => {
      setPhase('exit')
      onLiftStart?.()
    }, 1480)
    const tDone = setTimeout(() => {
      setPhase('done')
      onComplete?.()
    }, 2280)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      clearTimeout(tLock)
      clearTimeout(tExit)
      clearTimeout(tDone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSkip = () => {
    if (phase === 'exit' || phase === 'done') return
    setPhase('exit')
    onLiftStart?.()
    setTimeout(() => {
      setPhase('done')
      onComplete?.()
    }, 680)
  }

  if (phase === 'done') return null

  return (
    <div
      onClick={handleSkip}
      role="presentation"
      aria-hidden="true"
      className={cn(
        'sl-intro-overlay fixed inset-0 z-[150] cursor-pointer select-none overflow-hidden flex items-center justify-center',
        phase === 'exit' && 'pointer-events-none'
      )}
    >
      {/* Split Gatefold Panels */}
      <div
        className={cn(
          'absolute inset-x-0 top-0 h-1/2 bg-[#111110]',
          phase === 'exit' && 'sl-gate-top-exit'
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(250,249,246,0.75) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      <div
        className={cn(
          'absolute inset-x-0 bottom-0 h-1/2 bg-[#111110]',
          phase === 'exit' && 'sl-gate-bottom-exit'
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(250,249,246,0.75) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Delicate Analog Film Grain */}
      <svg
        className={cn(
          'pointer-events-none absolute inset-0 w-full h-full opacity-[0.04] mix-blend-screen transition-opacity duration-400',
          phase === 'exit' && 'opacity-0'
        )}
      >
        <filter id="sl-stem-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="2"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#sl-stem-grain)" />
      </svg>

      {/* Subtle Warm-Brass & Slate Center Bloom */}
      <div
        className={cn(
          'sl-studio-glow pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[360px] rounded-full blur-[120px] transition-opacity duration-500',
          phase === 'exit' && 'opacity-0'
        )}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(142,115,52,0.24) 0%, rgba(53,70,89,0.14) 50%, transparent 78%)',
        }}
      />

      {/* Horizontal Center Bus Seam (pulses softly when stems lock & on gatefold exit) */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-[#D9CCA8]/80 to-transparent opacity-0',
          phase === 'locked' && 'sl-bus-lock-flash',
          phase === 'exit' && 'sl-seam-flash'
        )}
      />

      {/* Master Print Corner Brackets & Live dB Console Header */}
      <div
        className={cn(
          'sl-brackets pointer-events-none absolute inset-6 sm:inset-10 transition-opacity duration-350',
          phase === 'exit' && 'opacity-0'
        )}
      >
        <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-[#FAF9F6]/20" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-[#FAF9F6]/20" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-[#FAF9F6]/20" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-[#FAF9F6]/20" />

        <div className="absolute top-0 left-8 right-8 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[#A5A29A]/90 leading-none pt-1">
          <span className="hidden sm:inline">48kHz · 24-bit</span>
          <span
            className={cn(
              'transition-colors duration-300',
              phase === 'locked' ? 'text-[#D9CCA8]' : 'text-[#FAF9F6]/85'
            )}
          >
            {statusLabel}
          </span>
          <span className="tabular-nums text-[#8BA5BE]">{meterLabel}</span>
        </div>

        <div className="absolute bottom-0 inset-x-0 flex items-center justify-center text-[9.5px] font-mono uppercase tracking-[0.26em] text-[#A5A29A]/45">
          Click pentru a intra
        </div>
      </div>

      {/* Center Stage: Converging Waveform Stems + Layered Wordmark Sum */}
      <div
        className={cn(
          'relative z-10 flex flex-col items-center justify-center w-full max-w-[780px] px-6',
          phase === 'exit' && 'sl-studio-center-exit'
        )}
      >
        {/* 4 Audio Stem Waveform Lanes converging into the center Master Bus */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 sm:inset-x-10 top-1/2 -translate-y-1/2 h-[160px] flex items-center justify-center"
        >
          {STEM_LANES.map((stem) => (
            <div
              key={stem.id}
              className="sl-stem-lane absolute inset-x-0 flex items-center gap-3"
              style={{
                ['--stem-y' as string]: `${stem.offsetY}px`,
                animationDelay: stem.delay,
              }}
            >
              <span className="hidden sm:inline-block w-20 text-[9px] font-mono tracking-[0.16em] text-[#A5A29A]/65 shrink-0">
                {stem.label}
              </span>
              <svg
                viewBox="0 0 400 20"
                fill="none"
                className="w-full h-5"
                preserveAspectRatio="none"
              >
                <path
                  d={stem.wave}
                  stroke={stem.color}
                  strokeWidth="1"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ))}
        </div>

        {/* Layered Typographic Stems Summing into Solid "SetlistMaster" */}
        <div className="relative py-2 flex items-center justify-center">
          {/* 4 Converging Stem Wordmark Planes */}
          {WORDMARK_STEMS.map((layer) => (
            <span
              key={layer.id}
              aria-hidden="true"
              className="sl-wordmark-stem absolute inset-0 flex items-center justify-center text-[clamp(2.25rem,5.5vw,4.4rem)] font-extrabold tracking-[-0.042em] leading-none whitespace-nowrap pointer-events-none"
              style={{
                color: layer.color,
                ['--stem-y' as string]: `${layer.startY}px`,
                ['--stem-scale' as string]: String(layer.startScale),
                animationDelay: layer.delay,
              }}
            >
              SetlistMaster
            </span>
          ))}

          {/* Final Solid Master Print Wordmark (condenses vertically & sharpens into focus) */}
          <span
            className={cn(
              'sl-wordmark-master relative block text-[clamp(2.25rem,5.5vw,4.4rem)] font-extrabold leading-none text-[#FAF9F6] whitespace-nowrap',
              phase === 'locked' && 'sl-wordmark-master-locked'
            )}
          >
            SetlistMaster
          </span>
        </div>

        {/* Subtle Centered Stereo Lock Indicator (appears only when stems lock!) */}
        <div
          className={cn(
            'mt-7 flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.24em] transition-all duration-500',
            phase === 'locked'
              ? 'opacity-100 translate-y-0 text-[#D9CCA8]'
              : 'opacity-45 translate-y-1 text-[#A5A29A]'
          )}
        >
          <span className="w-6 h-px bg-current opacity-50" />
          <span>{phase === 'locked' ? 'Master Bus Locked' : 'Summing 4 Stems'}</span>
          <span className="w-6 h-px bg-current opacity-50" />
        </div>
      </div>
    </div>
  )
}
