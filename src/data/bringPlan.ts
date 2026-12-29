import { create } from 'zustand'
import {
  chartFor,
  chartOfItem,
  fillFromPlan,
  findPlanSong,
  isChartLeftOut,
  keyToCorrect,
  newPlanItems,
  otherKey,
  pairPlan,
  placePlanItems,
  planDate,
  planToItems,
  type AssumedKey,
  type PlanInfo,
  type PlanItem,
} from '@/domain/importPlan'
import type { LibrarySong, Program, ProgramItem } from '@/domain/model'
import { toLocalDate } from '@/domain/program'
import { fetchPcoSongLyrics, fetchPlanDetails } from '@/lib/pcoApi'
import { capitalized, dayName } from '@/lib/romanian'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { lastStepsOf, planSearch } from './songRows'
import { newId, useProgramStore } from './useProgramStore'

/** What was found when a plan was last brought; the user decides about it on the page of the program */
export interface PlanNews {
  items: PlanItem[]
  /** Ids of the items the program did not have, when the plan was brought again */
  offered: string[]
  /** Ids of the songs whose chords could not be asked for */
  failed: string[]
  /** Songs whose chart did not say its key */
  assumed: AssumedKey[]
  /** The program was already here, so it can differ from the plan */
  isAgain: boolean
  /** The user has seen the notes about it */
  isRead: boolean
  /** Library songs whose key the user leaves as it is */
  keptKeys: string[]
}
const NO_NEWS: PlanNews = { items: [], offered: [], failed: [], assumed: [], isAgain: false, isRead: false, keptKeys: [] }

/** Not saved: bringing the plan again finds the same things */
export const usePlanNews = create<{ byProgram: Record<string, PlanNews> }>(() => ({ byProgram: {} }))

const updateNews = (programId: string, patch: Partial<PlanNews>) =>
  usePlanNews.setState(({ byProgram }) => ({
    byProgram: {
      ...byProgram,
      [programId]: { ...(byProgram[programId] ?? NO_NEWS), ...patch },
    },
  }))

/** Until the plan is brought again, nothing more is said about it */
export const dismissOffer = (programId: string) => updateNews(programId, { offered: [] })
export const dismissFailed = (programId: string) => updateNews(programId, { failed: [] })
export const dismissNotes = (programId: string) => updateNews(programId, { isRead: true })
export const keepKey = (programId: string, songId: string) =>
  updateNews(programId, { keptKeys: [...(usePlanNews.getState().byProgram[programId]?.keptKeys ?? []), songId] })

const programById = (id: string) => useProgramStore.getState().programs.find((p) => p.id === id)
const library = () => useLibraryStore.getState().songs

/** The program made from a plan; the last one changed, if an older version made several */
export const programOfPlan = (programs: Program[], planId: string): Program | undefined =>
  programs
    .filter((p) => p.source?.planId === planId)
    .reduce<Program | undefined>((last, p) => (last && last.updatedAt >= p.updatedAt ? last : p), undefined)

/** Items still missing from the program, of those found when the plan was brought again */
export const offeredBy = (program: Program, news: PlanNews | undefined): PlanItem[] =>
  news?.offered.length ? newPlanItems(program, news.items, library()).filter((i) => news.offered.includes(i.id)) : []

/** Songs of the program that are still without a chart because it could not be asked for */
export function chartsNotBrought(program: Program, songs: LibrarySong[], news: PlanNews | undefined): LibrarySong[] {
  if (!news?.failed.length) return []
  const ids = new Set(pairedSongs(program, songs, news.items).flatMap((p) => (news.failed.includes(p.item.id) ? [p.song.id] : [])))
  return songs.filter((s) => ids.has(s.id) && !s.chart.trim())
}

/** The songs of the program that are still the ones their items in the plan mean */
function pairedSongs(program: Program, songs: LibrarySong[], items: PlanItem[]): { item: PlanItem; song: LibrarySong }[] {
  const pairs = pairPlan(program, items, songs)
  return items.flatMap((item) => {
    const pair = pairs.get(item.id)
    const row = pair?.match === 'same' && pair.row.kind === 'song' ? pair.row : undefined
    const song = row && songs.find((s) => s.id === row.songId)
    return song ? [{ item, song }] : []
  })
}

