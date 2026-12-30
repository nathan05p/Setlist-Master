import type { ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import { isInside, TRIMMING_RE, withNumber, type Arrangement } from './boardArrange'
import { getLayerBounds, getLayersBounds, unionBounds, type Bounds } from './boardGeometry'
import { getBoardSongs, inReadingOrder, keyRowsOf, pairWithRows, type BoardSong } from './boardSongs'

/**
 * A board can be seen freely or as A4 pages, one under the other. On pages each layer remembers where
 * it stood before (`sheet`), so going back finds the free arrangement with what was changed meanwhile.
 */

/** A page in board units: lyrics of 18 units print at about 13 pt */
const PAGE_WIDTH = 827
const RATIO = 297 / 210
const MARGIN = 55
/** Kept above the content of a page for the name of the program and the number of the page */
const HEAD = 88
const GAP_BETWEEN = 44
const BESIDE = 80
const PILL = 8

export const isOnPages = (layers: CanvasLayer[]) => layers.some((l) => l.sheet)

const isFrame = (l: CanvasLayer) => l.type === 'SHAPE' && !!l.content?.isSongCard
/** On pages the page itself is the card of the song, and the order needs no arrows */
export const isHiddenOnPages = (l: CanvasLayer) => !!l.sheet && (isFrame(l) || /-arrow-\d+$/.test(l.id))

const heightOf = (width: number) => Math.round(width * RATIO)
const topOf = (page: number, width: number) => page * (heightOf(width) + GAP_BETWEEN)
const pageAt = (y: number, width: number) => Math.max(0, Math.floor(y / (heightOf(width) + GAP_BETWEEN)))

/** The pages of a board, from the first to the last one with something on it; none when it is free */
export function pagesOf(layers: CanvasLayer[]): Bounds[] {
  const width = layers.find((l) => l.sheet)?.sheet?.width
  if (!width) return []
  const last = Math.max(
    0,
    ...layers.map((l) => {
      const box = getLayerBounds(l)
      const center = box.x + box.width / 2
      return center >= 0 && center <= width ? pageAt(box.y + box.height, width) : 0
    })
  )
  return Array.from({ length: last + 1 }, (_, i) => ({ x: 0, y: topOf(i, width), width, height: heightOf(width) }))
}

/** The page on which something starts */
export const pageOf = (pages: Bounds[], { y }: Bounds): Bounds =>
  [...pages].reverse().find((p) => p.y <= y) ?? pages[0]

interface Piece {
  layers: CanvasLayer[]
  top: number
  bottom: number
  isHeading: boolean
}

/** The lines of a song, each with its chords: what a page must not cut through */
function linesOf(layers: CanvasLayer[]): Piece[] {
  const pieces: Piece[] = []
  const boxes = layers.map((l) => ({ l, box: getLayerBounds(l) })).sort((a, b) => a.box.y - b.box.y)
  for (const { l, box } of boxes) {
    const isHeading = l.type === 'TEXT' && /^\[.*\]$/.test(l.content.text || '')
    // Chords stand a little above their words
    const bottom = box.y + box.height + (l.type === 'CHORD' ? 12 : 0)
    const last = pieces.at(-1)
    if (last && !isHeading && box.y < last.bottom - 0.5) {
      last.layers.push(l)
      last.bottom = Math.max(last.bottom, bottom)
    } else pieces.push({ layers: [l], top: box.y, bottom, isHeading })
  }
  return pieces
}

/** Lines under one heading; they stay together when they fit on a page */
function partsOf(lines: Piece[]): Piece[][] {
  const parts: Piece[][] = []
  for (const line of lines) {
    if (line.isHeading || parts.length === 0) parts.push([line])
    else parts.at(-1)!.push(line)
  }
  return parts
}

/** How far down each line goes so that none is cut by the edge of a page. The song starts at `start`. */
function flow(lines: Piece[], start: number, width: number): Map<Piece, number> {
  const shifts = new Map<Piece, number>()
  const room = heightOf(width) - HEAD - MARGIN
  let shift = start - lines[0].top
  const put = (block: Piece[]) => {
    const top = block[0].top + shift
    const bottom = block.at(-1)!.bottom + shift
    const page = pageAt(top, width)
    const pageTop = topOf(page, width) + HEAD
    const pageEnd = topOf(page, width) + heightOf(width) - MARGIN
    const isTooLong = bottom - top > room
    if (block.length > 1 && isTooLong) {
      // The heading goes with its first line
      const first = block[0].isHeading ? 2 : 1
      put(block.slice(0, first))
      block.slice(first).forEach((line) => put([line]))
      return
    }
    if (bottom > pageEnd && top > pageTop + 1) shift += topOf(page + 1, width) + HEAD - top
    else if (top < pageTop) shift += pageTop - top
    block.forEach((line) => shifts.set(line, shift))
  }
  partsOf(lines).forEach(put)
  return shifts
}

const isDrawn = (l: CanvasLayer) => l.type === 'TEXT' || l.type === 'CHORD'

/** Puts a board on pages: each song on its own page, in the order of the program, what is left beside them */
export function layOnPages(layers: CanvasLayer[], rows: ProgramSong[], songs: Song[]): CanvasLayer[] {
  const free = layFree(layers, songs)
  if (free.length === 0) return free
  const drawings = getBoardSongs(free, songs)
  const { byItem, extras } = pairWithRows(drawings, keyRowsOf(rows))
  const order = [...rows.flatMap(({ item }) => byItem.get(item.id) ?? []), ...inReadingOrder(extras)]

  const ofSongs = new Set(drawings.flatMap((s) => [...s.layerIds]))
  const taken = new Set<string>()
  const keys = new Set(order.map((s) => s.key))
  const blocks = order.map((song) => {
    const own = free.filter(
      (l) =>
        song.layerIds.has(l.id) ||
        (!ofSongs.has(l.id) &&
          !taken.has(l.id) &&
          !TRIMMING_RE.test(l.id) &&
          (l.withSong && keys.has(l.withSong) ? l.withSong === song.key : isInside(getLayerBounds(l), song.bounds)))
    )
    own.forEach((l) => taken.add(l.id))
    return own
  })
  const loose = free.filter((l) => !taken.has(l.id) && !TRIMMING_RE.test(l.id))
  // A board without songs is a page of its own
  if (blocks.length === 0 && loose.length > 0) blocks.push(loose.splice(0))

  const inkOf = (block: CanvasLayer[]) => {
    const words = block.filter(isDrawn)
    return words.length ? words : block
  }
  // Titles and lyrics stand under each other on all pages; the pill of a first chord comes out to their left
  const leftOf = (ink: CanvasLayer[]) => {
    const words = ink.filter((l) => l.type === 'TEXT')
    return words.length ? getLayersBounds(words)!.x - PILL : getLayersBounds(ink)!.x
  }
  const widest = Math.max(
    0,
    ...blocks.map(inkOf).map((ink) => {
      const box = getLayersBounds(ink)!
      return box.x + box.width - leftOf(ink)
    })
  )
  const width = Math.max(PAGE_WIDTH, Math.ceil(widest + MARGIN * 2))

  const at = new Map<string, { x: number; y: number; width?: number; height?: number }>()
  let page = 0
  for (const block of blocks) {
    const ink = inkOf(block)
    const dx = MARGIN - leftOf(ink)
    const lines = linesOf(ink)
    const shifts = flow(lines, topOf(page, width) + HEAD, width)
    const move = (l: CanvasLayer, dy: number) => at.set(l.id, { x: Math.round(l.x + dx), y: Math.round(l.y + dy) })
    lines.forEach((line) => line.layers.forEach((l) => move(l, shifts.get(line)!)))
    for (const l of block) {
      if (at.has(l.id) || isFrame(l)) continue
      // A note goes with the line it was written next to
      const box = getLayerBounds(l)
      const middle = box.y + box.height / 2
      const away = (p: Piece) => Math.max(p.top - middle, middle - p.bottom, 0)
      move(l, shifts.get(lines.reduce((a, b) => (away(b) < away(a) ? b : a)))!)
    }
    const top = topOf(page, width) + HEAD
    const bottom = Math.max(...lines.map((line) => line.bottom + shifts.get(line)!))
    block
      .filter(isFrame)
      .forEach((l) => at.set(l.id, { x: MARGIN - 12, y: top - 12, width: width - MARGIN * 2 + 24, height: Math.round(bottom - top + 24) }))
    page = pageAt(bottom, width) + 1
  }

  const besideBox = getLayersBounds(loose)
  loose.forEach((l) =>
    at.set(l.id, { x: Math.round(l.x - besideBox!.x + width + BESIDE), y: Math.round(l.y - besideBox!.y) })
  )

  const orderOf = new Map(rows.map(({ item, order: n }) => [byItem.get(item.id)?.headingId, n]))
  return free.map((l) => {
    const place = at.get(l.id) ?? { x: MARGIN, y: 44 }
    const from = { x: l.x, y: l.y, ...(isFrame(l) && { width: l.width, height: l.height }) }
    const number = orderOf.get(l.id)
    return { ...(number ? withNumber(l, number) : l), ...place, sheet: { width, from, at: { x: place.x, y: place.y } } }
  })
}

/** The move most of these layers have made; a line moved by itself inside its song is not that */
function commonMove(layers: CanvasLayer[]) {
  const counts = new Map<string, number>()
  for (const { x, y, sheet } of layers) {
    if (!sheet?.at) continue
    const move = `${Math.round(x - sheet.at.x)} ${Math.round(y - sheet.at.y)}`
    counts.set(move, (counts.get(move) ?? 0) + 1)
  }
  const [most = '0 0'] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
  const [x, y] = most.split(' ').map(Number)
  return { x, y }
}

/** The free board again: everything where it was, with what was moved, written or added on the pages */
export function layFree(layers: CanvasLayer[], songs: Pick<Song, 'id' | 'title'>[]): CanvasLayer[] {
  if (!isOnPages(layers)) return layers
  const known = layers.filter((l) => l.sheet?.from && l.sheet.at)
  const drawings = getBoardSongs(layers, songs)
  const songOf = new Map<string, BoardSong>()
  drawings.forEach((s) => s.layerIds.forEach((id) => songOf.set(id, s)))

  // What was put in the empty part of a page belongs to the song on that page
  const { width } = layers.find((l) => l.sheet)!.sheet!
  const down = [...drawings].sort((a, b) => a.bounds.y - b.bounds.y)
  const ownerOf = (l: CanvasLayer) => {
    if (songOf.has(l.id) || TRIMMING_RE.test(l.id)) return undefined
    const box = getLayerBounds(l)
    const center = box.x + box.width / 2
    if (center < 0 || center > width) return undefined
    const page = pageAt(box.y + box.height / 2, width)
    return down.findLast((s) => pageAt(s.bounds.y, width) <= page)
  }

  // A whole song moved to another place on the pages is not moved on the free board
  const moveOf = new Map(drawings.map((s) => [s, commonMove(layers.filter((l) => s.layerIds.has(l.id)))]))
  const freeOf = (l: CanvasLayer) => {
    const { from, at } = l.sheet!
    const song = songOf.get(l.id)
    const move = (song && !isHiddenOnPages(l) && moveOf.get(song)) || { x: 0, y: 0 }
    return isHiddenOnPages(l)
      ? { x: from!.x, y: from!.y }
      : { x: from!.x + l.x - at!.x - move.x, y: from!.y + l.y - at!.y - move.y }
  }

  const done = new Map<string, CanvasLayer>()
  const put = (l: CanvasLayer, x: number, y: number) => {
    const { sheet, withSong: _, ...rest } = l
    const size = isFrame(l) && sheet?.from ? { width: sheet.from.width, height: sheet.from.height } : {}
    done.set(l.id, { ...rest, ...size, x, y })
  }
  known.forEach((l) => {
    const { x, y } = freeOf(l)
    put(l, x, y)
  })

  // Songs placed while on pages have no place on the free board yet: they go under the others
  for (const song of drawings) {
    const own = layers.filter((l) => song.layerIds.has(l.id))
    if (own.some((l) => done.has(l.id))) continue
    const present = unionBounds([...done.values()].map(getLayerBounds))
    const dx = present ? Math.round(present.x - song.bounds.x) : 0
    const dy = present ? Math.round(present.y + present.height + 64 - song.bounds.y) : 0
    own.forEach((l) => put(l, l.x + dx, l.y + dy))
  }
  // Anything else added there keeps its place next to what it was put by
  for (const l of layers) {
    if (done.has(l.id)) continue
    const box = getLayerBounds(l)
    const song = songOf.get(l.id) ?? ownerOf(l)
    const near = known.filter((k) => !isHiddenOnPages(k) && (!song || songOf.get(k.id) === song))
    const away = (k: CanvasLayer) => {
      const other = getLayerBounds(k)
      return Math.hypot(
        Math.max(other.x - box.x - box.width, box.x - other.x - other.width, 0),
        Math.max(other.y - box.y - box.height, box.y - other.y - other.height, 0)
      )
    }
    const mate = near.length ? near.reduce((a, b) => (away(b) < away(a) ? b : a)) : null
    const to = mate && done.get(mate.id)!
    put(l, l.x + (to ? to.x - mate.x : 0), l.y + (to ? to.y - mate.y : 0))
  }

  return layers.map((l) => {
    const free = done.get(l.id)!
    const owner = ownerOf(l)
    if (!owner) return free
    const bounds = getLayersBounds([...owner.layerIds].map((id) => done.get(id)!))!
    return isInside(getLayerBounds(free), bounds) ? free : { ...free, withSong: owner.key }
  })
}

/** What to take off a board and what to put there, when a change made on its free form is shown on pages */
export function changeOnPages(
  layers: CanvasLayer[],
  { removeIds, add }: Arrangement,
  rows: ProgramSong[],
  songs: Song[]
): Arrangement {
  const kept = layFree(layers, songs).filter((l) => !removeIds.includes(l.id))
  return { removeIds: layers.map((l) => l.id), add: layOnPages([...kept, ...add], rows, songs) }
}

/** Changes when songs or lines come or go, which is when the pages have to be laid again */
export const pageContent = (layers: CanvasLayer[], songs: Pick<Song, 'id' | 'title'>[]) =>
  getBoardSongs(layers, songs)
    .map((s) => layers.filter((l) => l.type === 'TEXT' && s.layerIds.has(l.id)).map((l) => l.id).join())
    .sort()
    .join('|')
