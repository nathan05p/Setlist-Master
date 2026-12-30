/** Pointers of the board. The white one of the system is lost on paper, so these are ink with a rim of light. */
export type BoardCursor = 'default' | 'grab' | 'grabbing' | 'crosshair' | 'cell'

interface Drawing {
  /** The point that presses, in the 32 x 32 picture */
  at: [number, number]
  draw: (ink: string, rim: string) => string
}

const hand = (fingers: string, palm: string) => (ink: string, rim: string) =>
  `<g transform="translate(3 3) scale(1.08)" stroke-linecap="round" stroke-linejoin="round" fill="${rim}"><path d="${fingers}${palm}" stroke="${rim}" stroke-width="4.6"/><path d="${fingers}${palm}" stroke="${ink}" stroke-width="2"/></g>`

const DRAWINGS: Record<BoardCursor, Drawing> = {
  default: {
    at: [5, 4],
    draw: (ink, rim) =>
      `<path d="M5 4v20.5l5.4-5 3.5 8 3.9-1.7-3.5-7.8h7.4z" fill="${ink}" stroke="${rim}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>`,
  },
  grab: {
    at: [16, 15],
    draw: hand(
      'M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8',
      'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15'
    ),
  },
  grabbing: {
    at: [16, 17],
    draw: hand(
      'M18 11.5V9a2 2 0 0 0-4 0v1.4M14 10V8a2 2 0 0 0-4 0v2M10 9.9V9a2 2 0 0 0-4 0v5',
      'M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0'
    ),
  },
  crosshair: {
    at: [16, 16],
    draw: (ink, rim) =>
      ['4.6', '2']
        .map((width, i) => `<path d="M16 5v8M16 19v8M5 16h8M19 16h8M16 16h.01" stroke="${i ? ink : rim}" stroke-width="${width}" stroke-linecap="round"/>`)
        .join(''),
  },
  cell: {
    at: [16, 16],
    draw: (ink, rim) =>
      `<circle cx="16" cy="16" r="8" fill="none" stroke="${rim}" stroke-width="4.6"/><circle cx="16" cy="16" r="8" fill="none" stroke="${ink}" stroke-width="2"/>`,
  },
}

/** The value of the CSS `cursor`; the system's own pointer stays as the way out */
export function boardCursor(kind: BoardCursor, isDark: boolean): string {
  const [ink, rim] = isDark ? ['#FAF9F6', '#1A1A18'] : ['#1F1F1D', '#FFFFFF']
  const { at, draw } = DRAWINGS[kind]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">${draw(ink, rim)}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${at.join(' ')}, ${kind}`
}
