'use client'

import React, { useEffect, useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { BrandMark } from '@/components/landing/LandingMotion'
import { cn } from '@/lib/utils'

const EQ_BARS = [
  { delay: '0ms', height: 'h-3.5' },
  { delay: '90ms', height: 'h-5' },
  { delay: '180ms', height: 'h-6' },
  { delay: '120ms', height: 'h-4.5' },
  { delay: '45ms', height: 'h-3' },
]

/**
 * Cinematic "Console Gatefold & Aperture Reveal" transition when entering
 * Studio Hub, Virtual Canvas, or Live Stage mode.
 */
export function StudioTransitionOverlay() {
  const studioTransition = useWorkspaceStore((s) => s.studioTransition)
  const clearStudioTransition = useWorkspaceStore((s) => s.clearStudioTransition)
  const [phase, setPhase] = useState<'closing' | 'hold' | 'opening'>('closing')

  useEffect(() => {
    if (!studioTransition) return

    setPhase('closing')

    const { id, onMidpoint } = studioTransition

    // Swap underlying view once obsidian shutters have cleanly met
    const tMid = setTimeout(() => {
      setPhase('hold')
      onMidpoint()
    }, 330)

    // Part the gatefold shutters to unveil the ready Studio workspace
    const tOpen = setTimeout(() => {
      setPhase('opening')
    }, 450)

    // Unmount cleanly after shutters clear viewport
    const tDone = setTimeout(() => {
      clearStudioTransition(id)
    }, 980)

    return () => {
      clearTimeout(tMid)
      clearTimeout(tOpen)
      clearTimeout(tDone)
    }
  }, [studioTransition, clearStudioTransition])

  if (!studioTransition) return null

  const isOpening = phase === 'opening'
  const isBrass = studioTransition.accent === 'brass'

  return (
    <div
      key={studioTransition.id}
      role="presentation"
      aria-hidden="true"
      className={cn(
        'sl-studio-transition-overlay fixed inset-0 z-[200] select-none overflow-hidden flex items-center justify-center',
        isOpening && 'pointer-events-none'
      )}
    >
      {/* Top Gatefold Shutter */}
      <div
        className={cn(
          'absolute inset-x-0 top-0 h-1/2 bg-[#111110] border-b border-white/[0.06]',
          isOpening ? 'sl-shutter-top-out' : 'sl-shutter-top-in'
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(250,249,246,0.75) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Bottom Gatefold Shutter */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 h-1/2 bg-[#111110] border-t border-white/[0.06]',
          isOpening ? 'sl-shutter-bottom-out' : 'sl-shutter-bottom-in'
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(250,249,246,0.75) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Ambient Studio Radial Bloom */}
      <div
        className={cn(
          'pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[300px] rounded-full blur-[110px] transition-opacity duration-300',
          isOpening ? 'opacity-0' : 'opacity-100'
        )}
        style={{
          background: isBrass
            ? 'radial-gradient(ellipse at center, rgba(142,115,52,0.34) 0%, rgba(53,70,89,0.14) 55%, transparent 78%)'
            : 'radial-gradient(ellipse at center, rgba(139,165,190,0.28) 0%, rgba(142,115,52,0.14) 55%, transparent 78%)',
        }}
      />

      {/* Expanding Concentric Acoustic Pulse Ring */}
      <div
        className={cn(
          'sl-studio-ring pointer-events-none absolute left-1/2 top-1/2 w-[360px] h-[360px] rounded-full border',
          isBrass ? 'border-[#D9CCA8]/30' : 'border-[#8BA5BE]/30'
        )}
      />

      {/* Center Bus Hairline Seam Pulse on Reveal */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px opacity-0',
          isBrass
            ? 'bg-gradient-to-r from-transparent via-[#D9CCA8]/90 to-transparent'
            : 'bg-gradient-to-r from-transparent via-[#8BA5BE]/90 to-transparent',
          isOpening && 'sl-seam-flash'
        )}
      />

      {/* Center Studio Console Emblem */}
      <div
        className={cn(
          'relative z-10 flex flex-col items-center text-center px-6',
          isOpening ? 'sl-studio-badge-out' : 'sl-studio-badge-in'
        )}
      >
        <div className="flex items-center gap-3 mb-3">
          <BrandMark tone="light" className="w-9 h-7" />
          <div className="flex items-end gap-[3px] h-6" aria-hidden="true">
            {EQ_BARS.map((bar, idx) => (
              <span
                key={idx}
                className={cn(
                  'sl-eq-bar w-[3px] rounded-full',
                  bar.height,
                  idx % 2 === 0
                    ? isBrass
                      ? 'bg-[#D9CCA8]'
                      : 'bg-[#8BA5BE]'
                    : 'bg-[#FAF9F6]/80'
                )}
                style={{ animationDelay: bar.delay }}
              />
            ))}
          </div>
        </div>

        <p className="text-[clamp(1.65rem,3.6vw,2.4rem)] font-extrabold tracking-[-0.04em] text-[#FAF9F6] leading-none">
          {studioTransition.label}
        </p>

        <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10">
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full animate-pulse',
              isBrass ? 'bg-[#D9CCA8]' : 'bg-[#9BB099]'
            )}
          />
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-[#C8C5BA]">
            {studioTransition.sublabel}
          </span>
        </div>
      </div>
    </div>
  )
}
