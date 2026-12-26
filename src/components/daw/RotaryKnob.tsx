'use client'

import React, { useEffect, useRef } from 'react'

interface RotaryKnobProps {
  label: string
  value: number
  min: number
  max: number
  unit?: string
  color?: string
  onChange: (next: number) => void
  onReset?: () => void
}

/**
 * Tactile Studio Rotary Knob inspired by OpenDaw FX rack macro knobs.
 * Drag vertically to dial smoothly; double-click to reset.
 */
export function RotaryKnob({
  label,
  value,
  min,
  max,
  unit = '',
  color = '#D9CCA8',
  onChange,
  onReset,
}: RotaryKnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null)
  const latestRef = useRef({ onChange, min, max })
  latestRef.current = { onChange, min, max }
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      cleanupRef.current?.()
    }
  }, [])

  const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(0.0001, max - min)))
  const angleDeg = -135 + ratio * 270

  const displayVal =
    Math.abs(max - min) >= 100
      ? Math.round(value)
      : Number(value.toFixed(1))

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    cleanupRef.current?.()
    dragRef.current = { startY: e.clientY, startVal: value }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointer/mouse events may not have an active pointerId to capture
    }

    const handleMove = (ev: PointerEvent | MouseEvent) => {
      if (!dragRef.current) return
      const dy = dragRef.current.startY - ev.clientY
      const { min: lo, max: hi, onChange: emit } = latestRef.current
      const range = hi - lo
      const next = Math.max(lo, Math.min(hi, dragRef.current.startVal + (dy / 110) * range))
      emit(next)
    }

    const handleEnd = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('mouseup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
      cleanupRef.current = null
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('mouseup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    cleanupRef.current = handleEnd
  }

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onDoubleClick={() => onReset?.()}
        onPointerDown={startDrag}
        onKeyDown={(e) => {
          const step = (max - min) / 40
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault()
            onChange(Math.min(max, value + step))
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault()
            onChange(Math.max(min, value - step))
          }
        }}
        title={`${label} — trage sus/jos sau dublu-click pentru reset`}
        className="w-10 h-10 rounded-full cursor-ns-resize touch-none flex items-center justify-center relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8BA5BE]"
      >
        <svg viewBox="0 0 40 40" className="w-10 h-10 pointer-events-none">
          {/* Outer track arc */}
          <circle
            cx="20"
            cy="20"
            r="16"
            fill="#141413"
            stroke="rgba(250,249,246,0.16)"
            strokeWidth="2"
          />
          <circle
            cx="20"
            cy="20"
            r="12"
            fill="#1F1F1D"
            stroke="rgba(250,249,246,0.08)"
            strokeWidth="1"
          />
          {/* Value indicator needle */}
          <g transform={`rotate(${angleDeg} 20 20)`}>
            <line
              x1="20"
              y1="20"
              x2="20"
              y2="6.5"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
      <span className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#C8C5BA] leading-none">
        {label}
      </span>
      <span className="text-[9px] font-mono tabular-nums text-[#8BA5BE] leading-none">
        {displayVal}
        {unit}
      </span>
    </div>
  )
}
