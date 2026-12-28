import type { CanvasLayer } from '@/types/canvas'

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

let measureCtx: CanvasRenderingContext2D | null | undefined

function measureTextWidth(text: string, fontSize: number, family: string, style: string): number {
  if (measureCtx === undefined) {
    measureCtx =
      typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  }
  const lines = text.split('\n')
  if (!measureCtx) return Math.max(...lines.map((l) => l.length)) * fontSize * 0.56
  measureCtx.font = `${style} ${fontSize}px "${family}", sans-serif`
  return Math.max(...lines.map((l) => measureCtx!.measureText(l).width))
}

/** Width of the pill drawn around a chord. Shared by the renderer and the layout maths. */
export function chordPillWidth(label: string, fontSize: number): number {
  return Math.max(label.length * fontSize * 0.68 + 16, 36)
}

/** Unrotated box a layer occupies in board coordinates. */
export function getLayerBounds(layer: CanvasLayer): Bounds {
  const { content } = layer
  const x = layer.x || 0
  const y = layer.y || 0

  switch (layer.type) {
    case 'TEXT': {
      const text: string = content?.text || ''
      const fontSize: number = content?.fontSize || 18
      return {
        x,
        y,
        width: measureTextWidth(
          text,
          fontSize,
          content?.fontFamily || 'Plus Jakarta Sans',
          content?.fontStyle || 'normal'
        ),
        height: text.split('\n').length * fontSize * (content?.lineHeight || 1.6),
      }
    }
    case 'CHORD': {
      const fontSize: number = content?.fontSize || 22
      return {
        x: x - 8,
        y: y - 4,
        width: chordPillWidth(content?.chord || '', fontSize),
        height: fontSize * 1.45,
      }
    }
    case 'DRAWING': {
      const points: number[] = content?.points || []
      if (points.length < 2) return { x, y, width: 0, height: 0 }
      const xs = points.filter((_, i) => i % 2 === 0)
      const ys = points.filter((_, i) => i % 2 === 1)
      const pad = (content?.strokeWidth || 4) / 2
      const minX = Math.min(...xs)
      const minY = Math.min(...ys)
      return {
        x: x + minX - pad,
        y: y + minY - pad,
        width: Math.max(...xs) - minX + pad * 2,
        height: Math.max(...ys) - minY + pad * 2,
      }
    }
    default: {
      const fallback =
        layer.type === 'NOTE' ? [180, 160] : layer.type === 'AUDIO' ? [320, 120] : [0, 0]
      const width = layer.width ?? fallback[0]
      const height = layer.height ?? fallback[1]
      return {
        x: Math.min(x, x + width),
        y: Math.min(y, y + height),
        width: Math.abs(width),
        height: Math.abs(height),
      }
    }
  }
}

export function unionBounds(boxes: Bounds[]): Bounds | null {
  if (boxes.length === 0) return null
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  }
}

export function getLayersBounds(layers: CanvasLayer[]): Bounds | null {
  return unionBounds(layers.map(getLayerBounds))
}

export interface FitOptions {
  viewport: { width: number; height: number }
  /** Space kept clear for toolbars around the content, in screen pixels */
  inset: { top: number; right: number; bottom: number; left: number }
  minScale?: number
  maxScale?: number
  /**
   * For content read downwards: start at the top and never shrink below this scale to fit the
   * height. The width always fits.
   */
  readingScale?: number
}

/** Stage scale and position that show `bounds` inside the free area of the viewport. */
export function fitBounds(
  bounds: Bounds,
  { viewport, inset, minScale = 0.25, maxScale = 1, readingScale }: FitOptions
): { scale: number; position: { x: number; y: number } } {
  const freeW = Math.max(80, viewport.width - inset.left - inset.right)
  const freeH = Math.max(80, viewport.height - inset.top - inset.bottom)
  const byWidth = freeW / Math.max(1, bounds.width)
  const byHeight = freeH / Math.max(1, bounds.height)
  const wanted =
    readingScale === undefined
      ? Math.min(byWidth, byHeight)
      : Math.min(byWidth, Math.max(byHeight, readingScale))
  const scale = Math.min(maxScale, Math.max(minScale, wanted))

  const leftoverX = freeW - bounds.width * scale
  const leftoverY = freeH - bounds.height * scale
  return {
    scale,
    position: {
      x: Math.round(inset.left + Math.max(0, leftoverX / 2) - bounds.x * scale),
      y: Math.round(inset.top + Math.max(0, readingScale === undefined ? leftoverY / 2 : 0) - bounds.y * scale),
    },
  }
}
