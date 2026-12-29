import { transposeKeyName } from '@/lib/chordEngine'
import { chartSections, chordIn, headingName, isChordRow } from './chart'
import { sameChart } from './chartMerge'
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
  /** When a program with the song was last changed; '' when there is none */
  lastUsed?: (song: LibrarySong) => string
  /** A song that came with the app, which is nobody's own */
  isExample?: (song: LibrarySong) => boolean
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

/** The arrangement to take the chart from. The chords of another one may not be the ones to be played. */
export const chartFor = <A extends { id: string }>(
  { arrangements, best }: { arrangements?: A[]; best: A | null },
  arrangementId: string | null | undefined
): A | null => (arrangementId ? (arrangements?.find((a) => a.id === arrangementId) ?? null) : best)

const hasChords = (chart: string) => chartSections(chart).some((s) => s.chords.length > 0)

/** The steps from one key to the other; null when one is not a key or they are of different modes */
function stepsBetween(from: string | undefined, to: string | undefined): number | null {
  const [a, b] = [readKey(from), readKey(to)]
  return a && b ? semitonesBetween(a, b) : null
}

/**
 * The song with this chart, if it had none. A song that already has a key keeps it, because programs
 * count from it, so the chart is written in that key. One written in a key that does not lead there
 * is left out: its chords would be read wrong.
 */
export function withChart(song: LibrarySong, chart: string, chartKey: string | undefined): LibrarySong {
  if (song.chart.trim() || !chart.trim()) return song
  if (!song.original_key.trim()) return { ...song, chart, original_key: readKey(chartKey) }
  if (!chartKey?.trim() || !hasChords(chart)) return { ...song, chart }
  const steps = stepsBetween(chartKey, song.original_key)
  if (steps === null) return song
  return { ...song, chart: steps ? moveChart(chart, readKey(chartKey), steps) : chart }
}

/** A chart that does not say its key, put in a song that has one */
export interface AssumedKey {
  title: string
  /** The key it was taken to be in */
  key: string
}

/** The song with the chart of its item from a plan, if it had none */
export function fillFromPlan(song: LibrarySong, item: PlanItem): { song: LibrarySong; assumed?: AssumedKey } {
  const chart = chartOfItem(item)
  const filled = withChart(song, chart, item.chartKey?.trim() ? item.chartKey : item.songKey)
  const own = song.original_key.trim()
  if (filled === song || !own || item.chartKey?.trim() || !hasChords(chart)) return { song: filled }
  // Nothing to say when the plan is in the song's own key
  if (stepsBetween(item.songKey, own) === 0) return { song: filled }
  return { song: filled, assumed: { title: song.title, key: readKey(item.songKey) || own } }
}

/** The plan has chords for this song, but in a key that does not lead to the one it has here */
export const isChartLeftOut = (song: LibrarySong, item: PlanItem): boolean =>
  !song.chart.trim() && !!chartOfItem(item) && fillFromPlan(song, item).song === song

/** The published version wrote the notes of the plan under the chords */
const withoutOldNotes = (chart: string) =>
  chart.replace(/(?:^|\n)[^\S\n]*\[(?:Note PCO|Indicații Echipă)\][\s\S]*$/, '')

/**
 * The key a song should have as its original one, when it has the same chart as the plan and the plan
 * says that chart is in another key: the published version kept the key of the day instead.
 */
export function keyToCorrect(song: LibrarySong, item: PlanItem): string | null {
  if (!hasChords(song.chart) || !stepsBetween(song.original_key, item.chartKey)) return null
  return sameChart(withoutOldNotes(song.chart), chartOfItem(item)) ? readKey(item.chartKey) : null
}

export type PlanMatch = 'same' | 'arrangement' | 'other'

/** Whether an item of a plan means this song. The title counts only where there is no link to compare. */
export function matchOf(item: PlanItem, song: LibrarySong): PlanMatch {
  if (item.songId && song.pco) {
    if (song.pco.songId !== item.songId) return 'other'
    const isOther = !!item.arrangementId && !!song.pco.arrangementId && item.arrangementId !== song.pco.arrangementId
    return isOther ? 'arrangement' : 'same'
  }
  return normalizeTitle(song.title) === normalizeTitle(item.title) ? 'same' : 'other'
}

/** The library song of an item: the same arrangement, otherwise the same title if it has no link yet */
export function findPlanSong(
  item: PlanItem,
  songs: LibrarySong[],
  { lastUsed, isExample }: Pick<ImportOptions, 'lastUsed' | 'isExample'> = {}
): LibrarySong | undefined {
  const same = songs.filter((s) => matchOf(item, s) === 'same')
  const linked = same.filter((s) => item.songId && s.pco)
  const exact = linked.filter((s) => s.pco!.arrangementId === (item.arrangementId ?? null))
  const candidates = [exact, linked, same.filter((s) => !isExample?.(s))].find((list) => list.length) ?? []

  const nameOf = (name: string | undefined) => (name && !NO_NAME.test(name) ? normalizeTitle(name) : '')
  const facts = new Map(
    candidates.map((s) => [
      s,
      {
        isWritten: !!(s.chart.trim() || s.notes.trim()),
        hasName: nameOf(s.arrangement) === nameOf(item.arrangementName),
        used: lastUsed?.(s) ?? '',
      },
    ])
  )
  return [...candidates].sort((x, y) => {
    const [a, b] = [facts.get(x)!, facts.get(y)!]
    return (
      Number(b.isWritten) - Number(a.isWritten) ||
      Number(b.hasName) - Number(a.hasName) ||
      (a.used === b.used ? 0 : a.used < b.used ? 1 : -1)
    )
  })[0]
}

