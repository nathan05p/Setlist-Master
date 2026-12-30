import { useCallback, useEffect, useRef, useState } from 'react'
import type { Point } from '@/domain/map'
import type { Bounds } from '@/lib/boardGeometry'

export interface View extends Point {
  scale: number
}

const MIN = 0.2
const MAX = 1.6
const GRID = 24
const clamp = (scale: number) => Math.min(MAX, Math.max(MIN, scale))

/** Where the map was left, for coming back to it from a program */
let left: View | null = null

/**
 * What part of the map is seen. Moving it changes only the two elements, so nothing is drawn again;
 * `view` follows when the movement ends.
 */
export function useMapView() {
  const rootRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const current = useRef<View>(left ?? { x: 40, y: 104, scale: 1 })
  const [view, setView] = useState(current.current)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)

  const apply = useCallback((next: View, isSmooth = false) => {
    current.current = left = next
    const root = rootRef.current
    const world = worldRef.current
    if (!root || !world) return
    world.style.transition = isSmooth ? 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)' : ''
    world.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.scale})`
    const small = GRID * next.scale
    const large = small * 5
    root.style.backgroundSize = `${large}px ${large}px, ${large}px ${large}px, ${small}px ${small}px, ${small}px ${small}px`
    root.style.backgroundPosition = `${next.x}px ${next.y}px`
    clearTimeout(settle.current)
    settle.current = setTimeout(() => setView(next), 90)
  }, [])

  useEffect(() => {
    // A phone shows less of the map, so it starts from further away
    if (!left && rootRef.current && rootRef.current.clientWidth < 640) apply({ x: 16, y: 84, scale: 0.62 })
    else apply(current.current)
    return () => clearTimeout(settle.current)
  }, [apply])

  /** From a place on the screen to one on the map */
  const toWorld = useCallback((client: Point): Point => {
    const box = rootRef.current!.getBoundingClientRect()
    const { x, y, scale } = current.current
    return { x: (client.x - box.left - x) / scale, y: (client.y - box.top - y) / scale }
  }, [])

  const zoomAt = useCallback(
    (factor: number, client?: Point, isSmooth = false) => {
      const box = rootRef.current!.getBoundingClientRect()
      const at = client
        ? { x: client.x - box.left, y: client.y - box.top }
        : { x: box.width / 2, y: box.height / 2 }
      const { x, y, scale } = current.current
      const next = clamp(scale * factor)
      apply({ scale: next, x: at.x - ((at.x - x) / scale) * next, y: at.y - ((at.y - y) / scale) * next }, isSmooth)
    },
    [apply]
  )

  const fit = useCallback(
    (bounds: Bounds) => {
      const { clientWidth, clientHeight } = rootRef.current!
      const scale = clamp(
        Math.min(1, (clientWidth - 64) / bounds.width, (clientHeight - 160) / bounds.height)
      )
      apply(
        {
          scale,
          x: (clientWidth - bounds.width * scale) / 2 - bounds.x * scale,
          y: 88 + Math.max(0, (clientHeight - 160 - bounds.height * scale) / 2) - bounds.y * scale,
        },
        true
      )
    },
    [apply]
  )

  // React listens to the wheel passively, so it could not keep the page from zooming
  useEffect(() => {
    const root = rootRef.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), { x: e.clientX, y: e.clientY })
      else {
        const { x, y, scale } = current.current
        const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY, 0] : [e.deltaX, e.deltaY]
        apply({ scale, x: x - dx, y: y - dy })
      }
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => root.removeEventListener('wheel', onWheel)
  }, [apply, zoomAt])

  return { rootRef, worldRef, current, view, apply, toWorld, zoomAt, fit }
}
