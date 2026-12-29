import { chordIn, headingName, isChordRow } from './chart'
import { chordLabel, isKey, semitonesBetween } from './key'
import type { LibrarySong, Program, ProgramItem } from './model'
import { isDate, normalizeTitle, toLocalDate } from './program'

/** A row of a plan, as Planning Center has it */
export interface PlanItem {
  id: string
  itemType: 'song' | 'header' | 'item' | 'media'
  title: string
  lengthSeconds?: number
  description?: string
  songId?: string
  arrangementId?: string
  arrangementName?: string
  /** The key of the day */
  songKey?: string
  /** The key the chart is written in */
  chartKey?: string
  bpm?: number
  meter?: string
  chordChart?: string
  lyrics?: string
}

export interface PlanInfo {
  planId: string
  serviceTypeId: string
  title: string
  serviceTypeName: string
  sortDate?: string
}

interface ImportOptions {
  now: string
  newId: () => string
  /** The transposition a song was last used with, for a plan that says no key */
  lastSteps?: (song: LibrarySong) => number
}

const OTHER_NAMES: Record<string, string> = { Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' }

/** What Planning Center calls an arrangement nobody has named */
const NO_NAME = /^\s*default arrangement\s*$/i

/** The key written by Planning Center; '' when there is none or it is not a key */
function readKey(text: string | undefined): string {
  const key = text?.trim() ?? ''
  if (!isKey(key)) return ''
  const root = key.replace(/m$/, '')
  return OTHER_NAMES[root] ? OTHER_NAMES[root] + key.slice(root.length) : key
}

export const chartOfItem = ({ chordChart, lyrics }: Pick<PlanItem, 'chordChart' | 'lyrics'>): string =>
  (chordChart?.trim() || lyrics || '').trim()

/** Only a chart without any key of its own is taken to be in the key of the plan */
const originalKey = (item: PlanItem) => readKey(item.chartKey?.trim() ? item.chartKey : item.songKey)

/** The same chart with its chords moved, each still above its word */
function moveChart(chart: string, key: string, steps: number): string {
  const move = (chord: string) => chordLabel(chord, key, steps, 'letters')
  return chart
    .split(/\r?\n/)
    .map((line) => {
      if (headingName(line)) return line
      if (!isChordRow(line)) return line.replace(/\[([^\][]+)\]/g, (_, chord) => `[${move(chord)}]`)
      let row = ''
      for (const { 0: token, index } of line.matchAll(/\S+/g)) {
        const chord = chordIn(token)
        row = row.padEnd(row ? Math.max(index, row.length + 1) : index) + (chord ? token.replace(chord, move(chord)) : token)
      }
      return row
    })
    .join('\n')
}

/**
 * The song with this chart, if it had none. A song that already has a key keeps it, because programs
 * count from it, so the chart is written in that key.
 */
export function withChart(song: LibrarySong, chart: string, chartKey: string | undefined): LibrarySong {
  if (song.chart.trim() || !chart.trim()) return song
  const key = readKey(chartKey)
  if (!song.original_key.trim()) return { ...song, chart, original_key: key }
  const steps = key && readKey(song.original_key) ? semitonesBetween(key, song.original_key) : null
  return { ...song, chart: steps ? moveChart(chart, key, steps) : chart }
}

/** The song with the chart of its item from a plan, if it had none */
export const fillFromPlan = (song: LibrarySong, item: PlanItem): LibrarySong =>
  // Without a key of its own the chart can give one only to a song that has none
  withChart(song, chartOfItem(item), item.chartKey?.trim() || (song.original_key.trim() ? '' : item.songKey))

/** The library song of an item: the same arrangement, otherwise the same title if it has no link yet */
export function findPlanSong(item: PlanItem, songs: LibrarySong[]): LibrarySong | undefined {
  const { songId, arrangementId } = item
  const linked = songId ? songs.filter((s) => s.pco?.songId === songId) : []
  return (
    linked.find((s) => s.pco!.arrangementId === (arrangementId ?? null)) ??
    linked.find((s) => !arrangementId || !s.pco!.arrangementId) ??
    songs.find((s) => !s.pco && normalizeTitle(s.title) === normalizeTitle(item.title))
  )
}

/** The library with the song of an item in it. Of a song already there, only what is missing is filled. */
export function bringSong(
  item: PlanItem,
  songs: LibrarySong[],
  { now, newId }: Pick<ImportOptions, 'now' | 'newId'>
): { song: LibrarySong; songs: LibrarySong[] } {
  const pco = item.songId && {
    songId: item.songId,
    arrangementId: item.arrangementId ?? null,
    chartSnapshot: item.chordChart ?? '',
  }
  const known = findPlanSong(item, songs)
  if (!known) {
    const song: LibrarySong = {
      id: newId(),
      user_id: 'local',
      title: item.title.trim(),
      original_key: originalKey(item),
      tempo: item.bpm || null,
      time_signature: item.meter || null,
      chart: chartOfItem(item),
      notes: '',
      has_track: false,
      track_url: null,
      created_at: now,
      updated_at: now,
      ...(item.arrangementName && !NO_NAME.test(item.arrangementName) && { arrangement: item.arrangementName }),
      ...(pco && { pco }),
    }
    return { song, songs: [...songs, song] }
  }

  let song = fillFromPlan(known, item)
  if (pco && !song.pco) song = { ...song, pco }
  // Otherwise the next arrangement of the same song would be taken for this one
  else if (song.pco && !song.pco.arrangementId && item.arrangementId) {
    song = { ...song, pco: { ...song.pco, arrangementId: item.arrangementId } }
  }
  return song === known ? { song, songs } : { song, songs: songs.map((s) => (s === known ? song : s)) }
}

function songRow(item: PlanItem, song: LibrarySong, { newId, lastSteps }: ImportOptions): ProgramItem {
  const written = item.songKey?.trim()
  const key = readKey(written)
  const steps = key && readKey(song.original_key) ? semitonesBetween(song.original_key, key) : null
  return {
    id: newId(),
    kind: 'song',
    songId: song.id,
    transpose: written ? (steps ?? 0) : (lastSteps?.(song) ?? 0),
    bpm: item.bpm && item.bpm !== song.tempo ? item.bpm : null,
    note: item.description?.trim() ?? '',
    transitionAfter: '',
    // No transposition leads there; the row asks what to do with it
    ...(written && steps === null && { keyHint: key || written }),
    pcoItemId: item.id,
  }
}

/** The rows of a program for the items of a plan, and the whole library with their songs in it */
export function planToItems(
  items: PlanItem[],
  songs: LibrarySong[],
  opts: ImportOptions
): { items: ProgramItem[]; songs: LibrarySong[] } {
  let library = songs
  const rows = items.flatMap((item): ProgramItem[] => {
    if (item.itemType === 'header') return []
    if (item.itemType !== 'song') {
      return [
        {
          id: opts.newId(),
          kind: 'moment',
          title: item.title.trim(),
          durationSec: item.lengthSeconds || null,
          note: item.description?.trim() ?? '',
          transitionAfter: '',
          pcoItemId: item.id,
        },
      ]
    }
    const brought = bringSong(item, library, opts)
    library = brought.songs
    return [songRow(item, brought.song, opts)]
  })
  return { items: rows, songs: library }
}

/** What the plan has and the program does not, also when the user has taken it out */
export function newPlanItems(program: Program, items: PlanItem[]): PlanItem[] {
  const present = new Set(program.items.map((i) => i.pcoItemId))
  return items.filter((i) => i.itemType !== 'header' && !present.has(i.id))
}

/**
 * The rows with the `added` ones among them, each beside its neighbours from the plan. One whose
 * neighbours are gone, or no longer follow each other, goes to the end.
 */
export function placePlanItems(items: ProgramItem[], added: ProgramItem[], plan: PlanItem[]): ProgramItem[] {
  const order = plan.map((i) => i.id)
  const rows = [...items]
  const firstPlace = (ids: string[]) => {
    const id = ids.find((id) => rows.some((r) => r.pcoItemId === id))
    return id === undefined ? -1 : rows.findIndex((r) => r.pcoItemId === id)
  }
  for (const row of added) {
    const at = order.indexOf(row.pcoItemId!)
    const before = firstPlace(order.slice(0, at).reverse())
    const after = firstPlace(order.slice(at + 1))
    if (before !== -1 && (after === -1 || before < after)) rows.splice(before + 1, 0, row)
    else if (before === -1 && after !== -1) rows.splice(after, 0, row)
    else rows.push(row)
  }
  return rows
}

/** The day of the plan where the user is; Planning Center gives its time in UTC */
export function planDate({ sortDate }: PlanInfo): string | null {
  if (!sortDate) return null
  if (isDate(sortDate)) return sortDate
  const time = new Date(sortDate)
  return Number.isNaN(time.getTime()) ? null : toLocalDate(time)
}

/** Plans ahead, the nearest first, and past ones, the latest first. Today is ahead until midnight. */
export function groupPlans<P extends PlanInfo & { isPast?: boolean }>(
  plans: P[],
  today: string
): { upcoming: P[]; past: P[] } {
  const dated = plans.map((plan) => ({ plan, date: planDate(plan) }))
  const isPast = ({ plan, date }: (typeof dated)[number]) => (date ? date < today : !!plan.isPast)
  const sorted = (list: typeof dated, direction: 1 | -1) =>
    list
      .sort((a, b) => {
        // Without a day there is no telling when, so those come last
        if (!a.date || !b.date) return Number(!a.date) - Number(!b.date)
        return direction * (Date.parse(a.plan.sortDate!) - Date.parse(b.plan.sortDate!))
      })
      .map(({ plan }) => plan)
  return {
    upcoming: sorted(dated.filter((p) => !isPast(p)), 1),
    past: sorted(dated.filter(isPast), -1),
  }
}
