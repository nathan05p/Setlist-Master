import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { PlanInfo, PlanItem } from '@/domain/importPlan'
import { songsForProgram } from '@/domain/program'
import { row, song } from '@/domain/testData'
import { useLibraryStore } from '@/store/useLibraryStore'
import { addNewFromPlan, bringPlan, chartsNotBrought, offeredBy, retryCharts, usePlanNews } from './bringPlan'
import { installMemoryStorage } from './memoryStorage'
import { useProgramStore } from './useProgramStore'

const { fetchPlanDetails, fetchPcoSongLyrics } = vi.hoisted(() => ({
  fetchPlanDetails: vi.fn(),
  fetchPcoSongLyrics: vi.fn(),
}))
vi.mock('@/lib/pcoApi', () => ({ fetchPlanDetails, fetchPcoSongLyrics }))

const PLAN: PlanInfo = {
  planId: 'pl1',
  serviceTypeId: 'st1',
  serviceTypeName: 'Duminică',
  title: 'Botez',
  sortDate: '2027-01-03T08:00:00Z',
}
const har: PlanItem = { id: 'i1', title: 'Har', itemType: 'song', songId: '7', arrangementId: '70', chordChart: '[F]Har', chartKey: 'F', songKey: 'G' }
const sermon: PlanItem = { id: 'i2', title: 'Predică', itemType: 'item', lengthSeconds: 2100 }
const oceans: PlanItem = { id: 'i3', title: 'Oceans', itemType: 'song', songId: '8', arrangementId: '80' }
const answer = (...items: PlanItem[]) => fetchPlanDetails.mockResolvedValue({ items, teams: [], planNotes: [] })

const songs = () => useLibraryStore.getState().songs
const programs = () => useProgramStore.getState().programs
const newsOf = (id: string) => usePlanNews.getState().byProgram[id]

