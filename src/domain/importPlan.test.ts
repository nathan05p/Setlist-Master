import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  groupPlans,
  newPlanItems,
  placePlanItems,
  planDate,
  planToItems,
  withChart,
  type PlanInfo,
  type PlanItem,
} from './importPlan'
import type { LibrarySong, ProgramItem } from './model'
import { program, row, song } from './testData'

let nextId = 0
beforeEach(() => {
  nextId = 0
})
const pco = (title: string, more: Partial<PlanItem> = {}): PlanItem => ({
  id: `i-${title}`,
  itemType: 'song',
  title,
  ...more,
})
const run = (items: PlanItem[], songs: LibrarySong[] = []) =>
  planToItems(items, songs, { now: '2026-12-29T10:00:00Z', newId: () => `n${++nextId}` })
const plan: PlanInfo = { planId: 'pl1', serviceTypeId: 'st1', title: 'Serviciu', serviceTypeName: 'Duminică' }

it('takes the chart key as the original and the plan key as a transposition', () => {
  const { items, songs } = run([pco('Oceans', { songId: '7', arrangementId: '70', chartKey: 'D', songKey: 'E', description: 'Fără tobe' })])
  expect(songs[0]).toMatchObject({ original_key: 'D', pco: { songId: '7', arrangementId: '70' } })
  expect(items[0]).toMatchObject({ kind: 'song', transpose: 2, note: 'Fără tobe' })
  expect(songs[0].chart).not.toContain('Fără tobe')
})

it('uses the plan key when the chart has none, and leaves it unknown when both are missing', () => {
  expect(run([pco('A', { songKey: 'E' })]).songs[0].original_key).toBe('E')
  expect(run([pco('A', {})]).songs[0].original_key).toBe('')
})

it.each(['H', 'Do', '?'])('does not guess when a key is written as "%s"', (odd) => {
  const inPlan = run([pco('A', { songKey: odd })])
  expect(inPlan.songs[0].original_key).toBe('')
  // Shown as it is written, for the user to decide
  expect(inPlan.items[0]).toMatchObject({ transpose: 0, keyHint: odd })

  // The chords are in that key, so the one of the plan is not theirs
  const inChart = run([pco('A', { chartKey: odd, songKey: 'E', chordChart: '[C]Vers' })])
  expect(inChart.songs[0].original_key).toBe('')
  expect(inChart.items[0]).toMatchObject({ transpose: 0, keyHint: 'E' })
})

it('reads a key with a rare name as the one it sounds like', () => {
  const { items, songs } = run([pco('A', { chartKey: 'A', songKey: 'Cb' })])
  expect(songs[0].original_key).toBe('A')
  expect(items[0]).toMatchObject({ transpose: 2 })
  expect(items[0]).not.toHaveProperty('keyHint')
})

it('keeps a key of the other mode as a hint', () => {
  const { items } = run([pco('A', { chartKey: 'D', songKey: 'Bm' })])
  expect(items[0]).toMatchObject({ transpose: 0, keyHint: 'Bm' })
  expect(run([pco('A', { chartKey: 'D', songKey: 'D' })]).items[0]).not.toHaveProperty('keyHint')
})

it('starts in the key last used when the plan says none', () => {
  const opts = { now: '', newId: () => 'n', lastSteps: () => 3 }
  expect(planToItems([pco('A', { chartKey: 'D' })], [], opts).items[0]).toMatchObject({ transpose: 3 })
  expect(planToItems([pco('A', { chartKey: 'D', songKey: 'D' })], [], opts).items[0]).toMatchObject({ transpose: 0 })
})

it('finds the song again next week and overwrites nothing', () => {
  const mine = song('s1', { title: 'Oceans', original_key: 'D', chart: '[D]Al meu', notes: 'Intru pe G', pco: { songId: '7', arrangementId: '70', chartSnapshot: '[D]Vechi' } })
  const { items, songs } = run([pco('Oceans', { songId: '7', arrangementId: '70', chartKey: 'D', songKey: 'D', chordChart: '[D]Nou' })], [mine])
  expect(songs).toEqual([mine])
  expect(items[0]).toMatchObject({ songId: 's1' })
})

it('matches by title only when the local song has no link', () => {
  const p = [pco('OCEANS', { songId: '7', arrangementId: '70' })]
  expect(run(p, [song('s1', { title: 'Oceans' })]).songs).toHaveLength(1)
  expect(run(p, [song('s1', { title: 'Oceans', pco: { songId: '9', arrangementId: '90', chartSnapshot: '' } })]).songs).toHaveLength(2)
})

it('knows a title written with the old cedilla letters', () => {
  const { songs } = run([pco('  Măreţul   har', { songId: '7' })], [song('s1', { title: 'Mărețul Har' })])
  expect(songs).toHaveLength(1)
  expect(songs[0]).toMatchObject({ title: 'Mărețul Har', pco: { songId: '7' } })
})

it('fills an empty chart and keeps one that is there', () => {
  const from = pco('Har', { songId: '7', chartKey: 'G', chordChart: '[G]Din plan', bpm: 70 })
  expect(run([from], [song('s1', { title: 'Har', chart: ' ', original_key: '' })]).songs[0]).toMatchObject({
    chart: '[G]Din plan',
    original_key: 'G',
  })
  const written = run([from], [song('s1', { title: 'Har', chart: '[D]Al meu', original_key: '', tempo: 64 })])
  expect(written.songs[0]).toMatchObject({ chart: '[D]Al meu', original_key: '', tempo: 64 })
  expect(written.items[0]).toMatchObject({ bpm: 70 })
})

