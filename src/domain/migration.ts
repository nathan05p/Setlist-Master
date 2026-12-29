import { composeChart, type OldSection } from './chart'
import { hasLines, ownChart, sameChart, type OldContent } from './chartMerge'
import { semitonesBetween } from './key'
import type { DisplayFormat, LibrarySong, Program, SongItem } from './model'
import { pairDrawnSongs, type DrawnSong } from './pairing'
import { normalizeTitle } from './program'

export interface OldSong {
  id: string
  user_id: string
  title: string
  original_key: string
  tempo: number | null
  time_signature: string | null
  lyrics: string | null
  structure: (OldSection & { id: string })[] | null
  has_track: boolean
  track_url: string | null
  created_at: string
  updated_at: string
  display_format?: DisplayFormat
  transpose_steps?: number
  theme?: string
}

export interface OldSetlist {
  id: string
  user_id: string
  folder_id: string | null
  name: string
  event_date: string | null
  details: string | null
  created_at: string
  songIds?: string[]
}

export interface OldFolder {
  id: string
  user_id: string
  name: string
  parent_id: string | null
  created_at: string
  setlists?: OldSetlist[]
}

export interface OldLibrary {
  songs: OldSong[]
  folders: OldFolder[]
  boards: { id: string; name: string; details?: string }[]
}

export interface OldOrderItem {
  id: string
  title: string
  songKey: string
  bpm: number | null
  meter: string
  note?: string
  pcoSongId?: string
  arrangementId?: string
  librarySongId?: string
  lyrics?: string
  chordChart?: string
  structure?: OldSection[] | null
}

export interface OldData {
  library: OldLibrary | null // null = it was never saved
  order: Record<string, { items: OldOrderItem[]; sourceLabel?: string }>
  /** Per board, in reading order. Every board that has layers is listed, even with no songs on it */
  drawn: Record<string, DrawnSong[]>
  /** One value for all boards, which moved the chords of every song the library did not have */
  boardTranspose: number
  openProgramId: string | null
}

const UNTITLED_SONG = 'Piesă fără titlu'
const UNTITLED_PROGRAM = 'Program fără nume'
const RECOVERED_PROGRAM = 'Program recuperat'

