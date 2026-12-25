'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ScrollRevealProps {
  children: React.ReactNode
  className?: string
  delayMs?: number
  rootRef?: React.RefObject<HTMLElement | null>
}

export function ScrollReveal({
  children,
  className,
  delayMs = 0,
  rootRef,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true)
            observer.unobserve(entry.target)
          }
        }
      },
      {
        root: rootRef?.current || null,
        threshold: 0.02,
        rootMargin: '0px 0px 90px 0px',
      }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [rootRef])

  return (
    <div
      ref={ref}
      className={cn('sl-reveal', inView && 'sl-in-view', className)}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  )
}

/**
 * Minimalist dual-shape Studio BrandMark aligned with the canvas palette.
 */
export function BrandMark({
  className,
  tone = 'dark',
}: {
  className?: string
  tone?: 'dark' | 'light'
}) {
  const bg = tone === 'light' ? '#FAF9F6' : '#1F1F1D'
  const barMain = tone === 'light' ? '#1F1F1D' : '#FAF9F6'
  const barSide = tone === 'light' ? '#354659' : '#8BA5BE'
  const accent = '#8E7334'
  return (
    <svg
      viewBox="0 0 36 28"
      fill="none"
      aria-hidden="true"
      className={cn('w-9 h-7 shrink-0', className)}
    >
      <rect x="0.5" y="1.5" width="21" height="25" rx="7" fill={bg} />
      <rect x="5" y="12.5" width="2.8" height="8" rx="1.4" fill={barSide} />
      <rect x="9.8" y="7" width="2.8" height="14" rx="1.4" fill={barMain} />
      <rect x="14.6" y="10.5" width="2.8" height="10" rx="1.4" fill={accent} />
      <circle cx="29.5" cy="14" r="5.5" fill={barSide} />
      <circle cx="29.5" cy="14" r="2" fill={bg} />
    </svg>
  )
}

/**
 * Minimal rounded-diamond-inside-a-circle precision CTA button.
 */
export function DiamondCta({
  label,
  onClick,
  tone = 'dark',
  className,
}: {
  label: string
  onClick: () => void
  tone?: 'dark' | 'light' | 'mint'
  className?: string
}) {
  const ringClass =
    tone === 'light'
      ? 'border-[#FAF9F6]/35 text-[#FAF9F6] group-hover:border-[#FAF9F6] group-hover:bg-[#FAF9F6] group-hover:text-[#1F1F1D]'
      : tone === 'mint'
        ? 'border-[#354659]/35 text-[#354659] group-hover:border-[#354659] group-hover:bg-[#354659] group-hover:text-[#FAF9F6]'
        : 'border-[#1F1F1D]/25 text-[#1F1F1D] group-hover:border-[#1F1F1D] group-hover:bg-[#1F1F1D] group-hover:text-[#FAF9F6]'

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group inline-flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#354659] rounded-full pr-2',
        className
      )}
    >
      <span
        className={cn(
          'relative w-10 h-10 rounded-full border flex items-center justify-center transition-all duration-300',
          ringClass
        )}
      >
        <span
          aria-hidden="true"
          className="absolute inset-[7px] rounded-[4px] border border-current opacity-35 rotate-45 transition-transform duration-500 group-hover:rotate-[135deg]"
        />
        <ArrowRight className="w-4 h-4 relative z-10 transition-transform duration-300 group-hover:translate-x-0.5" />
      </span>
      <span className="text-[12.5px] font-bold uppercase tracking-[0.08em]">
        {label}
      </span>
    </button>
  )
}

/**
 * Clean minimalist accent underline SVG.
 */
export function SwooshUnderline({
  color = '#8BA5BE',
  className,
}: {
  color?: string
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 280 18"
      fill="none"
      aria-hidden="true"
      className={cn('w-full h-[10px] pointer-events-none', className)}
      preserveAspectRatio="none"
    >
      <path
        d="M3 13C66 5 156 3.5 277 10"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
        className="sl-swoosh-path"
      />
    </svg>
  )
}

/**
 * Minimal geometric starburst accent.
 */
export function StarburstBadge({
  color = '#8E7334',
  className,
}: {
  color?: string
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('w-8 h-8 shrink-0', className)}
    >
      <path
        d="M32 4L37.5 21.5L55 15.5L46.5 31L60 39.5L42.5 43.5L45.5 59.5L32 48L18.5 59.5L21.5 43.5L4 39.5L17.5 31L9 15.5L26.5 21.5L32 4Z"
        fill={color}
      />
    </svg>
  )
}
