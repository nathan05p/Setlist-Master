import type { Board, Folder, Song } from '@/types/database'
import { chartSections, composeChart, type OldSection } from './chart'
import { semitonesBetween } from './key'
import type { LibrarySong, Program, SongItem } from './model'
import { pairDrawnSongs, type DrawnSong } from './pairing'
import { normalizeTitle } from './program'

export type OldSong = Song
export type OldFolder = Folder

export interface OldLibrary {
  songs: OldSong[]
  folders: OldFolder[]
  boards: Board[]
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
const positive = (v: unknown): number | null => {
  const n = Number(text(v))
  return n > 0 && Number.isFinite(n) ? n : null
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

const hasLines = (chart: string) => chartSections(chart).some((s) => s.lines.length)
const chordsIn = (chart: string) => chartSections(chart).flatMap((s) => s.chords)

const sameChart = (a: string, b: string) => {
  const flat = (chart: string) => chart.replace(/[^\S\n]+/g, ' ').replace(/ ?\n[\n ]*/g, '\n').trim()
  return flat(a) === flat(b)
}

const letters = (line: string) => line.replace(/\[[^\]]*\]/g, '').toLowerCase().replace(/[^\p{L}]/gu, '')

/** Appends the lines of `extra` whose words or chords the chart does not have */
function withMissingLines(chart: string, extra: string): string {
  const words = chart.split('\n').map(letters).join('')
  const chords = new Set(chordsIn(chart))
  const missing = extra.split(/\r?\n/).filter((line) => {
    // Empty for section headings and blank lines
    const chunks = chartSections(line).flatMap((section) => section.lines.flat())
    const said = letters(chunks.map((c) => c.text).join(''))
    return !words.includes(said) || chunks.some((c) => c.chord && !chords.has(c.chord))
  })
  return missing.length ? [chart, `[Versuri]\n${missing.join('\n')}`].filter(Boolean).join('\n\n') : chart
}

/**
 * The chart a row shows on the board, when the row holds chords or words of its own.
 * Null when it only repeats what `song` already has.
 */
function ownChart(item: Raw, fallback: { lyrics: string; structure: OldSection[] | null }, song: string | null) {
  const chart = text(item.chordChart).trim()
  const lyrics = text(item.lyrics).trim()
  const sections = sectionsOf(item.structure)
  if (!chart && !lyrics && !sections?.length) return null

  // The board shows the chart first; lyrics lead only when they alone have the chords
  const lyricsLead = !chart || (!chordsIn(chart).length && chordsIn(lyrics).length > 0)
  const main = lyricsLead ? lyrics || fallback.lyrics : chart
  const other = lyricsLead ? chart : lyrics
  const build = (structure: OldSection[] | null) => withMissingLines(composeChart(main, structure), other)

  const full = build(sections ?? fallback.structure)
  const bare = build(sections ?? (chordsIn(main).length ? null : fallback.structure))
  if (song !== null && (sameChart(full, song) || sameChart(bare, song))) return null
  return bare
}

function toDate(value: unknown): string | null {
  const day = text(value).match(/^\d{4}-\d{2}-\d{2}(?=$|T| )/)?.[0]
  if (!day) return null
  const time = Date.parse(`${day}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day) ? day : null
}

export function migrateToPrograms(
  old: OldData,
  opts: { now: string; newId: () => string; samples: OldLibrary }
): { programs: Program[]; songs: LibrarySong[] } {
  const saved = old.library !== null && old.library !== undefined
  const source = raw(saved ? old.library : opts.samples)
  const order = raw(old.order)
  const drawn = raw(old.drawn)
  const itemsOf = (id: string) => list(raw(own(order, id)).items)
  const drawnOn = (id: string) => list(own(drawn, id))

  const songs: LibrarySong[] = []
  const byId = new Map<string, LibrarySong>()
  // Lyrics and structure are needed again when a row has only one of the two
  const oldContent = new Map<LibrarySong, { lyrics: string; structure: OldSection[] | null }>()

  const addSong = (song: LibrarySong) => {
    songs.push(song)
    byId.set(song.id, song)
    return song
  }
  const findByTitle = (title: string) =>
    title.trim() ? songs.find((s) => normalizeTitle(s.title) === normalizeTitle(title)) : undefined

  for (const s of list(source.songs)) {
    const lyrics = text(s.lyrics)
    const structure = sectionsOf(s.structure)
    if (!text(s.id) && !text(s.title) && !lyrics && !structure?.length) continue
    const id = text(s.id) && !byId.has(text(s.id)) ? text(s.id) : opts.newId()
    const song = addSong({
      id,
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
      ...(Number.isFinite(s.transpose_steps) && { transpose_steps: s.transpose_steps as number }),
    })
    oldContent.set(song, { lyrics, structure })
  }

  const createSong = (from: Partial<LibrarySong> & { title: string }) =>
    addSong({
      id: opts.newId(),
      user_id: 'local',
      original_key: '',
      tempo: null,
      time_signature: null,
      chart: '',
      notes: '',
      has_track: false,
      track_url: null,
      created_at: opts.now,
      updated_at: opts.now,
      ...from,
    })

  const songRow = (id: string, song: LibrarySong, transposeFrom = song): SongItem => ({
    id,
    kind: 'song',
    songId: song.id,
    transpose: transposeFrom.transpose_steps ?? 0,
    bpm: null,
    note: '',
    transitionAfter: '',
  })

  /** A row of the board's own list, with the ids under which its drawing may be known */
  function fromItem(item: Raw, id: string, programTitle: string) {
    const title = text(item.title).trim()
    const match = byId.get(text(item.librarySongId)) ?? findByTitle(title)
    const note = text(item.note).trim()
    const key = text(item.songKey).trim()
    const bpm = positive(item.bpm)
    const meter = text(item.meter) || null
    const fallback = (match && oldContent.get(match)) || { lyrics: '', structure: null }
    let chart = ownChart(item, fallback, match ? match.chart : null)
    if (!match && !title && !note && chart === null) return null

    let song = match
    if (song && chart !== null) {
      if (!hasLines(song.chart)) song.chart = chart
      if (sameChart(song.chart, chart)) chart = null
    }
    if (!song || chart !== null) {
      const name = title || match?.title || UNTITLED_SONG
      const twin = chart === null ? undefined : songs.find((s) => normalizeTitle(s.title) === normalizeTitle(name) && sameChart(s.chart, chart!))
      const arrangement = note || (match ? `Varianta din ${programTitle}` : '')
      song =
        twin ??
        createSong({
          title: name,
          original_key: key || match?.original_key || '',
          tempo: bpm ?? match?.tempo ?? null,
          time_signature: meter ?? match?.time_signature ?? null,
          chart: chart ?? '',
          ...(arrangement && { arrangement }),
          ...(match?.theme && { theme: match.theme }),
          ...(match?.display_format && { display_format: match.display_format }),
          ...(match?.transpose_steps !== undefined && { transpose_steps: match.transpose_steps }),
        })
    }

    song.time_signature ??= meter
    if (!song.pco && text(item.pcoSongId)) {
      song.pco = {
        songId: text(item.pcoSongId),
        arrangementId: text(item.arrangementId) || null,
        chartSnapshot: text(item.chordChart),
      }
    }

    const row = songRow(id, song, match ?? song)
    if (note && !song.arrangement) song.arrangement = note
    else if (note && note !== song.arrangement) row.note = note
    if (bpm !== null && bpm !== song.tempo) row.bpm = bpm
    if (key && key !== song.original_key && semitonesBetween(song.original_key, key) !== 0) row.keyHint = key

    return { row, pairSongId: match?.id ?? (text(item.librarySongId) || song.id), title: title || song.title }
  }

  function buildProgram(id: string, title: string, songIds: unknown, meta: Partial<Program>): Program {
    const used = new Set<string>()
    const rowId = (wanted: string) => {
      const rowId = wanted && !used.has(wanted) ? wanted : opts.newId()
      used.add(rowId)
      return rowId
    }

    let rows = itemsOf(id).flatMap((item) => fromItem(item, rowId(text(item.id)), title) ?? [])
    if (!rows.length) {
      rows = (Array.isArray(songIds) ? songIds : []).flatMap((songId) => {
        const song = byId.get(text(songId))
        return song ? [{ row: songRow(rowId(''), song), pairSongId: song.id, title: song.title }] : []
      })
    }

    // Drawings are paired with the ids the board knows, before any separate arrangement replaced them
    const drawings = drawnOn(id).map((d) => ({
      key: text(d.key),
      title: text(d.title),
      songId: text(d.songId) || undefined,
      programItemId: text(d.programItemId) || undefined,
    }))
    const { extras } = pairDrawnSongs(
      drawings,
      rows.map((r) => ({ itemId: r.row.id, songId: r.pairSongId, title: r.title }))
    )
    const added = extras.flatMap((d) => {
      const match = byId.get(d.songId ?? '') ?? findByTitle(d.title)
      if (!match && !d.title.trim()) return []
      return [songRow(rowId(''), match ?? createSong({ title: d.title.trim() }))]
    })

    return {
      id,
      title,
      date: null,
      details: '',
      items: [...rows.map((r) => r.row), ...added],
      source: null,
      lastView: 'fir',
      createdAt: opts.now,
      updatedAt: opts.now,
      lastOpenedAt: null,
      ...meta,
    }
  }

  const programs: Program[] = []
  const taken = new Set<string>()
  const add = (wantedId: string, title: string, songIds: unknown, meta: Partial<Program>) => {
    // A repeated id keeps its own songs, but the board's list and drawings stay with the first
    const id = wantedId && !taken.has(wantedId) ? wantedId : opts.newId()
    taken.add(id)
    programs.push(buildProgram(id, title, songIds, meta))
  }
  // An untouched example is not the user's data
  const wanted = (id: string) => saved || own(drawn, id) !== undefined || itemsOf(id).length > 0
  const dates = (created: unknown) => ({ createdAt: text(created) || opts.now, updatedAt: text(created) || opts.now })

  const folders = list(source.folders)
  for (const folder of folders) {
    for (const setlist of list(folder.setlists)) {
      const id = text(setlist.id)
      if (!wanted(id)) continue
      const details = [text(setlist.details), folders.length > 1 ? text(folder.name) : '']
      add(id, text(setlist.name).trim() || UNTITLED_PROGRAM, setlist.songIds, {
        date: toDate(setlist.event_date),
        details: details.filter(Boolean).join(' • '),
        ...dates(setlist.created_at),
      })
    }
  }
  for (const board of list(source.boards)) {
    const id = text(board.id)
    if (wanted(id)) add(id, text(board.name).trim() || UNTITLED_PROGRAM, [], { details: text(board.details) })
  }

  // Lists and drawings under ids the library does not know would otherwise be unreachable.
  // A song's own board opens from the song, so only a list makes it a program.
  for (const id of new Set([...Object.keys(order), ...Object.keys(drawn)])) {
    if (taken.has(id)) continue
    const song = byId.get(id)
    if (!itemsOf(id).length && (song || !drawnOn(id).length)) continue
    const label = text(raw(own(order, id)).sourceLabel).trim()
    add(id, song?.title || label || RECOVERED_PROGRAM, [], {})
  }

  const open = programs.find((p) => p.id === old.openProgramId)
  if (open) open.lastOpenedAt = opts.now

  if (saved) return { programs, songs }

  const used = new Set(programs.flatMap((p) => p.items.map((i) => (i as SongItem).songId)))
  for (const id of Object.keys(drawn)) {
    used.add(id)
    for (const d of drawnOn(id)) {
      const song = byId.get(text(d.songId)) ?? findByTitle(text(d.title))
      if (song) used.add(song.id)
    }
  }
  return { programs, songs: songs.filter((s) => used.has(s.id)) }
}
