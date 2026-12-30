import type { ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import { getLayersBounds, unionBounds, type Bounds } from './boardGeometry'
import { getBoardSongs, inReadingOrder, keyRowsOf, pairWithRows, toLayoutItem, type BoardSong } from './boardSongs'
import { counted } from './romanian'
import { buildStructuredSetlistLayers, computeNextToExistingOrigin } from './smartChords'

export type Direction = 'horizontal' | 'vertical'

const GAP: Record<Direction, number> = { horizontal: 76, vertical: 64 }
const HEADER_HEIGHT = 34
/** What a placed program has besides its songs: its name above them and the arrows between them */
export const TRIMMING_RE = /^slb-.*-(header|arrow-\d+)$/

export interface BoardState {
  /** Songs of the program that are not on its board, in program order */
  missing: ProgramSong[]
  /** The drawing of each row that has one */
  drawn: Map<string, BoardSong>
  /** How the songs are laid now; null when fewer than two are there */
  direction: Direction | null
  /** The songs stand on the board in another order than in the program */
  isReordered: boolean
  /** The songs still stand in one line, in order, as the app has placed them */
  isNeat: boolean
}

/** What of a program is on its board, and how. `layers` are only those of that board. */
export function boardStateOf(layers: CanvasLayer[], rows: ProgramSong[], songs: Song[]): BoardState {
  const drawn = pairWithRows(getBoardSongs(layers, songs), keyRowsOf(rows)).byItem
  const inOrder = rows.flatMap(({ item }) => drawn.get(item.id) ?? [])
  const [first, second] = inOrder
  const isReordered = inReadingOrder(inOrder).some((s, i) => s !== inOrder[i])
  const isLine = (at: 'x' | 'y') => inOrder.every((s) => Math.abs(s.bounds[at] - first.bounds[at]) <= 2)
  return {
    missing: rows.filter(({ item }) => !drawn.has(item.id)),
    drawn,
    direction: !second
      ? null
      : Math.abs(second.bounds.x - first.bounds.x) > Math.abs(second.bounds.y - first.bounds.y)
        ? 'horizontal'
        : 'vertical',
    isReordered,
    isNeat: inOrder.length > 0 && !isReordered && (isLine('x') || isLine('y')),
  }
}

interface ArrangeOptions {
  boardId: string
  layers: CanvasLayer[]
  rows: ProgramSong[]
  songs: Song[]
  direction: Direction
  title: string
}

/** Layers that take the place of others on a board */
export interface Arrangement {
  removeIds: string[]
  add: CanvasLayer[]
}

const shifted = (layers: CanvasLayer[], dx: number, dy: number) =>
  layers.map((l) => ({ ...l, x: Math.round(l.x + dx), y: Math.round(l.y + dy) }))

export const isInside = ({ x, y, width, height }: Bounds, box: Bounds) => {
  const cx = x + width / 2
  const cy = y + height / 2
  return cx >= box.x - 40 && cx <= box.x + box.width + 40 && cy >= box.y - 40 && cy <= box.y + box.height + 40
}

const overlap = (a: Bounds, b: Bounds) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** A heading with the number of its song in the program */
export const withNumber = (heading: CanvasLayer, order: number): CanvasLayer => ({
  ...heading,
  content: {
    ...heading.content,
    text: String(heading.content.text).replace(/^\d{2}(?=\s{2})/, String(order).padStart(2, '0')),
  },
})

/** Songs that are not on the board yet, each as a card at 0, 0; all of the same width */
function newCards(rows: ProgramSong[], boardId: string, startZ: number) {
  const build = (row: ProgramSong, i: number, cardWidth?: number) =>
    buildStructuredSetlistLayers({
      songs: [toLayoutItem(row)],
      boardId,
      startX: 0,
      startY: 0,
      direction: 'horizontal',
      startZ: startZ + i * 1000,
      cardWidth,
    })
  const widest = Math.max(0, ...rows.map((row, i) => build(row, i).bounds.width))
  return new Map(rows.map((row, i) => [row.item.id, build(row, i, widest).layers]))
}

/**
 * The whole program in one line, in its order. Songs already on the board are moved together with
 * what was written on them; everything else of the user stays where it is.
 */
export function arrangeProgram({ boardId, layers, rows, songs, direction, title }: ArrangeOptions): Arrangement {
  if (rows.length === 0) return { removeIds: [], add: [] }
  const { drawn, missing } = boardStateOf(layers, rows, songs)
  const topZ = Math.max(0, ...layers.map((l) => l.z_index))
  const cards = newCards(missing, boardId, topZ + 2)

  const trimmings = layers.filter((l) => TRIMMING_RE.test(l.id))
  // Songs that left the program keep their place too
  const ofSongs = new Set(getBoardSongs(layers, songs).flatMap((s) => [...s.layerIds]))
  const free = layers.filter((l) => !ofSongs.has(l.id) && !trimmings.includes(l))
  const moved = new Set<string>()

  const blocks = rows.map(({ item, order }) => {
    const song = drawn.get(item.id)
    if (!song) return cards.get(item.id)!
    const own = layers.filter(
      (l) =>
        !moved.has(l.id) &&
        (song.layerIds.has(l.id) || (free.includes(l) && isInside(getLayersBounds([l])!, song.bounds)))
    )
    own.forEach((l) => moved.add(l.id))
    return own.map((l) => (l.id === song.headingId ? withNumber(l, order) : l))
  })

  const boxes = blocks.map((block) => getLayersBounds(block)!)
  const staying = layers.filter((l) => !moved.has(l.id) && !trimmings.includes(l))
  const present = unionBounds([...drawn.values()].map((s) => s.bounds))
  const isAcross = direction === 'horizontal'
  const length = boxes.reduce((sum, b) => sum + (isAcross ? b.width : b.height) + GAP[direction], -GAP[direction])
  const breadth = Math.max(...boxes.map((b) => (isAcross ? b.height : b.width)))
  const area = (x: number, y: number): Bounds => ({
    x,
    y,
    width: isAcross ? length : breadth,
    height: HEADER_HEIGHT + (isAcross ? breadth : length),
  })

  let origin = present ? { x: present.x, y: present.y - HEADER_HEIGHT } : computeNextToExistingOrigin(staying, direction)
  // Nothing is laid over what the user has put there
  if (staying.some((l) => overlap(getLayersBounds([l])!, area(origin.x, origin.y)))) {
    origin = computeNextToExistingOrigin(staying, direction)
  }

  const batch = `slb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const base = { song_id: boardId, rotation: 0, z_index: topZ + 1, is_locked: false }
  const add: CanvasLayer[] = [
    {
      ...base,
      id: `${batch}-header`,
      type: 'TEXT',
      content: {
        text: `${title.trim()}  •  ${counted(rows.length, 'piesă', 'piese')}`,
        fontSize: 14,
        fill: '#6F6D66',
        fontFamily: 'JetBrains Mono',
        fontStyle: 'bold',
      },
      x: origin.x,
      y: origin.y,
    },
  ]

  let x = origin.x
  let y = origin.y + HEADER_HEIGHT
  blocks.forEach((block, i) => {
    const box = boxes[i]
    add.push(...shifted(block, x - box.x, y - box.y))
    if (i < blocks.length - 1) {
      add.push({
        ...base,
        id: `${batch}-arrow-${i}`,
        type: 'SHAPE',
        content: { shapeType: 'arrow', stroke: '#8BA5BE', strokeDark: '#8BA5BE', strokeWidth: 2, fill: '#8BA5BE' },
        x: Math.round(isAcross ? x + box.width + 14 : x + box.width / 2),
        y: Math.round(isAcross ? y + 42 : y + box.height + 12),
        width: isAcross ? GAP.horizontal - 28 : 0,
        height: isAcross ? 0 : GAP.vertical - 24,
      })
    }
    if (isAcross) x += box.width + GAP.horizontal
    else y += box.height + GAP.vertical
  })

  return { removeIds: [...trimmings.map((l) => l.id), ...moved], add }
}

/** Only the songs that are not on the board yet. Songs the user has laid by hand are not moved. */
export function placeMissing(options: ArrangeOptions): Arrangement {
  const { boardId, layers, rows, songs, direction } = options
  const { missing, drawn, isNeat, direction: current } = boardStateOf(layers, rows, songs)
  if (drawn.size === 0 || isNeat) return arrangeProgram({ ...options, direction: current ?? direction })
  const { x, y } = computeNextToExistingOrigin(layers, direction)
  return {
    removeIds: [],
    add: buildStructuredSetlistLayers({
      boardId,
      startX: x,
      startY: y,
      direction,
      songs: missing.map(toLayoutItem),
      startZ: Math.max(0, ...layers.map((l) => l.z_index)) + 1,
    }).layers,
  }
}
