import { pairDrawnSongs } from '@/domain/pairing'
import { normalizeTitle, type ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import { formatChord, parseChord, transposeKeyName } from '@/lib/chordEngine'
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
  const byLooseTitle = new Map(titles.map((t) => [t.id, [t]]))
  for (const layer of loose) {
    if (titles.includes(layer) || (layer.type !== 'TEXT' && layer.type !== 'CHORD')) continue
    let owner: CanvasLayer | null = null
    let best = Infinity
    for (const t of titles) {
      const dx = layer.x - t.x
      const dy = layer.y - t.y
      if (dx < -40 || dx > 900 || dy < -12) continue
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
    const songRef = members.find((l) => l.songRef)?.songRef
    return {
      key,
      title,
      songId: songs.some((s) => s.id === songRef) ? songRef : byTitle.get(normalizeTitle(title))?.id,
      programItemId: members.find((l) => l.programItemId)?.programItemId,
      layerIds: new Set(members.map((l) => l.id)),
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

/** Which drawing belongs to which row; `extras` are the drawings no row claimed */
export function pairWithRows(
  onBoard: BoardSong[],
  rows: ProgramSong[]
): { byItem: Map<string, BoardSong>; extras: BoardSong[] } {
  const { byItem, extras } = pairDrawnSongs(
    onBoard,
    rows.map(({ item, song }) => ({ itemId: item.id, songId: song.id, title: song.title }))
  )
  const full = new Map(onBoard.map((b) => [b.key, b]))
  return {
    byItem: new Map([...byItem].map(([itemId, d]) => [itemId, full.get(d.key)!])),
    extras: extras.map((d) => full.get(d.key)!),
  }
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
  const { byItem, extras } = pairWithRows(getBoardSongs(layers, songs), rows)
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
    const lib = songs.find((s) => s.id === b.songId)
    ordered.push({
      key: b.key,
      title: b.title,
      songId: b.songId,
      songKey: lib?.original_key,
      bpm: lib?.tempo,
      meter: lib?.time_signature,
      bounds: b.bounds,
    })
  })

  return { layers: [...layers, ...extraLayers], songs: ordered }
}

type DisplayFormat = 'letters' | 'nashville' | 'solfege'

/** Returns a function giving the text of each chord in its own song's key and notation. */
export function createChordLabeler(
  layers: CanvasLayer[],
  songs: Song[],
  activeSongId: string | null,
  board: { boardKey: string; boardTranspose: number; boardDisplayFormat: DisplayFormat }
): (layer: CanvasLayer) => string {
  const songByLayer = new Map<string, Song>()
  for (const placed of getBoardSongs(layers, songs)) {
    const song = songs.find((s) => s.id === placed.songId)
    if (song) placed.layerIds.forEach((id) => songByLayer.set(id, song))
  }
  const activeSong = songs.find((s) => s.id === activeSongId)

  return (layer) => {
    const chord: string = layer.content.chord || ''
    const parsed = parseChord(chord)
    if (!parsed) return chord
    const song =
      songByLayer.get(layer.id) || songs.find((s) => s.id === layer.song_id) || activeSong
    const key = song?.original_key || board.boardKey || 'C'
    const steps = song ? song.transpose_steps || 0 : board.boardTranspose || 0
    const format: DisplayFormat =
      layer.content.display_format || song?.display_format || board.boardDisplayFormat || 'letters'
    return formatChord(
      parsed,
      steps,
      format === 'nashville' ? key : transposeKeyName(key, steps),
      format
    )
  }
}
