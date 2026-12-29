import { create } from 'zustand'
import {
  chartOfItem,
  fillFromPlan,
  findPlanSong,
  newPlanItems,
  placePlanItems,
  planDate,
  planToItems,
  type PlanInfo,
  type PlanItem,
} from '@/domain/importPlan'
import type { LibrarySong, Program, ProgramItem } from '@/domain/model'
import { toLocalDate } from '@/domain/program'
import { fetchPcoSongLyrics, fetchPlanDetails } from '@/lib/pcoApi'
import { capitalized, dayName } from '@/lib/romanian'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { lastStepsOf } from './songRows'
import { newId, useProgramStore } from './useProgramStore'

/** What was found when a plan was last brought; the user decides about it on the page of the program */
export interface PlanNews {
  items: PlanItem[]
  /** Ids of the items the program did not have, when the plan was brought again */
  offered: string[]
  /** Ids of the songs whose chords could not be asked for */
  failed: string[]
}

/** Not saved: bringing the plan again finds the same things */
export const usePlanNews = create<{ byProgram: Record<string, PlanNews> }>(() => ({ byProgram: {} }))

const updateNews = (programId: string, patch: Partial<PlanNews>) =>
  usePlanNews.setState(({ byProgram }) => ({
    byProgram: {
      ...byProgram,
      [programId]: { ...(byProgram[programId] ?? { items: [], offered: [], failed: [] }), ...patch },
    },
  }))

/** Until the plan is brought again, nothing more is said about it */
export const dismissOffer = (programId: string) => updateNews(programId, { offered: [] })
export const dismissFailed = (programId: string) => updateNews(programId, { failed: [] })

const programById = (id: string) => useProgramStore.getState().programs.find((p) => p.id === id)
const library = () => useLibraryStore.getState().songs

/** The program made from a plan; the last one changed, if an older version made several */
export const programOfPlan = (programs: Program[], planId: string): Program | undefined =>
  programs
    .filter((p) => p.source?.planId === planId)
    .reduce<Program | undefined>((last, p) => (last && last.updatedAt >= p.updatedAt ? last : p), undefined)

/** Items still missing from the program, of those found when the plan was brought again */
export const offeredBy = (program: Program, news: PlanNews | undefined): PlanItem[] =>
  news?.offered.length ? newPlanItems(program, news.items).filter((i) => news.offered.includes(i.id)) : []

/** Songs of the program that are still without a chart because it could not be asked for */
export function chartsNotBrought(program: Program, songs: LibrarySong[], news: PlanNews | undefined): LibrarySong[] {
  if (!news?.failed.length) return []
  const ids = new Set(
    program.items.flatMap((i) => (i.kind === 'song' && news.failed.includes(i.pcoItemId ?? '') ? [i.songId] : []))
  )
  return songs.filter((s) => ids.has(s.id) && !s.chart.trim())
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
  const complete = await Promise.all(
    items.map(async (item) => {
      if (item.itemType !== 'song' || !item.songId || chartOfItem(item)) return item
      if (findPlanSong(item, songs)?.chart.trim()) return item
      try {
        const { arrangements, best } = await ask(item.songId)
        // The chords of another arrangement may not be the ones that will be played
        const own = item.arrangementId ? arrangements?.find((a) => a.id === item.arrangementId) : best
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

/** Gives their chart to the songs of the program that have none. Returns the songs that got one. */
function fillCharts(programId: string, items: PlanItem[]): LibrarySong[] {
  const filled = new Map<string, LibrarySong>()
  for (const row of programById(programId)?.items ?? []) {
    const item = row.kind === 'song' && items.find((i) => i.id === row.pcoItemId)
    const song = item && !filled.has(row.songId) && library().find((s) => s.id === row.songId)
    if (!song) continue
    const next = fillFromPlan(song, item)
    if (next !== song) filled.set(song.id, next)
  }
  if (filled.size) useLibraryStore.setState({ songs: library().map((s) => filled.get(s.id) ?? s) })
  return [...filled.values()]
}

const rowsFor = (items: PlanItem[]) =>
  planToItems(items, library(), { now: new Date().toISOString(), newId, lastSteps: lastStepsOf })

/** Many plans have no name of their own and carry the one of the service, the same every week */
function titleOf({ title, serviceTypeName }: PlanInfo, date: string | null): string {
  const own = title.trim()
  if (date && (!own || own === serviceTypeName.trim())) {
    return capitalized(dayName(date, toLocalDate(new Date())))
  }
  return own || serviceTypeName
}

function createFrom(plan: PlanInfo, items: PlanItem[]): string {
  const { items: rows, songs } = rowsFor(items)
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
  return id
}

export interface BroughtPlan {
  programId: string
  isNew: boolean
  /** Items of the plan the program does not have */
  newCount: number
  /** Songs already here that now have a chart */
  filled: LibrarySong[]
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
  const programId = known?.id ?? createFrom(plan, items)
  const offered = known ? newPlanItems(known, items).map((i) => i.id) : []
  const filled = known ? fillCharts(programId, items) : []
  updateNews(programId, { items, failed, offered })
  return { programId, isNew: !known, newCount: offered.length, filled }
}

/** Adds what the plan has new, beside its neighbours. The other rows stay as they are. Returns the new rows. */
export function addNewFromPlan(programId: string): ProgramItem[] {
  const news = usePlanNews.getState().byProgram[programId]
  const program = programById(programId)
  const missing = program ? offeredBy(program, news) : []
  dismissOffer(programId)
  if (!missing.length) return []

  const { items: rows, songs } = rowsFor(missing)
  if (songs !== library()) useLibraryStore.setState({ songs })
  const now = new Date().toISOString()
  useProgramStore.setState(({ programs }) => ({
    programs: programs.map((p) =>
      p.id === programId
        ? {
            ...p,
            items: placePlanItems(p.items, rows, news.items),
            source: p.source && { ...p.source, lastPulledAt: now },
            updatedAt: now,
          }
        : p
    ),
  }))
  return rows
}

/** Asks again for the charts that could not be brought. Returns the songs that have one now. */
export async function retryCharts(programId: string): Promise<LibrarySong[]> {
  const { items, failed } = usePlanNews.getState().byProgram[programId]
  const again = await withCharts(items.filter((i) => failed.includes(i.id)))
  const brought = new Map(again.items.map((i) => [i.id, i]))
  const filled = fillCharts(programId, again.items)
  updateNews(programId, {
    items: usePlanNews.getState().byProgram[programId].items.map((i) => brought.get(i.id) ?? i),
    failed: again.failed,
  })
  return filled
}