it('writes a chart that fills a song in the key the song already has', () => {
  const empty = song('s1', { chart: '', original_key: 'D' })
  const chart = '[Refren]\n[G]Vers [C/E]doi\nG     D7\nVorbe aici'
  expect(withChart(empty, chart, 'G')).toMatchObject({
    original_key: 'D',
    chart: '[Refren]\n[D]Vers [G/B]doi\nD     A7\nVorbe aici',
  })
  expect(withChart(empty, chart, 'D').chart).toBe(chart)
  expect(withChart(empty, chart, undefined).chart).toBe(chart)
  expect(withChart(empty, '  ', 'G')).toBe(empty)
})

it('gives one song to two rows, and two arrangements to two songs', () => {
  const twice = run([
    pco('Har', { id: 'a', songId: '7', arrangementId: '70', songKey: 'D' }),
    pco('Har', { id: 'b', songId: '7', arrangementId: '70', songKey: 'E' }),
  ])
  expect(twice.songs).toHaveLength(1)
  expect(twice.items.map((i) => [i.kind === 'song' && i.songId, i.kind === 'song' && i.transpose, i.pcoItemId])).toEqual([
    [twice.songs[0].id, 0, 'a'],
    [twice.songs[0].id, 2, 'b'],
  ])
  expect(new Set(twice.items.map((i) => i.id)).size).toBe(2)

  const two = [
    pco('Har', { id: 'a', songId: '7', arrangementId: '70', arrangementName: 'Default Arrangement' }),
    pco('Har', { id: 'b', songId: '7', arrangementId: '71', arrangementName: 'Acustic' }),
  ]
  expect(run(two).songs.map((s) => s.arrangement)).toEqual([undefined, 'Acustic'])
  // Also when the song here does not say which arrangement it is
  const linked = song('s1', { title: 'Har', pco: { songId: '7', arrangementId: null, chartSnapshot: '' } })
  expect(run(two, [linked]).songs.map((s) => s.pco?.arrangementId)).toEqual(['70', '71'])
})

it('turns sermons into moments and skips headings', () => {
  const { items } = run([pco('Închinare', { itemType: 'header' }), pco('Predică', { itemType: 'item', lengthSeconds: 2100 })])
  expect(items).toEqual([expect.objectContaining({ kind: 'moment', title: 'Predică', durationSec: 2100 })])
  expect(run([pco('Video', { itemType: 'media', lengthSeconds: 0, description: 'cu sunet' })]).items[0]).toMatchObject({
    kind: 'moment',
    durationSec: null,
    note: 'cu sunet',
  })
})

describe('the day', () => {
  // Also where the computer running the tests is set to another zone
  beforeEach(() => vi.stubEnv('TZ', 'Europe/Bucharest'))
  afterEach(() => vi.unstubAllEnvs())

  it('uses the local day of the plan, or none', () => {
    expect(planDate({ ...plan, sortDate: '2027-01-02T22:30:00Z' })).toBe('2027-01-03')
    expect(planDate({ ...plan, sortDate: '2027-01-03' })).toBe('2027-01-03')
    expect(planDate({ ...plan, sortDate: undefined })).toBeNull()
    expect(planDate({ ...plan, sortDate: '' })).toBeNull()
    expect(planDate({ ...plan, sortDate: 'fără dată' })).toBeNull()
  })

  it('lists what is ahead first, the nearest at the top, then the past, the latest at the top', () => {
    const at = (planId: string, sortDate?: string, isPast?: boolean) => ({ ...plan, planId, sortDate, isPast })
    const { upcoming, past } = groupPlans(
      [
        at('vechi', '2026-12-13T08:00:00Z', true),
        at('fara'),
        at('departe', '2027-01-10T08:00:00Z'),
        // Its hour has passed, but the day has not
        at('azi', '2026-12-29T06:00:00Z', true),
        at('ieri', '2026-12-28T08:00:00Z', true),
        at('fara-trecut', undefined, true),
      ],
      '2026-12-29'
    )
    expect(upcoming.map((p) => p.planId)).toEqual(['azi', 'departe', 'fara'])
    expect(past.map((p) => p.planId)).toEqual(['ieri', 'vechi', 'fara-trecut'])
  })
})

describe('the same plan again', () => {
  const PLAN = ['A', 'B', 'X', 'C', 'Y'].map((t) => pco(t, { id: t }))
  const here = (id: string): ProgramItem => row(`r${id}`, 's', { pcoItemId: id })
  const placed = (present: ProgramItem[], added: string[]) =>
    placePlanItems(present, added.map(here), PLAN).map((i) => i.id)

  it('offers what the program does not have, also what was taken out, but no headings', () => {
    const mine = program('p', { items: [here('A'), row('own', 's2')] })
    const items = [pco('Grup', { id: 'h', itemType: 'header' }), ...PLAN.slice(0, 2)]
    expect(newPlanItems(mine, items).map((i) => i.id)).toEqual(['B'])
  })

  it('puts new rows beside their neighbours and keeps the others as they are', () => {
    expect(placed([here('A'), here('B'), row('own', 's'), here('C')], ['X', 'Y'])).toEqual(['rA', 'rB', 'rX', 'own', 'rC', 'rY'])
    expect(placed([here('X'), here('C')], ['A', 'B'])).toEqual(['rA', 'rB', 'rX', 'rC'])
  })

  it('puts a row at the end when its neighbours are no longer in the order of the plan', () => {
    expect(placed([here('C'), here('A'), here('B'), row('own', 's')], ['X'])).toEqual(['rC', 'rA', 'rB', 'own', 'rX'])
    expect(placed([row('own', 's')], ['X', 'C'])).toEqual(['own', 'rX', 'rC'])
  })
})
