import { chartStamp } from '@/domain/chart'
import type { ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import { getLayersBounds } from './boardGeometry'
import { getBoardSongs, keyRowsOf, rowsOfDrawings, toLayoutItem, type BoardSong } from './boardSongs'
import { buildBoardSongDropLayers, buildStructuredSetlistLayers } from './smartChords'

export { chartStamp }

/** Ids the app gives to the pieces of a placed song: when it was placed, and which piece it is */
const BUILT_ID_RE = /(?:^|-)(?:sc|drop)-(\d+)-(?:.*-)?(?:title|roadmap|m?sec|cmt|m?ch|m?lyr|spch|mark)/
const builtAt = (layer: CanvasLayer) => Number(layer.id.match(BUILT_ID_RE)?.[1] ?? NaN)

interface Drawing {
  placed: BoardSong
  members: CanvasLayer[]
}

/**
 * The drawings that show each row: its own, or else the one paired with it, and other placements of
 * the same song. A copy duplicated by hand has no stamp and is left as the user made it.
 */
function drawingsByRow(layers: CanvasLayer[], rows: ProgramSong[], songs: Song[]): Map<string, Drawing[]> {
  const onBoard = getBoardSongs(layers, songs)
  const rowOf = rowsOfDrawings(onBoard, keyRowsOf(rows))
  const found = new Map<string, Drawing[]>()
  // Tied drawings first, so that a copy without a tie is not taken for the row's only drawing
  for (const placed of [...onBoard].sort((a, b) => Number(!!b.programItemId) - Number(!!a.programItemId))) {
    const itemId = rowOf.get(placed.key)?.itemId
    if (!itemId) continue
    const members = layers.filter((l) => placed.layerIds.has(l.id))
    const others = found.get(itemId) ?? []
    if (others.length && placed.programItemId !== itemId && !members.some((l) => l.chartStamp)) continue
    found.set(itemId, [...others, { placed, members }])
  }
  return found
}

/** Rows drawn on the board from a chart that has changed since. Old drawings have no stamp to compare. */
export function staleBoardSongs(
  layers: CanvasLayer[],
  rows: ProgramSong[],
  songs: Song[]
): { itemId: string; title: string }[] {
  if (!layers.some((l) => l.chartStamp)) return []
  const drawings = drawingsByRow(layers, rows, songs)
  return rows.flatMap(({ item, song }) => {
    // Replacing a full sheet with an empty one would help nobody
    if (!song.chart.trim()) return []
    const current = chartStamp(song.chart)
    const isStale = (drawings.get(item.id) ?? []).some(({ members }) =>
      members.some((l) => l.chartStamp && l.chartStamp !== current)
    )
    return isStale ? [{ itemId: item.id, title: song.title }] : []
  })
}

/** The pieces of a drawing that came from the chart; whatever the user added stays */
function builtPieces({ placed, members }: Drawing): CanvasLayer[] {
  const title = members.find((l) => l.id === placed.headingId)
  const pieces = members.filter(
    (l) => l.type === 'TEXT' || l.type === 'CHORD' || (l.type === 'SHAPE' && l.content?.isSongCard)
  )
  const placementId = members.find((l) => l.placementId)?.placementId
  if (placementId) return pieces.filter((l) => l.placementId === placementId)
  if (!title) return []

  const time = builtAt(title)
  // The outline under the title is made a moment before or after the rest
  const isSibling = (l: CanvasLayer) => Math.abs(builtAt(l) - time) <= 50
  if (title.groupId) {
    const group = pieces.filter((l) => l.groupId === title.groupId)
    return Number.isNaN(time) ? group : group.filter((l) => isSibling(l) || l.content?.isSongCard)
  }
  return Number.isNaN(time) ? [title] : pieces.filter((l) => l === title || isSibling(l))
}

/** The song drawn again from its chart, where it was; null when there is nothing to replace */
function redraw(drawing: Drawing, row: ProgramSong, boardId: string) {
  const old = builtPieces(drawing)
  const box = getLayersBounds(old)
  if (!box) return null

  const title = old.find((l) => l.id === drawing.placed.headingId)
  const frame = old.find((l) => l.type === 'SHAPE')
  const groupId = (title ?? old[0]).groupId
  const number = title?.content.text.match(/^(\d{2})\s{2}/)?.[1]
  const song = toLayoutItem(row)

  let made: CanvasLayer[]
  if (frame) {
    made = buildStructuredSetlistLayers({
      boardId,
      startX: 0,
      startY: 0,
      direction: 'horizontal',
      songs: [{ ...song, order: number ? Number(number) : song.order }],
      cardWidth: frame.width,
      includeConnectors: false,
    }).layers
  } else {
    made = buildBoardSongDropLayers(
      { ...song, title: number ? `${number}  ${song.title}` : song.title },
      boardId,
      0,
      0
    )
  }

  const madeBox = getLayersBounds(made)!
  let x = frame ? frame.x : box.x - madeBox.x
  const y = frame ? frame.y : box.y - madeBox.y
  // A song written by hand keeps its words, so the new sheet stands beside them
  const rest = drawing.members.filter((l) => !old.includes(l))
  if (title && old.length === 1 && rest.length) {
    const words = getLayersBounds(rest)!
    x = Math.max(x, words.x + words.width + 60 - madeBox.x)
  }

  const z = Math.min(...old.map((l) => l.z_index))
  return {
    removeIds: old.map((l) => l.id),
    add: made.map((l, i) => ({
      ...l,
      x: l.x + x,
      y: l.y + y,
      z_index: z + i,
      ...(groupId ? { groupId } : {}),
    })),
  }
}

/**
 * What to take off the board and what to put there so that a row shows its present chart.
 * `rows` are all the rows of the program: they say which drawing belongs to which row.
 */
export function rebuildBoardSong(
  layers: CanvasLayer[],
  row: ProgramSong,
  songs: Song[],
  boardId: string,
  rows: ProgramSong[] = [row]
): { removeIds: string[]; add: CanvasLayer[] } | null {
  if (!row.song.chart.trim()) return null
  const known = new Set(rows.map((r) => r.item.id))
  // Without the other rows, a drawing tied to one of them must not look free
  const mine = rows.length > 1 ? layers : layers.filter((l) => !l.programItemId || known.has(l.programItemId))
  const drawings = drawingsByRow(mine, rows, songs).get(row.item.id) ?? []
  const parts = drawings.flatMap((d) => redraw(d, row, boardId) ?? [])
  if (!parts.length) return null
  return {
    removeIds: parts.flatMap((p) => p.removeIds),
    add: parts.flatMap((p) => p.add),
  }
}
