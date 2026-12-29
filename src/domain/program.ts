import { transposeKeyName } from '@/lib/chordEngine'
import { chartSections } from './chart'
import type { LibrarySong, Program, ProgramItem, SongItem } from './model'

const pad = (n: number) => String(n).padStart(2, '0')

/** AAAA-LL-ZZ of the day it is where the user is */
export const toLocalDate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Counted in UTC so that a clock change does not shorten or lengthen a day
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000

export const daysUntil = (date: string, today: string): number => dayNumber(date) - dayNumber(today)

export function isDate(date: string | null): date is string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const time = Date.parse(`${date}T00:00:00Z`)
  // Date.parse rolls "2027-02-30" over into March
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date)
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const lastOpenedFirst = (a: Program, b: Program) => compare(b.lastOpenedAt ?? '', a.lastOpenedAt ?? '')

export function groupPrograms(
  programs: Program[],
  today: string
): { next: Program | null; upcoming: Program[]; undated: Program[]; past: Program[] } {
  const dated = programs.filter((p) => isDate(p.date))
  const byDate = (a: Program, b: Program) => compare(a.date!, b.date!)

  const ahead = dated
    .filter((p) => p.date! >= today)
    .sort((a, b) => byDate(a, b) || lastOpenedFirst(a, b))
  const next = ahead[0] ?? programs.filter((p) => p.lastOpenedAt).sort(lastOpenedFirst)[0] ?? null
  const others = (list: Program[]) => list.filter((p) => p !== next)

  return {
    next,
    upcoming: others(ahead),
    undated: others(programs.filter((p) => !isDate(p.date))).sort((a, b) =>
      compare(b.updatedAt, a.updatedAt)
    ),
    past: others(dated.filter((p) => p.date! < today)).sort(
      (a, b) => byDate(b, a) || lastOpenedFirst(a, b)
    ),
  }
}

const songItems = (program: Program) =>
  program.items.filter((i): i is SongItem => i.kind === 'song')

export function missingIn(
  program: Program,
  songs: LibrarySong[]
): { itemId: string; songId: string; title: string; kind: 'chart' | 'key' }[] {
  const seen = new Set<string>()
  return songItems(program).flatMap((item) => {
    const song = songs.find((s) => s.id === item.songId)
    if (!song || seen.has(song.id)) return []
    seen.add(song.id)
    const kinds: ('chart' | 'key')[] = []
    // A chart of section names alone has nothing to play or sing
    if (!chartSections(song.chart).some((s) => s.lines.length)) kinds.push('chart')
    if (!song.original_key.trim()) kinds.push('key')
    return kinds.map((kind) => ({ itemId: item.id, songId: song.id, title: song.title, kind }))
  })
}

export interface ProgramSong {
  item: SongItem
  song: LibrarySong
  order: number
  key: string // '' = unknown
  bpm: number | null
  meter: string
}

export function songsForProgram(program: Program, songs: LibrarySong[]): ProgramSong[] {
  return songItems(program)
    .flatMap((item) => {
      const song = songs.find((s) => s.id === item.songId)
      return song ? [{ item, song }] : []
    })
    .map(({ item, song }, i) => ({
      item,
      song,
      order: i + 1,
      key: transposeKeyName(song.original_key, item.transpose),
      bpm: item.bpm ?? song.tempo,
      meter: song.time_signature || '4/4',
    }))
}

/** Returns the same list when there is nothing to move */
export function moveItem(items: ProgramItem[], from: number, to: number): ProgramItem[] {
  const inside = (i: number) => i >= 0 && i < items.length
  if (from === to || !inside(from) || !inside(to)) return items
  const next = [...items]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export const programsUsing = (programs: Program[], songId: string): Program[] =>
  programs.filter((p) => songItems(p).some((i) => i.songId === songId))

/** The transposition used in the most recently edited program that has the song */
export function lastTransposeOf(programs: Program[], songId: string): number | null {
  const latest = programsUsing(programs, songId).sort((a, b) => compare(b.updatedAt, a.updatedAt))[0]
  return latest ? songItems(latest).find((i) => i.songId === songId)!.transpose : null
}

/** For telling whether two titles name the same song; diacritics still count */
export const normalizeTitle = (title: string): string =>
  title
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    // Old cedilla letters to the comma-below ones used in Romanian
    .replace(/ş/g, 'ș')
    .replace(/ţ/g, 'ț')