beforeEach(() => {
  installMemoryStorage()
  useLibraryStore.setState({ songs: [] })
  useProgramStore.setState({ programs: [] })
  usePlanNews.setState({ byProgram: {} })
  fetchPlanDetails.mockReset()
  fetchPcoSongLyrics.mockReset()
  fetchPcoSongLyrics.mockResolvedValue({ best: null, arrangements: [] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('a plan becomes a program with its songs and moments', async () => {
  answer({ id: 'h', title: 'Închinare', itemType: 'header' }, har, sermon)
  const result = await bringPlan(PLAN)
  expect(programs()).toHaveLength(1)
  const [made] = programs()
  expect(result).toMatchObject({ programId: made.id, newCount: 0 })
  expect(made).toMatchObject({
    title: 'Botez',
    date: '2027-01-03',
    source: { kind: 'planning-center', planId: 'pl1', serviceTypeId: 'st1' },
  })
  expect(made.items.map((i) => i.kind)).toEqual(['song', 'moment'])
  expect(songsForProgram(made, songs())[0]).toMatchObject({ key: 'G', song: { original_key: 'F', chart: '[F]Har' } })
  expect(offeredBy(made, newsOf(made.id))).toEqual([])
})

test('a plan named only after its service is called by its day', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-29T10:00:00Z') })
  answer(har)
  await bringPlan({ ...PLAN, title: 'Duminică' })
  expect(programs()[0].title).toBe('Duminică, 3 ianuarie')
  await bringPlan({ ...PLAN, planId: 'pl2', title: 'Duminică', sortDate: undefined })
  expect(programs()[1]).toMatchObject({ title: 'Duminică', date: null })
})

test('a failure leaves nothing behind', async () => {
  fetchPlanDetails.mockRejectedValue(new Error('fără net'))
  await expect(bringPlan(PLAN)).rejects.toThrow('fără net')
  expect([programs(), songs()]).toEqual([[], []])
})

test('nothing is written once the user has given up, before or during the charts', async () => {
  let isStopped = false
  fetchPlanDetails.mockImplementation(async () => {
    isStopped = true
    return { items: [har], teams: [], planNotes: [] }
  })
  expect(await bringPlan(PLAN, () => isStopped)).toBeNull()

  isStopped = false
  answer(har, oceans)
  fetchPcoSongLyrics.mockImplementation(async () => {
    isStopped = true
    return { best: null, arrangements: [] }
  })
  expect(await bringPlan(PLAN, () => isStopped)).toBeNull()
  expect([programs(), songs()]).toEqual([[], []])
})

test('asked for twice at the same time, it makes one program', async () => {
  answer(har, sermon)
  const [a, b] = await Promise.all([bringPlan(PLAN), bringPlan(PLAN)])
  expect(a!.programId).toBe(b!.programId)
  expect(programs()).toHaveLength(1)
  expect(songs()).toHaveLength(1)
})

test('what was written while the plan was on its way is kept', async () => {
  answer(oceans)
  fetchPcoSongLyrics.mockImplementation(async () => {
    useLibraryStore.setState({ songs: [song('s1', { title: 'Oceans', chart: '[D]Scris acum', original_key: 'D' })] })
    return { best: null, arrangements: [{ id: '80', chordChart: '[G]Din plan', chordChartKey: 'G' }] }
  })
  await bringPlan(PLAN)
  expect(songs()).toHaveLength(1)
  expect(songs()[0]).toMatchObject({ chart: '[D]Scris acum', original_key: 'D' })
})

test('the same plan again opens its program and only offers what is new', async () => {
  answer(har, oceans)
  const first = await bringPlan(PLAN)
  const { updateItem, addItems, moveItem } = useProgramStore.getState()
  const [rowHar, rowOceans] = programs()[0].items
  updateItem(first!.programId, rowHar.id, { note: 'Fără tobe', transpose: 5, bpm: 71 })
  addItems(first!.programId, [row('mine', songs()[0].id)])
  moveItem(first!.programId, 2, 0)
  const before = programs()[0]
  const library = songs()

  answer({ ...har, songKey: 'A', description: 'altceva', bpm: 90 }, sermon, oceans)
  expect(await bringPlan(PLAN)).toMatchObject({ programId: first!.programId, newCount: 1 })
  expect(programs()).toEqual([before])
  expect(songs()).toEqual(library)
  expect(offeredBy(before, newsOf(before.id)).map((i) => i.title)).toEqual(['Predică'])

  const added = addNewFromPlan(before.id)
  expect(added).toHaveLength(1)
  expect(programs()[0].items).toEqual([before.items[0], before.items[1], added[0], rowOceans])
  expect(addNewFromPlan(before.id)).toEqual([])
  expect(programs()[0].items).toHaveLength(4)
})

test('a row taken out is offered when the plan is brought again, not right after', async () => {
  answer(har, sermon)
  const { programId } = (await bringPlan(PLAN))!
  useProgramStore.getState().removeItem(programId, programs()[0].items[0].id)
  expect(offeredBy(programs()[0], newsOf(programId))).toEqual([])
  expect(await bringPlan(PLAN)).toMatchObject({ newCount: 1 })
  expect(programs()[0].items).toHaveLength(1)
  useProgramStore.getState().undo(programId)
  expect(offeredBy(programs()[0], newsOf(programId))).toEqual([])
})

test('charts that did not load are named and can be asked for again', async () => {
  answer(har, oceans, { ...oceans, id: 'i4' }, { ...oceans, id: 'i5', title: 'Izvor', songId: '9' })
  fetchPcoSongLyrics.mockImplementation(async (id: string) => {
    if (id === '8') throw new Error('fără net')
    return { best: null, arrangements: [] }
  })
  const { programId } = (await bringPlan(PLAN))!
  // One request for a song that is there twice; one without chords in Planning Center is no failure
  expect(fetchPcoSongLyrics.mock.calls.map(([id]) => id).sort()).toEqual(['8', '9'])
  const missing = () => chartsNotBrought(programs()[0], songs(), newsOf(programId)).map((s) => s.title)
  expect(missing()).toEqual(['Oceans'])

  await retryCharts(programId)
  expect(missing()).toEqual(['Oceans'])

  fetchPcoSongLyrics.mockResolvedValue({
    best: { id: '79', chordChart: '[C]Alt aranjament', chordChartKey: 'C' },
    arrangements: [{ id: '80', chordChart: '[D]Al lui', lyrics: '', chordChartKey: 'D' }],
  })
  expect((await retryCharts(programId)).map((s) => s.title)).toEqual(['Oceans'])
  expect(missing()).toEqual([])
  expect(songs().find((s) => s.title === 'Oceans')).toMatchObject({ chart: '[D]Al lui', original_key: 'D' })
})

test('chords written in Planning Center later fill the empty song when the plan is brought again', async () => {
  answer(oceans)
  const { programId } = (await bringPlan(PLAN))!
  const before = programs()
  answer({ ...oceans, chordChart: '[D]Acum', chartKey: 'D' })
  const again = await bringPlan(PLAN)
  expect(again).toMatchObject({ programId, newCount: 0 })
  expect(again!.filled.map((s) => s.title)).toEqual(['Oceans'])
  expect(songs()[0].chart).toBe('[D]Acum')
  expect(programs()).toEqual(before)
})
