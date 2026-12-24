'use client'

import React, { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface LandingIntroProps {
  onLiftStart?: () => void
  onComplete?: () => void
}

/**
 * Signature "Opening Downbeat" entrance curtain:
 * 1. Brief 4-beat tempo bar pulse & wordmark mask reveal (~680ms)
 * 2. Dual-layer architectural curtain wipe (Slate Navy → Stage Teal with Glacial Blue edge)
 * 3. Unmounts cleanly once complete; skippable on click & bypassed on prefers-reduced-motion.
 */
export function LandingIntro({ onLiftStart, onComplete }: LandingIntroProps) {
  const [phase, setPhase] = useState<'count' | 'exit' | 'done'>('count')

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

    const liftTimer = setTimeout(() => {
      setPhase('exit')
      onLiftStart?.()
    }, 760)

    const doneTimer = setTimeout(() => {
      setPhase('done')
      onComplete?.()
    }, 1620)

    return () => {
      clearTimeout(liftTimer)
      clearTimeout(doneTimer)
    }
    // Intentionally run once on landing mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSkip = () => {
    if (phase === 'done') return
    setPhase('exit')
    onLiftStart?.()
    setTimeout(() => {
      setPhase('done')
      onComplete?.()
    }, 450)
  }

  if (phase === 'done') return null

  return (
    <div
      onClick={handleSkip}
      role="presentation"
      className="sl-intro-overlay fixed inset-0 z-[150] cursor-pointer select-none overflow-hidden"
    >
      {/* Trailing secondary curtain layer (Stage Pine Teal depth wipe) */}
      <div
        className={cn(
          'sl-curtain-secondary absolute inset-0 bg-[#3A5A5E]',
          phase === 'exit' && 'sl-curtain-exit'
        )}
      />

      {/* Primary curtain layer (Deep Slate Navy) with luminous bottom horizon edge */}
      <div
        className={cn(
          'sl-curtain-primary absolute inset-0 bg-[#2E3440] flex items-center justify-center border-b-2 border-[#8FB3C8]',
          phase === 'exit' && 'sl-curtain-exit'
        )}
      >
        {/* Subtle vertical architectural hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #8FB3C8 1px, transparent 1px)',
            backgroundSize: '120px 100%',
          }}
        />

        {/* Center Brand & Count-In Visual */}
        <div
          className={cn(
            'relative z-10 flex flex-col items-center gap-6 px-6',
            phase === 'exit' && 'sl-intro-content-exit'
          )}
        >
          {/* Animated Tempo Mark + Masked Wordmark */}
          <div className="flex items-center gap-4">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="w-10 h-10 sm:w-11 sm:h-11 shrink-0"
            >
              <rect
                x="4"
                y="14"
                width="5.5"
                height="16"
                rx="2.75"
                fill="#8FB3C8"
                className="sl-intro-bar"
                style={{ animationDelay: '0ms' }}
              />
              <rect
                x="15.25"
                y="6"
                width="5.5"
                height="24"
                rx="2.75"
                fill="#E6EBEF"
                className="sl-intro-bar"
                style={{ animationDelay: '130ms' }}
              />
              <rect
                x="26.5"
                y="10"
                width="5.5"
                height="20"
                rx="2.75"
                fill="#8FB3C8"
                className="sl-intro-bar"
                style={{ animationDelay: '260ms' }}
              />
            </svg>

            <div className="overflow-hidden">
              <span className="sl-intro-word block text-[clamp(1.9rem,4vw,2.75rem)] font-extrabold tracking-[-0.035em] text-[#E6EBEF] leading-none">
                SetlistMaster
              </span>
            </div>
          </div>

          {/* Count-in tempo line + 4 crisp beat dots */}
          <div className="w-[210px] sm:w-[240px] flex flex-col gap-3">
            <div className="h-[2px] w-full bg-[#8FB3C8]/20 overflow-hidden rounded-full">
              <div className="sl-intro-line h-full w-full bg-[#8FB3C8]" />
            </div>

            <div className="flex items-center justify-between px-0.5">
              {[0, 1, 2, 3].map((beat) => (
                <span
                  key={beat}
                  className={cn(
                    'sl-intro-beat rounded-full',
                    beat === 0
                      ? 'w-2 h-2 bg-[#E6EBEF]'
                      : 'w-1.5 h-1.5 bg-[#8FB3C8]'
                  )}
                  style={{ animationDelay: `${beat * 150}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