/** A song whose original key here is not the one its chart is written in */
export interface KeyQuestion {
  songId: string
  title: string
  from: string
  to: string
}

export function keyQuestions(program: Program, songs: LibrarySong[], news: PlanNews | undefined): KeyQuestion[] {
  if (!news) return []
  const found = new Map<string, KeyQuestion>()
  for (const { item, song } of pairedSongs(program, songs, news.items)) {
    const to = keyToCorrect(song, item)
    if (to && !news.keptKeys.includes(song.id)) {
      found.set(song.id, { songId: song.id, title: song.title, from: song.original_key, to })
    }
  }
  return [...found.values()]
}

/** What the user should know about the plan, without anything to be done here */
export interface PlanNotes {
  assumed: AssumedKey[]
  leftOut: string[]
  arrangements: string[]
  keys: { title: string; plan: string; here: string }[]
}

export function planNotes(program: Program, songs: LibrarySong[], news: PlanNews | undefined): PlanNotes | null {
  if (!news || news.isRead) return null
  const leftOut = pairedSongs(program, songs, news.items).flatMap((p) => (isChartLeftOut(p.song, p.item) ? [p.song.title] : []))
  const notes: PlanNotes = { assumed: news.assumed, leftOut: [...new Set(leftOut)], arrangements: [], keys: [] }
  if (news.isAgain) {
    const pairs = pairPlan(program, news.items, songs)
    for (const item of news.items) {
      const pair = pairs.get(item.id)
      if (pair?.match === 'arrangement') notes.arrangements.push(item.title)
      const other = pair && otherKey(item, pair.row, songs)
      if (other) notes.keys.push(other)
    }
  }
  return Object.values(notes).some((list) => list.length) ? notes : null
}

/** Asks for the charts the plan did not come with, where the song here has none either */
async function withCharts(items: PlanItem[]): Promise<{ items: PlanItem[]; failed: string[] }> {
  const failed: string[] = []
  const answers = new Map<string, ReturnType<typeof fetchPcoSongLyrics>>()
  const ask = (songId: string) => {
    if (!answers.has(songId)) answers.set(songId, fetchPcoSongLyrics(songId))
    return answers.get(songId)!
  }
  const songs = library()
  const search = planSearch()
  const complete = await Promise.all(
    items.map(async (item) => {
      if (item.itemType !== 'song' || !item.songId || chartOfItem(item)) return item
      if (findPlanSong(item, songs, search)?.chart.trim()) return item
      try {
        const own = chartFor(await ask(item.songId), item.arrangementId)
        if (!own) return item
        return {
          ...item,
          chordChart: own.chordChart,
          lyrics: own.lyrics,
          chartKey: own.chordChartKey ?? item.chartKey,
          bpm: item.bpm ?? own.bpm,
          meter: item.meter ?? own.meter,
        }
      } catch (error) {
        console.error('Foaia piesei nu a putut fi adusă din Planning Center', error)
        failed.push(item.id)
        return item
      }
    })
  )
  return { items: complete, failed }
}

/**
 * Gives their chart to the songs of the program that have none. `items` is the whole plan, because
 * which row an item has depends on the others too.
 */
function fillCharts(programId: string, items: PlanItem[]): { filled: LibrarySong[]; assumed: AssumedKey[] } {
  const filled = new Map<string, LibrarySong>()
  const assumed: AssumedKey[] = []
  const program = programById(programId)
  for (const { item, song } of program ? pairedSongs(program, library(), items) : []) {
    if (filled.has(song.id)) continue
    const next = fillFromPlan(song, item)
    if (next.song === song) continue
    filled.set(song.id, next.song)
    if (next.assumed) assumed.push(next.assumed)
  }
  if (filled.size) useLibraryStore.setState({ songs: library().map((s) => filled.get(s.id) ?? s) })
  return { filled: [...filled.values()], assumed }
}

const rowsFor = (items: PlanItem[]) =>
  planToItems(items, library(), { now: new Date().toISOString(), newId, lastSteps: lastStepsOf, ...planSearch() })

