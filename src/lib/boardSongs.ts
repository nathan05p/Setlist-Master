import { pairDrawnSongs } from '@/domain/pairing'
import { normalizeTitle, type ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import { chordLabel, heardIn } from '@/domain/key'
import { parseChord, transposeKeyName } from '@/lib/chordEngine'
import { getLayersBounds, type Bounds } from '@/lib/boardGeometry'
import {
  buildStructuredSetlistLayers,
  computeNextToExistingOrigin,
  type SetlistSongLayoutItem,
} from '@/lib/smartChords'

/** One song as it sits on a board: its layers and the area they cover. */
export interface BoardSong {
  key: string
  title: string
  songId?: string
  /** The program row it was drawn for */
  programItemId?: string
  layerIds: Set<string>
  /** The layer with its title; a song can be left with only its frame */
  headingId?: string
  bounds: Bounds
}

/** "01  Oceans  (D)  •  66 BPM" => "Oceans" */
function parseTitleLayer(text: string): string {
  return text
    .split('\n')[0]
    .replace(/^\d{2}\s{2}/, '')
    .replace(/\s{2,}[(•].*$/, '')
    .trim()
}

const isFrame = (l: CanvasLayer) => l.type === 'SHAPE' && !!l.content?.isSongCard

/** Groups the layers of a board by song, including boards made before layers were tagged. */
export function getBoardSongs(
  layers: CanvasLayer[],
  songs: Pick<Song, 'id' | 'title'>[]
): BoardSong[] {
  // Backwards, so that the first song wins: arrangements made by the migration come after it
  const byTitle = new Map([...songs].reverse().map((s) => [normalizeTitle(s.title), s]))
  const titleOf = new Map(songs.map((s) => [s.id, normalizeTitle(s.title)]))
  const isTitle = (l: CanvasLayer) => {
    if (l.type !== 'TEXT' || !l.content?.text) return false
    if (/-title$/.test(l.id)) return true
    return (l.content.fontSize || 0) >= 20 && byTitle.has(normalizeTitle(parseTitleLayer(l.content.text)))
  }

  const placed = new Map<string, CanvasLayer[]>()
  const loose: CanvasLayer[] = []
  for (const layer of layers) {
    const key =
      layer.placementId ||
      (layer.groupId && /^slb-.*-song-\d+$/.test(layer.groupId) ? layer.groupId : null)
    if (key) placed.set(key, [...(placed.get(key) || []), layer])
    else loose.push(layer)
  }
  // Without a heading there is nothing to navigate to, so treat the pieces as loose layers
  for (const [key, members] of [...placed]) {
    if (!members.some((l) => isTitle(l) || isFrame(l))) {
      placed.delete(key)
      loose.push(...members)
    }
  }

  const titles = loose.filter(isTitle)
  const isOfSong = (l: CanvasLayer, title: CanvasLayer) =>
    titleOf.get(l.songRef ?? '') === normalizeTitle(parseTitleLayer(title.content.text))
  // A layer that knows its row does not go to the title of another one
  const mayOwn = (title: CanvasLayer, l: CanvasLayer) =>
    !l.programItemId ||
    (title.programItemId ? title.programItemId === l.programItemId : !l.songRef || isOfSong(l, title))
  const byLooseTitle = new Map(titles.map((t) => [t.id, [t]]))
  for (const layer of loose) {
    if (titles.includes(layer) || (layer.type !== 'TEXT' && layer.type !== 'CHORD')) continue
    let owner: CanvasLayer | null = null
    let best = Infinity
    for (const t of titles) {
      const dx = layer.x - t.x
      const dy = layer.y - t.y
      if (dx < -40 || dx > 900 || dy < -12 || !mayOwn(t, layer)) continue
      const distance = Math.max(0, dx) + dy * 0.6
      if (distance < best) {
        best = distance
        owner = t
      }
    }
    if (owner) byLooseTitle.get(owner.id)!.push(layer)
  }

  return [...placed, ...byLooseTitle].map(([key, members]) => {
    const heading = members.find(isTitle)
    const title = heading ? parseTitleLayer(heading.content.text) : 'Piesă'
    // A chord added next to an old drawing says nothing about the drawing itself
    const own = members.filter(
      (l) => placed.has(key) || l === heading || l.placementId || (!l.programItemId && isOfSong(l, heading!))
    )
    const songRef = own.find((l) => l.songRef)?.songRef
    return {
      key,
      title,
      songId: songs.some((s) => s.id === songRef) ? songRef : byTitle.get(normalizeTitle(title))?.id,
      programItemId: own.find((l) => l.programItemId)?.programItemId,
      layerIds: new Set(members.map((l) => l.id)),
      headingId: heading?.id,
      bounds: getLayersBounds(members)!,
    }
  })
}

/** Left to right, then down; songs less than 160 apart in height count as one line. */
export const inReadingOrder = (songs: BoardSong[]): BoardSong[] =>
  [...songs].sort((a, b) =>
    Math.abs(a.bounds.y - b.bounds.y) < 160 ? a.bounds.x - b.bounds.x : a.bounds.y - b.bounds.y
  )

/** A row as the board places it: always in the original key, the chords are transposed when shown */
export const toLayoutItem = ({ item, song, order, bpm, meter }: ProgramSong): SetlistSongLayoutItem => ({
  id: item.id,
  itemId: item.id,
  order,
  title: song.title,
  songKey: song.original_key,
  bpm,
  meter,
  chordChart: song.chart,
  note: item.note,
  pcoSongId: song.pco?.songId,
  librarySongId: song.id,
})

/** What a program row says about the key of its song */
export interface KeyRow {
  itemId: string
  songId: string
  title: string
  steps: number
}

export const keyRowsOf = (rows: ProgramSong[]): KeyRow[] =>
  rows.map(({ item, song }) => ({
    itemId: item.id,
    songId: song.id,
    title: song.title,
    steps: item.transpose,
  }))

/** Which drawing belongs to which row; `extras` are the drawings no row claimed */
export function pairWithRows(
  onBoard: BoardSong[],
  rows: Pick<KeyRow, 'itemId' | 'songId' | 'title'>[]
): { byItem: Map<string, BoardSong>; extras: BoardSong[] } {
  const { byItem, extras } = pairDrawnSongs(onBoard, rows)
  const full = new Map(onBoard.map((b) => [b.key, b]))
  return {
    byItem: new Map([...byItem].map(([itemId, d]) => [itemId, full.get(d.key)!])),
    extras: extras.map((d) => full.get(d.key)!),
  }
}

/** The row each drawing takes its key from, also when a row has several drawings */
export function rowsOfDrawings(onBoard: BoardSong[], rows: KeyRow[]): Map<string, KeyRow> {
  const { byItem, extras } = pairWithRows(onBoard, rows)
  const found = new Map<string, KeyRow>()
  for (const row of rows) {
    const drawn = byItem.get(row.itemId)
    if (drawn) found.set(drawn.key, row)
  }
  for (const drawn of extras) {
    const row =
      rows.find((r) => r.itemId === drawn.programItemId) ??
      rows.find((r) => r.songId === drawn.songId)
    if (row) found.set(drawn.key, row)
  }
  return found
}

export interface LiveSong {
  key: string
  /** The program row; missing for a song that is only drawn */
  itemId?: string
  title: string
  songId?: string
  songKey?: string | null
  bpm?: number | null
  meter?: string | null
  bounds: Bounds
}

/** The row that gives a song in Live its key; a drawing without a row follows the first one of its song */
export const rowOfLive = (song: LiveSong | undefined, rows: KeyRow[]): KeyRow | undefined =>
  song &&
  (rows.find((r) => r.itemId === song.itemId) ??
    rows.find((r) => !!song.songId && r.songId === song.songId))

export interface LiveProgram {
  layers: CanvasLayer[]
  songs: LiveSong[]
}

/**
 * Everything Live mode shows, in playing order. Songs that are in the program but were never
 * placed on the board get a temporary sheet next to it, so no song is ever missing on stage.
 */
export function buildLiveProgram(
  boardId: string,
  layers: CanvasLayer[],
  rows: ProgramSong[],
  songs: Song[]
): LiveProgram {
  const { byItem, extras } = pairWithRows(getBoardSongs(layers, songs), keyRowsOf(rows))
  const missing = rows.filter((r) => !byItem.has(r.item.id))

  let extraLayers: CanvasLayer[] = []
  if (missing.length > 0) {
    const origin = computeNextToExistingOrigin(layers, 'horizontal', 0, 0)
    extraLayers = buildStructuredSetlistLayers({
      boardId,
      startX: origin.x,
      startY: origin.y,
      direction: 'horizontal',
      startZ: layers.length + 1,
      includeConnectors: false,
      songs: missing.map((row) => ({
        ...toLayoutItem(row),
        chordChart: row.song.chart.trim() || '(Piesa nu are încă versuri sau acorduri)',
      })),
    }).layers
    const sheets = getBoardSongs(extraLayers, songs)
    missing.forEach((row, i) => byItem.set(row.item.id, sheets[i]))
  }

  const ordered: LiveSong[] = rows.map(({ item, song, bpm, meter }) => {
    const drawn = byItem.get(item.id)!
    return {
      key: drawn.key,
      itemId: item.id,
      title: song.title,
      // Its chords follow the song it was drawn from, which may not be the row's own arrangement
      songId: drawn.songId ?? song.id,
      songKey: song.original_key,
      bpm,
      meter,
      bounds: drawn.bounds,
    }
  })
  // Songs on the board that are not in the program follow it, in reading order
  inReadingOrder(extras).forEach((b) => {
    // Another drawing of a song from the program is played and transposed as its row
    const row = rows.find((r) => r.item.id === b.programItemId)
    const lib = row?.song ?? songs.find((s) => s.id === b.songId)
    ordered.push({
      key: b.key,
      itemId: row?.item.id,
      title: b.title,
      songId: b.songId,
      songKey: lib?.original_key,
      bpm: row ? row.bpm : lib?.tempo,
      meter: row ? row.meter : lib?.time_signature,
      bounds: b.bounds,
    })
  })

  return { layers: [...layers, ...extraLayers], songs: ordered }
}

type DisplayFormat = 'letters' | 'nashville' | 'solfege'

export interface LabelContext {
  songs: Song[]
  /** Rows of the open program; empty where there is none */
  rows: KeyRow[]
  activeSongId: string | null
  /** The chosen row, when the current song is in the program more than once */
  activeItemId?: string | null
  board: { boardKey: string; boardTranspose: number; boardDisplayFormat: DisplayFormat }
}

/** How the chord of a layer is read */
export interface Reading {
  /** The key it is written in; empty when its song has none */
  key: string
  steps: number
  format: DisplayFormat
  song?: Song
  /** It belongs to no song, so it follows whichever is chosen */
  isLoose: boolean
}

/** Returns a function telling which song and row a layer belongs to, and so how it is read. */
export function createReader(
  layers: CanvasLayer[],
  { songs, rows, activeSongId, activeItemId, board }: LabelContext
): (layer: CanvasLayer) => Reading {
  // Backwards, so that the first song wins: old shared links can hold the same song twice
  const byId = new Map([...songs].reverse().map((s) => [s.id, s]))
  const onBoard = getBoardSongs(layers, songs)
  const rowOf = rowsOfDrawings(onBoard, rows)
  const firstRowOf = (songId: string) => rows.find((r) => r.songId === songId)

  interface Source {
    /** The song it was drawn from: its chords are written in the key of this one */
    song?: Song
    row?: KeyRow
  }
  const drawn = new Map<string, Source>()
  for (const placed of onBoard) {
    const row = rowOf.get(placed.key)
    const song = byId.get(placed.songId ?? row?.songId ?? '')
    if (song || row) placed.layerIds.forEach((id) => drawn.set(id, { song, row }))
  }
  const ofSong = (songId?: string | null, itemId?: string | null): Source | undefined => {
    const song = byId.get(songId ?? '')
    if (!song) return undefined
    return {
      song,
      row: rows.find((r) => r.itemId === itemId && r.songId === song.id) ?? firstRowOf(song.id),
    }
  }
  const active = ofSong(activeSongId, activeItemId) ?? {}

  /** The layer's own tie counts when it is in no drawing, or beside the drawing of another row */
  const sourceOf = (layer: CanvasLayer): Source | undefined => {
    const inDrawing = drawn.get(layer.id)
    const row = rows.find((r) => r.itemId === layer.programItemId)
    if (row && inDrawing?.row !== row) return { song: byId.get(layer.songRef ?? '') ?? byId.get(row.songId), row }
    return inDrawing ?? ofSong(layer.songRef) ?? ofSong(layer.song_id)
  }

  return (layer) => {
    const source = sourceOf(layer)
    const { song, row } = source ?? active
    return {
      key: (song ? song.original_key : board.boardKey) || '',
      steps: row?.steps ?? (song ? song.transpose_steps || 0 : board.boardTranspose || 0),
      format:
        layer.content.display_format ||
        (row && byId.get(row.songId)?.display_format) ||
        song?.display_format ||
        board.boardDisplayFormat ||
        'letters',
      song,
      isLoose: !source,
    }
  }
}

/**
 * Returns a function giving the text of each chord in the key of its own program row, and of each
 * song title with the key that is heard.
 */
export function createChordLabeler(
  layers: CanvasLayer[],
  context: LabelContext
): (layer: CanvasLayer) => string {
  const read = createReader(layers, context)

  return (layer) => {
    const { key, steps, format, song } = read(layer)

    if (layer.type !== 'CHORD') {
      const { text = '', songKey } = layer.content
      if (!songKey || !song) return text
      // The key is the last thing in the title that can look like this
      const at = text.lastIndexOf(`(${songKey})`)
      const heard = transposeKeyName(song.original_key || songKey, steps)
      return at === -1 ? text : `${text.slice(0, at)}(${heard})${text.slice(at + songKey.length + 2)}`
    }

    const { chord = '', shownAs, shownIn } = layer.content
    if (shownAs && !shownIn) return shownAs
    if (shownAs && shownIn === heardIn(key, steps)) {
      if (format === 'letters') return shownAs
      if (!parseChord(key)) return chordLabel(shownAs, key, 0, format)
    }
    return chordLabel(chord, key, steps, format)
  }
}
