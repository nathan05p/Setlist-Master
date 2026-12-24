'use client'

import React, { useEffect, useRef, useState } from 'react'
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
        rootMargin: '0px 0px 100px 0px',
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

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn('w-7 h-7 shrink-0', className)}
    >
      <rect width="28" height="28" rx="8" fill="#2E3440" />
      <rect x="6.5" y="13" width="3" height="8" rx="1.5" fill="#8FB3C8" />
      <rect x="12.5" y="7" width="3" height="14" rx="1.5" fill="#E6EBEF" />
      <rect x="18.5" y="10.5" width="3" height="10.5" rx="1.5" fill="#8FB3C8" />
    </svg>
  )
}
