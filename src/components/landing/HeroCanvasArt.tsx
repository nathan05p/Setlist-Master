'use client'

import React, { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface HeroCanvasArtProps {
  active?: boolean
}

/**
 * Ultra-minimalist architectural hero canvas:
 * Clean hairline grid + subtle dot board with a soft, smooth pale-white
 * spotlight highlight trailing the mouse cursor. No floating notes or icons.
 */
export function HeroCanvasArt({ active = true }: HeroCanvasArtProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const targetRef = useRef({ x: 50, y: 46, inside: false })
  const smoothRef = useRef({ x: 50, y: 46 })
  const [spot, setSpot] = useState({ x: 50, y: 46, visible: false })

  useEffect(() => {
    const parent = containerRef.current?.parentElement
    if (!parent) return

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const onMove = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect()
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100
      const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100
      targetRef.current = { x: px, y: py, inside: true }
      if (reduced) {
        setSpot({ x: px, y: py, visible: true })
      }
    }

    const onLeave = () => {
      targetRef.current.inside = false
      setSpot((prev) => ({ ...prev, visible: false }))
    }

    parent.addEventListener('pointermove', onMove)
    parent.addEventListener('pointerleave', onLeave)

    if (reduced) {
      return () => {
        parent.removeEventListener('pointermove', onMove)
        parent.removeEventListener('pointerleave', onLeave)
      }
    }

    let rafId = 0
    const tick = () => {
      const t = targetRef.current
      const s = smoothRef.current
      s.x += (t.x - s.x) * 0.12
      s.y += (t.y - s.y) * 0.12
      if (t.inside) {
        setSpot({ x: s.x, y: s.y, visible: true })
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      parent.removeEventListener('pointermove', onMove)
      parent.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none transition-opacity duration-1000',
        active ? 'opacity-100' : 'opacity-0'
      )}
    >
      {/* Clean subtle architectural board grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #FAF9F6 1px, transparent 1px), linear-gradient(to bottom, #FAF9F6 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* Soft pale-white glow following the cursor across the dark board */}
      <div
        className="absolute inset-0 transition-opacity duration-500 ease-out"
        style={{
          opacity: spot.visible ? 1 : 0,
          background: `radial-gradient(460px circle at ${spot.x}% ${spot.y}%, rgba(250, 249, 246, 0.095) 0%, rgba(250, 249, 246, 0.035) 38%, transparent 72%)`,
        }}
      />

      {/* Illuminated fine grid lines right beneath the cursor highlight */}
      <div
        className="absolute inset-0 transition-opacity duration-500 ease-out"
        style={{
          opacity: spot.visible ? 0.14 : 0,
          backgroundImage:
            'linear-gradient(to right, #FAF9F6 1px, transparent 1px), linear-gradient(to bottom, #FAF9F6 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          WebkitMaskImage: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, black 0%, transparent 78%)`,
          maskImage: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, black 0%, transparent 78%)`,
        }}
      />
    </div>
  )
}
