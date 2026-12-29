import type { OldData, OldLibrary } from '@/domain/migration'
import { getBoardSongs, inReadingOrder, type BoardSong } from '@/lib/boardSongs'
import { isRaw, isSavedValue, type Raw, type SavedValue } from '@/lib/safeStorage'
import {
  CANVAS_KEY,
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
  WORKSPACE_STORAGE_KEY,
} from '@/lib/storageKeys'
import { isSavedCanvas } from '@/store/useCanvasStore'
import type { CanvasLayer } from '@/types/canvas'
import { LEGACY_SAMPLES } from './legacySamples'

/** Saved data that is there but cannot be understood. The message is for the user. */
export class UnreadableDataError extends Error {
  constructor(what: string) {
    super(`Nu am putut citi ${what} de pe acest dispozitiv. Datele tale nu au fost modificate.`)
  }
}

const SONGS = 'biblioteca de piese'
const ORDER = 'ordinea pieselor'
const BOARDS = 'tablele'

/** Where saved values are read from: this browser, or a copy that is only being looked at */
export type Source = Pick<Storage, 'getItem'>

/** The value a store saved under this key; null only when there is none */
export function readSaved(key: string, what: string, from: Source = localStorage): SavedValue | null {
  const saved = from.getItem(key)
  if (saved === null) return null
  let value: unknown
  try {
    value = JSON.parse(saved)
  } catch {
    throw new UnreadableDataError(what)
  }
  if (!isSavedValue(value)) throw new UnreadableDataError(what)
  return { state: value.state, version: value.version }
}

/** A list that is missing is empty; anything else in its place is damage */
export function listIn(holder: Raw, field: string, what: string): unknown[] {
  const value = holder[field] ?? []
  if (!Array.isArray(value)) throw new UnreadableDataError(what)
  return value
}

function readLibrary(from?: Source): OldLibrary | null {
  const saved = readSaved(OLD_LIBRARY_KEY, SONGS, from)
  if (!saved) return null
  const lists = {
    songs: listIn(saved.state, 'songs', SONGS),
    folders: listIn(saved.state, 'folders', SONGS),
    boards: listIn(saved.state, 'boards', SONGS),
  }
  // The migration trusts no field inside them
  return lists as OldLibrary
}

/** The widget of each board, with its songs still in it */
function readWidgets(from?: Source): [boardId: string, widget: Raw][] {
  const byBoard = readSaved(OLD_ORDER_KEY, ORDER, from)?.state.byBoard ?? {}
  if (!isRaw(byBoard)) throw new UnreadableDataError(ORDER)
  return Object.entries(byBoard).filter((entry): entry is [string, Raw] => isRaw(entry[1]))
}

/** The saved boards; null only when there are none. Also used after the migration, as the key stays. */
export function readCanvas(from?: Source): { saved: SavedValue; layers: Raw[] } | null {
  const saved = readSaved(CANVAS_KEY, BOARDS, from)
  if (!saved) return null
  if (!isSavedCanvas(saved)) throw new UnreadableDataError(BOARDS)
  return { saved, layers: saved.state.layers as Raw[] }
}

interface DrawnBoard {
  layers: CanvasLayer[]
  songs: BoardSong[]
}

/** Every board that has layers, with the songs on it as the app finds them today */
function drawnBoards(layers: Raw[], library: OldLibrary | null): Map<string, DrawnBoard> {
  const songs = ((library ?? LEGACY_SAMPLES).songs as unknown[])
    .filter(isRaw)
    .map((s) => ({ id: s.id as string, title: typeof s.title === 'string' ? s.title : '' }))
  const byBoard = new Map<string, CanvasLayer[]>()
  for (const layer of layers) {
    if (typeof layer.song_id !== 'string') continue
    const board = byBoard.get(layer.song_id) ?? []
    board.push(layer as unknown as CanvasLayer)
    byBoard.set(layer.song_id, board)
  }
  return new Map(
    [...byBoard].map(([id, board]) => [
      id,
      { layers: board, songs: inReadingOrder(getBoardSongs(board, songs)) },
    ])
  )
}

/** Only decides which program counts as opened last, so damage here is not worth stopping for */
function readOpenProgramId(from?: Source): string | null {
  try {
    const state = readSaved(WORKSPACE_STORAGE_KEY, '', from)?.state ?? {}
    const id = state.currentBoardId || state.currentSetlistId || state.currentSongId
    return typeof id === 'string' ? id : null
  } catch {
    return null
  }
}

/** Everything the app saved before programs existed. Throws rather than leave out damaged content. */
export function readOldData(from?: Source): OldData {
  const library = readLibrary(from)
  const canvas = readCanvas(from)
  const layers = canvas?.layers ?? []
  const order = readWidgets(from).map(([id, widget]) => [
    id,
    { ...widget, items: listIn(widget, 'items', ORDER) },
  ])
  const drawn = [...drawnBoards(layers, library)].map(([id, { songs }]) => [
    id,
    songs.map(({ key, title, songId }) => ({ key, title, songId })),
  ])
  return {
    library,
    order: Object.fromEntries(order),
    drawn: Object.fromEntries(drawn),
    boardTranspose: (canvas?.saved.state.boardTranspose ?? 0) as number,
    openProgramId: readOpenProgramId(from),
  }
}

/** The chords and cues the user added to the chord panel, which the old library key also held */
export function readCustomDraggables(from?: Source): Raw {
  const saved = readSaved(OLD_LIBRARY_KEY, SONGS, from)?.state.customDraggables
  return isRaw(saved) ? saved : {}
}

/** Where each board keeps its song list and how it looks, without the songs */
export const readBoardWidgets = (from?: Source): Record<string, Raw> =>
  Object.fromEntries(
    readWidgets(from).map(([id, widget]) => {
      const rest = { ...widget }
      delete rest.items
      return [id, rest]
    })
  )

/**
 * The saved boards with each drawing tied to its row: programId -> drawn key -> row id.
 * Null when there is nothing to change.
 */
export function tieDrawingsToRows(
  placements: Record<string, Record<string, string>>,
  from?: Source
): string | null {
  const canvas = readCanvas(from)
  if (!canvas) return null
  const { saved, layers } = canvas

  const rowOf = new Map<unknown, string>()
  for (const [boardId, board] of drawnBoards(layers, readLibrary(from))) {
    for (const song of board.songs) {
      const itemId = placements[boardId]?.[song.key]
      if (!itemId) continue
      board.layers.filter((l) => song.layerIds.has(l.id)).forEach((l) => rowOf.set(l, itemId))
    }
  }

  let changed = false
  const tied = layers.map((layer) => {
    // A tie already there was left by a migration that did not finish
    if (layer.programItemId === rowOf.get(layer)) return layer
    changed = true
    const next: Raw = { ...layer, programItemId: rowOf.get(layer) }
    if (!next.programItemId) delete next.programItemId
    return next
  })
  if (!changed) return null
  return JSON.stringify({ ...saved, state: { ...saved.state, layers: tied } })
}