// Old data comes from localStorage, so no field can be trusted to have its type
type Raw = Record<string, unknown>
const isRaw = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const raw = (v: unknown): Raw => (isRaw(v) ? v : {})
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : [])
const text = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : ''
// parseFloat so that "66 bpm" still counts
const numeric = (v: unknown): number | null => {
  const n = parseFloat(text(v))
  return Number.isFinite(n) ? n : null
}
const positive = (v: unknown): number | null => {
  const n = numeric(v)
  return n !== null && n > 0 ? n : null
}
const own = (record: Raw, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined

const sectionsOf = (v: unknown): OldSection[] | null =>
  Array.isArray(v)
    ? list(v).map((s) => ({
        name: text(s.name).trim() || 'Secțiune',
        progression: text(s.progression) || null,
        lyrics: text(s.lyrics) || null,
      }))
    : null

function toDate(value: unknown): string | null {
  const day = text(value).match(/^\d{4}-\d{2}-\d{2}(?=$|T| )/)?.[0]
  if (!day) return null
  const time = Date.parse(`${day}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day) ? day : null
}

interface Stamp {
  now: string
  newId: () => string
}

/** The songs as they are collected: those of the old library first, then the ones made here */
interface Shelf extends Stamp {
  songs: LibrarySong[]
  byId: Map<string, LibrarySong>
  /** Lyrics and structure are needed again when a row has only one of the two */
  oldContent: Map<LibrarySong, OldContent>
  boardTranspose: number
}

/** The songs of the old library only, without any made during the migration */
interface Originals {
  songs: LibrarySong[]
  byId: Map<string, LibrarySong>
}

function findByTitle(songs: LibrarySong[], title: string): LibrarySong | undefined {
  const wanted = normalizeTitle(title)
  return wanted ? songs.find((s) => normalizeTitle(s.title) === wanted) : undefined
}

function addSong(shelf: Shelf, song: LibrarySong): LibrarySong {
  shelf.songs.push(song)
  shelf.byId.set(song.id, song)
  return song
}

const createSong = (shelf: Shelf, from: Partial<LibrarySong> & { title: string }) =>
  addSong(shelf, {
    id: shelf.newId(),
    user_id: 'local',
    original_key: '',
    tempo: null,
    time_signature: null,
    chart: '',
    notes: '',
    has_track: false,
    track_url: null,
    created_at: shelf.now,
    updated_at: shelf.now,
    ...from,
  })

function readSong(shelf: Shelf, s: Raw): void {
  const lyrics = text(s.lyrics)
  const structure = sectionsOf(s.structure)
  if (!text(s.id) && !text(s.title) && !lyrics && !structure?.length) return
  const steps = numeric(s.transpose_steps)
  const song = addSong(shelf, {
    id: text(s.id) && !shelf.byId.has(text(s.id)) ? text(s.id) : shelf.newId(),
    user_id: text(s.user_id) || 'local',
    title: text(s.title).trim() ? text(s.title) : UNTITLED_SONG,
    original_key: text(s.original_key).trim(),
    tempo: positive(s.tempo),
    time_signature: text(s.time_signature) || null,
    chart: composeChart(lyrics || null, structure),
    notes: text(s.notes),
    has_track: s.has_track === true,
    track_url: text(s.track_url) || null,
    created_at: text(s.created_at),
    updated_at: text(s.updated_at),
    ...(text(s.arrangement) && { arrangement: text(s.arrangement) }),
    ...(text(s.theme) && { theme: text(s.theme) }),
    ...(text(s.display_format) && { display_format: text(s.display_format) as LibrarySong['display_format'] }),
    ...(steps !== null && { transpose_steps: steps }),
  })
  shelf.oldContent.set(song, { lyrics, structure })
}

const songRow = (id: string, song: LibrarySong, transposeFrom = song): SongItem => ({
  id,
  kind: 'song',
  songId: song.id,
  transpose: transposeFrom.transpose_steps ?? 0,
  bpm: null,
  note: '',
  transitionAfter: '',
})

/** A row and what the board knows it as, for finding its drawing */
interface Row {
  row: SongItem
  pairSongId: string
  title: string
}

/** The board whose rows and drawings are being read */
interface Board {
  title: string
  /** How a song that was in no library was shown on it */
  look: Pick<LibrarySong, 'transpose_steps' | 'display_format'>
}

function boardLook(shelf: Shelf, originals: Originals, id: string): Board['look'] {
  // On a song's own board, that song decided for everything that had no song
  const { transpose_steps: steps = 0, display_format: format }: Board['look'] =
    originals.byId.get(id) ?? { transpose_steps: shelf.boardTranspose }
  return { ...(steps && { transpose_steps: steps }), ...(format && { display_format: format }) }
}

/** The song of a board row: the library one, or a separate arrangement when the row differs from it */
function songForItem(shelf: Shelf, item: Raw, match: LibrarySong | undefined, board: Board) {
  const title = text(item.title).trim()
  const note = text(item.note).trim()
  let chart = ownChart(
    { chordChart: text(item.chordChart), lyrics: text(item.lyrics), structure: sectionsOf(item.structure) },
    (match && shelf.oldContent.get(match)) || { lyrics: '', structure: null },
    match ? match.chart : null
  )
  if (!match && !title && !note && chart === null) return null

  if (match && chart !== null) {
    if (!hasLines(match.chart)) match.chart = chart
    if (sameChart(match.chart, chart)) chart = null
  }
  if (match && chart === null) return match

  const name = title || match?.title || UNTITLED_SONG
  const twin =
    chart === null
      ? undefined
      : shelf.songs.find((s) => normalizeTitle(s.title) === normalizeTitle(name) && sameChart(s.chart, chart!))
  if (twin) return twin

  const arrangement = note || (match ? `Varianta din ${board.title}` : '')
  return createSong(shelf, {
    title: name,
    original_key: text(item.songKey).trim() || match?.original_key || '',
    tempo: positive(item.bpm) ?? match?.tempo ?? null,
    time_signature: text(item.meter).trim() || (match?.time_signature ?? null),
    chart: chart ?? '',
    ...(arrangement && { arrangement }),
    ...(!match && board.look),
    ...(match?.theme && { theme: match.theme }),
    ...(match?.display_format && { display_format: match.display_format }),
    ...(match?.transpose_steps !== undefined && { transpose_steps: match.transpose_steps }),
  })
}

/** What the row says and neither its note nor the arrangement does */
function rowNote(item: Raw, song: LibrarySong): string {
  const note = text(item.note).trim()
  const title = text(item.title).trim()
  const meter = text(item.meter).trim()
  const parts = note && note !== song.arrangement ? [note] : []
  const said = new Set([song.arrangement ?? '', ...parts].map(normalizeTitle))
  const add = (part: string) => {
    if (said.has(normalizeTitle(part))) return
    said.add(normalizeTitle(part))
    parts.push(part)
  }
  if (title && normalizeTitle(title) !== normalizeTitle(song.title)) add(title)
  // The old widget stored 4/4 when no meter was known
  if (meter && meter !== '4/4' && meter !== song.time_signature?.trim()) add(meter)
  return parts.join(' • ')
}

/** A row of the board's own list */
function rowFromItem(shelf: Shelf, item: Raw, id: string, board: Board): Row | null {
  const title = text(item.title).trim()
  const match = shelf.byId.get(text(item.librarySongId)) ?? findByTitle(shelf.songs, title)
  const song = songForItem(shelf, item, match, board)
  if (!song) return null

  const note = text(item.note).trim()
  const key = text(item.songKey).trim()
  const bpm = positive(item.bpm)
  song.time_signature ??= text(item.meter).trim() || null
  if (note) song.arrangement ||= note
  if (!song.pco && text(item.pcoSongId)) {
    song.pco = {
      songId: text(item.pcoSongId),
      arrangementId: text(item.arrangementId) || null,
      chartSnapshot: text(item.chordChart),
    }
  }

  const row = songRow(id, song, match ?? song)
  row.note = rowNote(item, song)
  if (bpm !== null && bpm !== song.tempo) row.bpm = bpm
  if (key && key !== song.original_key && semitonesBetween(song.original_key, key) !== 0) row.keyHint = key

  return { row, pairSongId: match?.id ?? (text(item.librarySongId) || song.id), title: title || song.title }
}

/** Gives every drawing a row, adding rows at the end for the songs that are only drawn */
function placeDrawings(
  shelf: Shelf,
  originals: Originals,
  drawings: Raw[],
  rows: Row[],
  rowId: () => string,
  board: Board
): { added: SongItem[]; placed: [key: string, itemId: string][] } {
  const drawn: DrawnSong[] = drawings.map((d) => {
    const title = text(d.title)
    const songId = text(d.songId)
    // Against the library as it was, so an arrangement made here cannot take the drawing
    const original = originals.byId.get(songId) ?? findByTitle(originals.songs, title)
    return {
      key: text(d.key),
      title,
      songId: original?.id ?? (songId || undefined),
      programItemId: text(d.programItemId) || undefined,
    }
  })
  const { byItem, extras } = pairDrawnSongs(
    drawn,
    rows.map((r) => ({ itemId: r.row.id, songId: r.pairSongId, title: r.title }))
  )

  const added: SongItem[] = []
  const placed: [string, string][] = [...byItem].map(([itemId, d]) => [d.key, itemId])
  for (const d of extras) {
    const match = shelf.byId.get(d.songId ?? '') ?? findByTitle(shelf.songs, d.title)
    if (!match && !d.title.trim()) continue
    const row = songRow(rowId(), match ?? createSong(shelf, { title: d.title.trim(), ...board.look }))
    added.push(row)
    placed.push([d.key, row.id])
  }
  return { added, placed: placed.filter(([key]) => key) }
}

interface ProgramSource {
  id: string
  title: string
  songIds: unknown
  meta: Partial<Program>
}

/** `items` and `drawings` are what the board with this id holds */
function buildProgram(
  shelf: Shelf,
  originals: Originals,
  { id, title, songIds, meta }: ProgramSource,
  items: Raw[],
  drawings: Raw[]
) {
  const used = new Set<string>()
  const rowId = (wanted = '') => {
    const unique = wanted && !used.has(wanted) ? wanted : shelf.newId()
    used.add(unique)
    return unique
  }

  const board: Board = { title, look: boardLook(shelf, originals, id) }
  let rows = items.flatMap((item) => rowFromItem(shelf, item, rowId(text(item.id)), board) ?? [])
  if (!rows.length) {
    rows = (Array.isArray(songIds) ? songIds : []).flatMap((songId) => {
      const song = shelf.byId.get(text(songId))
      return song ? [{ row: songRow(rowId(), song), pairSongId: song.id, title: song.title }] : []
    })
  }
  const { added, placed } = placeDrawings(shelf, originals, drawings, rows, rowId, board)

  const program: Program = {
    id,
    title,
    date: null,
    details: '',
    items: [...rows.map((r) => r.row), ...added],
    source: null,
    lastView: 'fir',
    createdAt: shelf.now,
    updatedAt: shelf.now,
    lastOpenedAt: null,
    ...meta,
  }
  return { program, placed }
}

/** The setlists and boards of the old library */
function librarySources(source: Raw, stamp: Stamp): ProgramSource[] {
  const dates = (created: unknown) => ({ createdAt: text(created) || stamp.now, updatedAt: text(created) || stamp.now })
  const folders = list(source.folders)
  const setlists = folders.flatMap((folder) =>
    list(folder.setlists).map((setlist) => ({
      id: text(setlist.id),
      title: text(setlist.name).trim() || UNTITLED_PROGRAM,
      songIds: setlist.songIds,
      meta: {
        date: toDate(setlist.event_date),
        details: [text(setlist.details), folders.length > 1 ? text(folder.name) : ''].filter(Boolean).join(' • '),
        ...dates(setlist.created_at),
      },
    }))
  )
  const boards = list(source.boards).map((board) => ({
    id: text(board.id),
    title: text(board.name).trim() || UNTITLED_PROGRAM,
    songIds: [],
    meta: { details: text(board.details) },
  }))
  return [...setlists, ...boards]
}

/** An untouched example is not the user's data: keep only the songs something still points to */
function usedSamples(shelf: Shelf, programs: Program[], drawn: Raw): LibrarySong[] {
  const used = new Set(programs.flatMap((p) => p.items.map((i) => (i as SongItem).songId)))
  for (const id of Object.keys(drawn)) {
    used.add(id)
    for (const d of list(drawn[id])) {
      const song = shelf.byId.get(text(d.songId)) ?? findByTitle(shelf.songs, text(d.title))
      if (song) used.add(song.id)
    }
  }
  return shelf.songs.filter((s) => used.has(s.id))
}

export function migrateToPrograms(
  old: OldData,
  opts: { now: string; newId: () => string; samples: OldLibrary }
): {
  programs: Program[]
  songs: LibrarySong[]
  /** programId -> drawn key -> itemId, for every drawing that has a row */
  placements: Record<string, Record<string, string>>
} {
  const saved = old.library !== null && old.library !== undefined
  const source = raw(saved ? old.library : opts.samples)
  const order = raw(old.order)
  const drawn = raw(old.drawn)
  const itemsOf = (id: string) => list(raw(own(order, id)).items)
  const drawnOn = (id: string) => list(own(drawn, id))

  const shelf: Shelf = {
    now: opts.now,
    newId: opts.newId,
    songs: [],
    byId: new Map(),
    oldContent: new Map(),
    boardTranspose: numeric(old.boardTranspose) ?? 0,
  }
  for (const s of list(source.songs)) readSong(shelf, s)
  const originals: Originals = { songs: [...shelf.songs], byId: new Map(shelf.byId) }

  const programs: Program[] = []
  const placements: [string, Record<string, string>][] = []
  const taken = new Set<string>()
  const add = (wanted: ProgramSource) => {
    // A repeated id keeps its own songs, but the board's list and drawings stay with the first
    const id = wanted.id && !taken.has(wanted.id) ? wanted.id : shelf.newId()
    taken.add(id)
    const { program, placed } = buildProgram(shelf, originals, { ...wanted, id }, itemsOf(id), drawnOn(id))
    programs.push(program)
    if (placed.length) placements.push([id, Object.fromEntries(placed)])
  }

  for (const candidate of librarySources(source, shelf)) {
    const { id } = candidate
    if (saved || own(drawn, id) !== undefined || itemsOf(id).length) add(candidate)
  }

  // Lists and drawings under ids the library does not know would otherwise be unreachable.
  // A song's own board opens from the song, so only a list makes it a program.
  for (const id of new Set([...Object.keys(order), ...Object.keys(drawn)])) {
    if (taken.has(id)) continue
    const song = originals.byId.get(id)
    // A listed board has layers, if only notes
    if (!itemsOf(id).length && (song || !Array.isArray(own(drawn, id)))) continue
    const label = text(raw(own(order, id)).sourceLabel).trim()
    add({ id, title: song?.title || label || RECOVERED_PROGRAM, songIds: [], meta: {} })
  }

  const open = programs.find((p) => p.id === old.openProgramId)
  if (open) open.lastOpenedAt = opts.now

  return {
    programs,
    songs: saved ? shelf.songs : usedSamples(shelf, programs, drawn),
    placements: Object.fromEntries(placements),
  }
}
