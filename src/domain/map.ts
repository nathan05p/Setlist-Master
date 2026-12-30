import type { Program } from './model'
import { isDate } from './program'

/** The cards of the map start here: a month, the programs without a day, or a group made by the user */
export interface Hub {
  id: string
  kind: 'month' | 'undated' | 'group'
  /** AAAA-LL for a month, the name for a group */
  title: string
}

export interface MapGroup {
  id: string
  title: string
}

/** A wire drawn by hand; the ones from a month to its programs come from their dates */
export interface MapLink {
  from: string
  to: string
}

export interface Point {
  x: number
  y: number
}

export interface Wire extends MapLink {
  isOwn: boolean
}

export const HUB_SIZE = { width: 240, height: 72 }
export const CARD_SIZE = {
  tabla: { width: 256, height: 190 },
  // An A4 page
  fir: { width: 156, height: 220 },
}
const GAP = 36
const FIRST_CARD_X = HUB_SIZE.width + 60
const PER_ROW = 6
/** Room above the cards of a band, where the wires run before they come down into each card */
const LANE = 60

export const UNDATED = 'undated'
export const monthId = (month: string) => `month:${month}`

/** Now and what follows first, then the groups, and the past from the newest to the oldest */
export function hubsOf(programs: Program[], groups: MapGroup[], links: MapLink[], today: string): Hub[] {
  const now = today.slice(0, 7)
  const [year, month] = now.split('-').map(Number)
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
  const linkedMonths = links.filter((l) => l.from.startsWith('month:')).map((l) => l.from.slice(6))
  const months = [
    ...new Set([now, next, ...linkedMonths, ...programs.flatMap((p) => (isDate(p.date) ? [p.date.slice(0, 7)] : []))]),
  ].sort()
  const asHub = (title: string): Hub => ({ id: monthId(title), kind: 'month', title })
  const hasUndated = programs.some((p) => !isDate(p.date) && !links.some((l) => l.to === p.id))
  return [
    ...months.filter((m) => m >= now).map(asHub),
    ...groups.map((g): Hub => ({ ...g, kind: 'group' })),
    ...(hasUndated ? [{ id: UNDATED, kind: 'undated' as const, title: '' }] : []),
    ...months.filter((m) => m < now).reverse().map(asHub),
  ]
}

/** Every wire between a hub and a program that are both there */
export function wiresOf(programs: Program[], hubs: Hub[], links: MapLink[]): Wire[] {
  const hubIds = new Set(hubs.map((h) => h.id))
  const programIds = new Set(programs.map((p) => p.id))
  const own = links.filter((l) => hubIds.has(l.from) && programIds.has(l.to))
  const fromDates = programs.flatMap((p): Wire[] => {
    if (isDate(p.date)) return [{ from: monthId(p.date.slice(0, 7)), to: p.id, isOwn: false }]
    return own.some((l) => l.to === p.id) ? [] : [{ from: UNDATED, to: p.id, isOwn: false }]
  })
  const isKnown = (l: MapLink) => fromDates.some((w) => w.from === l.from && w.to === l.to)
  return [...fromDates, ...own.filter((l) => !isKnown(l)).map((l) => ({ ...l, isOwn: true }))]
}

/** Where each card stands when nobody has moved it: one band for each hub, its programs beside it */
export function arrange(programs: Program[], hubs: Hub[], wires: Wire[]): Record<string, Point> {
  const places: Record<string, Point> = {}
  const byId = new Map(programs.map((p) => [p.id, p]))
  let top = 0
  for (const hub of hubs) {
    const own = wires
      .filter((w) => w.from === hub.id && !places[w.to])
      .map((w) => byId.get(w.to)!)
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    let x = FIRST_CARD_X
    let y = top + LANE
    let rowHeight = 0
    own.forEach((program, i) => {
      if (i && i % PER_ROW === 0) {
        x = FIRST_CARD_X
        y += rowHeight + GAP
        rowHeight = 0
      }
      const size = CARD_SIZE[program.lastView]
      places[program.id] = { x, y }
      x += size.width + GAP
      rowHeight = Math.max(rowHeight, size.height)
    })
    const height = own.length ? y + rowHeight - top : HUB_SIZE.height
    places[hub.id] = { x: 0, y: top }
    top += height + GAP * 2
  }
  return places
}
