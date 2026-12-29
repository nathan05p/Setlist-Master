import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

/** The part of the width, on each side, where a tap changes the step */
const EDGE = 0.15
const TAP_REACH = 10
const SWIPE_REACH = 50
/** For this long after a fast swipe the browser sends no click for a tap */
const AFTER_SWIPE = 700

/**
 * Swipes and taps on the sheet. A swipe is sideways, by one finger; moving up or down, or two
 * fingers, are left to the browser, and so is everything but a tap while the page is enlarged.
 */
export function useLiveTouch(onStep: (by: 1 | -1) => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null)
  const hasMoved = useRef(false)
  const swipedAt = useRef(-AFTER_SWIPE)
  const [isZoomed, setIsZoomed] = useState(false)

  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const read = () => setIsZoomed(view.scale > 1.05)
    read()
    view.addEventListener('resize', read)
    return () => view.removeEventListener('resize', read)
  }, [])

  const tapAt = (x: number, target: EventTarget) => {
    if (!(target as Element).closest('[data-sheet], [data-after]')) return
    const view = window.visualViewport
    const part = (x - (view?.offsetLeft ?? 0)) / (view?.width ?? window.innerWidth)
    if (part <= EDGE) onStep(-1)
    else if (part >= 1 - EDGE) onStep(1)
  }

  return {
    /** Which movements the browser handles itself */
    touchAction: isZoomed ? 'manipulation' : 'pan-y pinch-zoom',
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        startRef.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null
        hasMoved.current = false
      },
      // The browser took it over, to scroll or to enlarge
      onPointerCancel: () => {
        startRef.current = null
      },
      onPointerUp: (e: PointerEvent) => {
        const start = startRef.current
        startRef.current = null
        if (!start) return
        const x = e.clientX - start.x
        const y = e.clientY - start.y
        const distance = Math.hypot(x, y)
        // A click follows a mouse that was dragged, and could count as a tap. For a finger the browser
        // tells them apart, and allows it to slip more.
        hasMoved.current = e.pointerType !== 'touch' && distance > TAP_REACH
        if (e.pointerType === 'mouse' || isZoomed) return
        if (Math.abs(x) >= SWIPE_REACH && Math.abs(x) > 2 * Math.abs(y)) {
          swipedAt.current = e.timeStamp
          onStep(x < 0 ? 1 : -1)
        } else if (distance <= TAP_REACH && e.timeStamp - swipedAt.current < AFTER_SWIPE) {
          tapAt(e.clientX, e.target)
          // Should the click come after all, the step is already made
          hasMoved.current = true
        }
      },
      onClick: (e: MouseEvent) => {
        if (!hasMoved.current) tapAt(e.clientX, e.target)
      },
    },
  }
}