/** The library with the song of an item in it. Of a song already there, only what is missing is filled. */
export function bringSong(
  item: PlanItem,
  songs: LibrarySong[],
  { now, newId, lastUsed, isExample }: ImportOptions
): { song: LibrarySong; songs: LibrarySong[]; assumed?: AssumedKey } {
  const pco = item.songId && {
    songId: item.songId,
    arrangementId: item.arrangementId ?? null,
    chartSnapshot: item.chordChart ?? '',
  }
  const known = findPlanSong(item, songs, { lastUsed, isExample })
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

  const { song: filled, assumed } = fillFromPlan(known, item)
  let song = filled
  if (pco && !song.pco) song = { ...song, pco }
  // Otherwise the next arrangement of the same song would be taken for this one
  else if (song.pco && !song.pco.arrangementId && item.arrangementId) {
    song = { ...song, pco: { ...song.pco, arrangementId: item.arrangementId } }
  }
  return song === known ? { song, songs } : { song, songs: songs.map((s) => (s === known ? song : s)), assumed }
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
): { items: ProgramItem[]; songs: LibrarySong[]; assumed: AssumedKey[] } {
  let library = songs
  const assumed: AssumedKey[] = []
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
    if (brought.assumed) assumed.push(brought.assumed)
    return [songRow(item, brought.song, opts)]
  })
  return { items: rows, songs: library, assumed }
}

export interface PlanPair {
  row: ProgramItem
  match: Exclude<PlanMatch, 'other'>
}

function matchOfRow(item: PlanItem, row: ProgramItem, songs: LibrarySong[]): PlanMatch {
  const isOwn = row.pcoItemId === item.id
  if (row.kind === 'moment' || item.itemType !== 'song') {
    if (row.kind !== 'moment' || item.itemType === 'song') return 'other'
    return isOwn || normalizeTitle(row.title) === normalizeTitle(item.title) ? 'same' : 'other'
  }
  const song = songs.find((s) => s.id === row.songId)
  if (!song) return isOwn ? 'same' : 'other'
  return matchOf(item, song)
}

/**
 * The row each item of the plan has in the program. The one made from it comes first, if it still
 * means the same; an item taken out of the plan and put back has another id, but the same song.
 */
export function pairPlan(program: Program, items: PlanItem[], songs: LibrarySong[]): Map<string, PlanPair> {
  const pairs = new Map<string, PlanPair>()
  const taken = new Set<ProgramItem>()
  const pair = (item: PlanItem, rows: ProgramItem[]) => {
    for (const match of ['same', 'arrangement'] as const) {
      const row = rows.find((r) => !taken.has(r) && matchOfRow(item, r, songs) === match)
      if (!row) continue
      taken.add(row)
      pairs.set(item.id, { row, match })
      return
    }
  }
  const listed = items.filter((i) => i.itemType !== 'header')
  for (const item of listed) pair(item, program.items.filter((r) => r.pcoItemId === item.id))
  for (const item of listed) if (!pairs.has(item.id)) pair(item, program.items)
  return pairs
}

/** The key of the day in the plan and the one here, when they are not the same */
export function otherKey(
  item: PlanItem,
  row: ProgramItem,
  songs: LibrarySong[]
): { title: string; plan: string; here: string } | null {
  const song = row.kind === 'song' && songs.find((s) => s.id === row.songId)
  const plan = readKey(item.songKey)
  // A row with a hint already says what the plan has
  if (!song || !plan || !readKey(song.original_key) || row.keyHint === plan) return null
  const here = transposeKeyName(song.original_key, row.transpose)
  return stepsBetween(here, plan) === 0 ? null : { title: song.title, plan, here }
}

/** What the plan has and the program does not, also when the user has taken it out */
export function newPlanItems(program: Program, items: PlanItem[], songs: LibrarySong[] = []): PlanItem[] {
  const pairs = pairPlan(program, items, songs)
  return items.filter((i) => i.itemType !== 'header' && !pairs.has(i.id))
}

/**
 * The rows with the `added` ones among them, each beside its neighbours from the plan. One whose
 * neighbours are gone, or no longer follow each other, goes to the end. One whose item had another
 * song before goes right after that song.
 */
export function placePlanItems(items: ProgramItem[], added: ProgramItem[], plan: PlanItem[]): ProgramItem[] {
  const order = plan.map((i) => i.id)
  const rows = [...items]
  const firstPlace = (ids: string[]) => {
    const id = ids.find((id) => rows.some((r) => r.pcoItemId === id))
    return id === undefined ? -1 : rows.findIndex((r) => r.pcoItemId === id)
  }
  for (const row of added) {
    const old = firstPlace([row.pcoItemId!])
    if (old !== -1) {
      rows.splice(old + 1, 0, row)
      continue
    }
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
