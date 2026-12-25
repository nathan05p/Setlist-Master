'use client'

import React, { useRef } from 'react'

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
  const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(0.0001, max - min)))
  const angleDeg = -135 + ratio * 270

  const displayVal =
    Math.abs(max - min) >= 100
      ? Math.round(value)
      : Number(value.toFixed(1))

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
        onPointerDown={(e) => {
          dragRef.current = { startY: e.clientY, startVal: value }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return
          const dy = dragRef.current.startY - e.clientY
          const range = max - min
          const next = Math.max(
            min,
            Math.min(max, dragRef.current.startVal + (dy / 110) * range)
          )
          onChange(next)
        }}
        onPointerUp={() => {
          dragRef.current = null
        }}
        onKeyDown={(e) => {
          const step = (max - min) / 40
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            onChange(Math.min(max, value + step))
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            onChange(Math.max(min, value - step))
          }
        }}
        className="w-10 h-10 rounded-full cursor-ns-resize flex items-center justify-center relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8BA5BE]"
      >
        <svg viewBox="0 0 40 40" className="w-10 h-10">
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