/** Many plans have no name of their own and carry the one of the service, the same every week */
function titleOf({ title, serviceTypeName }: PlanInfo, date: string | null): string {
  const own = title.trim()
  if (date && (!own || own === serviceTypeName.trim())) {
    return capitalized(dayName(date, toLocalDate(new Date())))
  }
  return own || serviceTypeName
}

function createFrom(plan: PlanInfo, items: PlanItem[]): { id: string; assumed: AssumedKey[] } {
  const { items: rows, songs, assumed } = rowsFor(items)
  const date = planDate(plan)
  // First the songs, which the rows need in order to be shown
  if (songs !== library()) useLibraryStore.setState({ songs })
  const id = useProgramStore.getState().createProgram({
    title: titleOf(plan, date),
    date,
    details: `Planning Center • ${plan.serviceTypeName}`,
    items: rows,
    source: {
      kind: 'planning-center',
      serviceTypeId: plan.serviceTypeId,
      planId: plan.planId,
      lastPulledAt: new Date().toISOString(),
    },
  })
  useBoardSetlistStore.getState().setVisible(id, true)
  return { id, assumed }
}

export interface BroughtPlan {
  programId: string
  isNew: boolean
  /** Items of the plan the program does not have */
  newCount: number
  /** Songs already here that now have a chart */
  filled: LibrarySong[]
  /** Songs whose chords could not be asked for */
  failedCount: number
}

/**
 * Makes a program from a plan, or finds the one already made. Everything is asked for first and
 * written at the end, in one go; nothing is written when `isStopped` by then, and the answer is null.
 */
export async function bringPlan(plan: PlanInfo, isStopped = () => false): Promise<BroughtPlan | null> {
  const details = await fetchPlanDetails(plan.serviceTypeId, plan.planId)
  if (isStopped()) return null
  const { items, failed } = await withCharts(details.items)
  if (isStopped()) return null

  const known = programOfPlan(useProgramStore.getState().programs, plan.planId)
  const offered = known ? newPlanItems(known, items, library()).map((i) => i.id) : []
  const { filled, assumed: assumedNow } = known ? fillCharts(known.id, items) : { filled: [], assumed: [] }
  const made = known ? null : createFrom(plan, items)
  const programId = known?.id ?? made!.id
  updateNews(programId, { ...NO_NEWS, items, failed, offered, assumed: made?.assumed ?? assumedNow, isAgain: !!known })
  return { programId, isNew: !known, newCount: offered.length, filled, failedCount: failed.length }
}

/**
 * Adds what the plan has new, beside its neighbours, as one change that can be undone. The other rows
 * stay as they are. Returns the new rows.
 */
export function addNewFromPlan(programId: string): ProgramItem[] {
  const news = usePlanNews.getState().byProgram[programId]
  const program = programById(programId)
  const missing = program ? offeredBy(program, news) : []
  dismissOffer(programId)
  if (!missing.length) return []

  const { items: rows, songs, assumed } = rowsFor(missing)
  if (songs !== library()) useLibraryStore.setState({ songs })
  const { placeItems, updateProgram } = useProgramStore.getState()
  placeItems(programId, rows, (items, added) => placePlanItems(items, added, news.items))
  if (program!.source) updateProgram(programId, { source: { ...program!.source, lastPulledAt: new Date().toISOString() } })
  if (assumed.length) updateNews(programId, { assumed: [...news.assumed, ...assumed], isRead: false })
  return rows
}

/** Asks again for the charts that could not be brought. Returns the songs that have one now. */
export async function retryCharts(programId: string): Promise<LibrarySong[]> {
  const { items, failed } = usePlanNews.getState().byProgram[programId]
  const again = await withCharts(items.filter((i) => failed.includes(i.id)))
  const brought = new Map(again.items.map((i) => [i.id, i]))
  const news = usePlanNews.getState().byProgram[programId]
  const all = news.items.map((i) => brought.get(i.id) ?? i)
  const { filled, assumed } = fillCharts(programId, all)
  updateNews(programId, {
    items: all,
    failed: again.failed,
    ...(assumed.length && { assumed: [...news.assumed, ...assumed], isRead: false }),
  })
  return filled
}
