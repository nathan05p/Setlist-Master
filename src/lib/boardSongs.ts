import type { CanvasLayer } from '@/types/canvas'
import type { Song } from '@/types/database'
import type { BoardSetlistItem } from '@/store/useBoardSetlistStore'
import { formatChord, parseChord, transposeKeyName } from '@/lib/chordEngine'
import { getLayersBounds, type Bounds } from '@/lib/boardGeometry'
import {
  buildStructuredSetlistLayers,
  computeNextToExistingOrigin,
  type SetlistSongLayoutItem,
} from '@/lib/smartChords'

const normalize = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ')

export const isSameTitle = (a: string, b: string) => normalize(a) === normalize(b)

/** One song as it sits on a board: its layers and the area they cover. */
export interface BoardSong {
  key: string
  title: string
  songId?: string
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
export function getBoardSongs(layers: CanvasLayer[], songs: Song[]): BoardSong[] {
  const byTitle = new Map(songs.map((s) => [normalize(s.title), s]))
  const isTitle = (l: CanvasLayer) => {
    if (l.type !== 'TEXT' || !l.content?.text) return false
    if (/-title$/.test(l.id)) return true
    return (l.content.fontSize || 0) >= 20 && byTitle.has(normalize(parseTitleLayer(l.content.text)))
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
      songId: songs.some((s) => s.id === songRef) ? songRef : byTitle.get(normalize(title))?.id,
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

/** The running order of a board: its own setlist widget first, otherwise the library setlist. */
export function getBoardProgram(
  boardId: string,
  items: BoardSetlistItem[],
  setlistSongIds: string[],
  songs: Song[]
): SetlistSongLayoutItem[] {
  if (items.length > 0) {
    return items.map((it) => {
      const lib =
        songs.find((s) => s.id === it.librarySongId) ||
        songs.find((s) => normalize(s.title) === normalize(it.title))
      return {
        id: it.id,
        itemId: it.id,
        boardId,
        title: it.title,
        songKey: it.songKey || lib?.original_key,
        bpm: it.bpm ?? lib?.tempo ?? null,
        meter: it.meter || lib?.time_signature || '4/4',
        lyrics: it.lyrics || lib?.lyrics || undefined,
        chordChart: it.chordChart || undefined,
        structure: it.structure ?? lib?.structure ?? null,
        note: it.note,
        pcoSongId: it.pcoSongId,
        librarySongId: lib?.id || it.librarySongId,
      }
    })
  }
  return setlistSongIds
    .map((id) => songs.find((s) => s.id === id))
    .filter((s): s is Song => Boolean(s))
    .map((s) => ({
      id: s.id,
      librarySongId: s.id,
      title: s.title,
      songKey: s.original_key,
      bpm: s.tempo,
      meter: s.time_signature || '4/4',
      lyrics: s.lyrics,
      structure: s.structure,
    }))
}

export interface LiveSong {
  key: string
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

const hasContent = (s: SetlistSongLayoutItem) =>
  !!(s.lyrics?.trim() || s.chordChart?.trim() || s.structure?.length)

/**
 * Everything Live mode shows, in playing order. Songs that are in the program but were never
 * placed on the board get a temporary sheet next to it, so no song is ever missing on stage.
 */
export function buildLiveProgram(
  boardId: string,
  layers: CanvasLayer[],
  program: SetlistSongLayoutItem[],
  songs: Song[]
): LiveProgram {
  const onBoard = getBoardSongs(layers, songs)
  const remaining = [...onBoard]
  const take = (item: SetlistSongLayoutItem) => {
    const idx = remaining.findIndex(
      (b) =>
        (!!item.librarySongId && b.songId === item.librarySongId) ||
        normalize(b.title) === normalize(item.title)
    )
    return idx === -1 ? null : remaining.splice(idx, 1)[0]
  }

  const slots = program.map((item, i) => ({ item, order: i + 1, found: take(item) }))
  const missing = slots.filter((s) => !s.found)

  let extraLayers: CanvasLayer[] = []
  let extraSongs: BoardSong[] = []
  if (missing.length > 0) {
    const origin = computeNextToExistingOrigin(layers, 'horizontal', 0, 0)
    extraLayers = buildStructuredSetlistLayers({
      boardId,
      startX: origin.x,
      startY: origin.y,
      direction: 'horizontal',
      startZ: layers.length + 1,
      includeConnectors: false,
      songs: missing.map(({ item, order }) => ({
        ...item,
        order,
        lyrics: hasContent(item) ? item.lyrics : '(Piesa nu are încă versuri sau acorduri)',
      })),
    }).layers
    extraSongs = getBoardSongs(extraLayers, songs)
  }

  const ordered: LiveSong[] = slots.map(({ item, found }) => {
    const source = found || extraSongs.shift()!
    return {
      key: source.key,
      title: item.title,
      songId: source.songId,
      songKey: item.songKey,
      bpm: item.bpm,
      meter: item.meter,
      bounds: source.bounds,
    }
  })
  // Songs on the board that are not in the program follow it, in reading order
  inReadingOrder(remaining).forEach((b) => {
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
