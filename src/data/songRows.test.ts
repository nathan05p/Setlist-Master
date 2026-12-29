import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { program, row, song } from '@/domain/testData'
import { songsForProgram } from '@/domain/program'
import { useLibraryStore } from '@/store/useLibraryStore'
import type { PcoItem, PcoPlan } from '@/store/usePcoStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { fetchMissingChart } from './fetchMissingChart'
import { installMemoryStorage } from './memoryStorage'
import { addSongFromAi, createProgramFromPlan, newSongRow, rowInChosenKey, rowInKey, songOfPlanItem } from './songRows'
import { chooseKey, stepsOf, transposeTo } from './songKey'
import { useProgramStore } from './useProgramStore'

const { fetchPcoSongLyrics } = vi.hoisted(() => ({ fetchPcoSongLyrics: vi.fn() }))
vi.mock('@/lib/pcoApi', () => ({ fetchPcoSongLyrics }))

const PLAN: PcoPlan = {
  id: 'pl1',
  serviceTypeId: 'st1',
  serviceTypeName: 'Duminică',
  title: 'Serviciu',
  dates: '3 ianuarie 2027',
  sortDate: '2027-01-03T10:00:00Z',
}
const item = (id: string, title: string, more: Partial<PcoItem> = {}): PcoItem => ({
  id,
  title,
  itemType: 'song',
  length: '',
  sequence: 1,
  ...more,
})
const songs = () => useLibraryStore.getState().songs

beforeEach(() => {
  installMemoryStorage()
  useLibraryStore.setState({ songs: [] })
  useProgramStore.setState({ programs: [] })
  useWorkspaceStore.setState({ currentProgramId: null })
  fetchPcoSongLyrics.mockReset()
})

afterEach(() => vi.unstubAllGlobals())

test('a new row starts in the key the song was last used in', () => {
  const oceans = song('s1', { transpose_steps: 1 })
  expect(newSongRow(oceans).transpose).toBe(1)
  useProgramStore.setState({ programs: [program('p1', { items: [row('r1', 's1', { transpose: 3 })] })] })
  expect(newSongRow(oceans)).toMatchObject({ songId: 's1', transpose: 3, bpm: null })
})

test('a plan becomes a program: its order, the key of the day, and no invented key', () => {
  useLibraryStore.setState({
    songs: [song('s1', { title: 'Oceans', original_key: 'D', tempo: 66, chart: '[D]al meu' })],
  })
  const id = createProgramFromPlan(
    PLAN,
    [
      item('i1', 'Har', { bpm: 70, description: 'doar pian' }),
      item('i0', 'Anunțuri', { itemType: 'item' }),
      item('i2', 'oceans', { songKey: 'E', bpm: 64, chordChart: '[E]al lor' }),
    ],
    'Duminică'
  )
  const created = useProgramStore.getState().programs.find((p) => p.id === id)!
  expect(created).toMatchObject({ date: '2027-01-03', source: { planId: 'pl1' } })
  const rows = songsForProgram(created, songs())
  expect(rows.map((r) => [r.song.title, r.key, r.bpm, r.item.note])).toEqual([
    ['Har', '', 70, 'doar pian'],
    ['Oceans', 'E', 64, ''],
  ])
  // The chart written here is not replaced
  expect(songs().map((s) => s.chart)).toEqual(['[D]al meu', ''])
})

test('the same song from Planning Center is not added twice', () => {
  const from = { title: 'Har', songId: '7', arrangementId: 'a1', chordChart: '[F]Har' }
  const first = songOfPlanItem(from)
  expect(songOfPlanItem({ ...from, title: 'Har (nou)' }).id).toBe(first.id)
  expect(songOfPlanItem({ ...from, arrangementId: 'a2' }).id).not.toBe(first.id)
  expect(songs()).toHaveLength(2)
})

test('a song known by its title is linked to Planning Center, keeping what it has', () => {
  useLibraryStore.setState({ songs: [song('s1', { title: 'Har', chart: '[F]al meu' })] })
  const from = { title: 'har', songId: '7', arrangementId: 'a1', chordChart: '[F]al lor' }
  expect(songOfPlanItem(from)).toMatchObject({
    id: 's1',
    chart: '[F]al meu',
    pco: { songId: '7', arrangementId: 'a1', chartSnapshot: '[F]al lor' },
  })
  expect(songOfPlanItem({ ...from, title: 'Har (nou)' }).id).toBe('s1')
  expect(songOfPlanItem({ title: 'Har', songId: '9' }).id).not.toBe('s1')
  expect(songs()[0].pco).toMatchObject({ songId: '7' })
})

test.each([
  ['2027-01-03T23:30:00Z', '2027-01-04'],
  ['2027-01-03', '2027-01-03'],
  ['cândva', null],
  [undefined, null],
])('the program of a plan dated %s is on the day it is here: %s', (sortDate, date) => {
  vi.stubEnv('TZ', 'Europe/Bucharest')
  const id = createProgramFromPlan({ ...PLAN, sortDate } as PcoPlan, [], 'Seara')
  vi.unstubAllEnvs()
  expect(useProgramStore.getState().programs.find((p) => p.id === id)!.date).toBe(date)
})

test('a row takes the key asked for, or keeps it as a note when no transposition leads there', () => {
  const oceans = song('s1', { original_key: 'D' })
  const start = row('r1', 's1', { transpose: 1 })
  expect(rowInKey(start, oceans, 'E')).toEqual({ ...start, transpose: 2 })
  expect(rowInKey(start, oceans, 'Bm')).toEqual({ ...start, keyHint: 'Bm' })
  expect(rowInKey(start, song('s2', { original_key: 'Bm' }), 'D')).toEqual({ ...start, keyHint: 'D' })
  expect(rowInKey(start, oceans, '')).toEqual(start)
})

test('a song read from a photo fills the one with its title, or stands beside it', () => {
  useLibraryStore.setState({
    songs: [song('s1', { title: 'Har', chart: '', original_key: '', tempo: null }), song('s2', { title: 'Oceans', chart: '[D]al meu' })],
  })
  const meta = (title: string) => ({ title, key: 'G', bpm: 70, meter: '3/4' })
  expect(addSongFromAi(meta('har'), '[G]Citit')).toMatchObject({
    id: 's1',
    title: 'Har',
    chart: '[G]Citit',
    original_key: 'G',
    tempo: 70,
  })
  expect(addSongFromAi(meta('Har'), '[G]Citit ').id).toBe('s1')
  expect(addSongFromAi(meta('Oceans'), '[D]al  meu').id).toBe('s2')
  expect(songs()).toHaveLength(2)

  const other = addSongFromAi(meta('Oceans'), '[G]Alt text')
  expect(other).toMatchObject({ title: 'Oceans', chart: '[G]Alt text', arrangement: 'Varianta citită de AI' })
  expect(songs().map((s) => s.chart)).toEqual(['[G]Citit', '[D]al meu', '[G]Alt text'])
  expect(addSongFromAi(meta('Oceans'), '[G]Alt text').id).toBe(other.id)
  expect(addSongFromAi(null, 'Vers')).toMatchObject({ title: 'Piesă extrasă din poză', original_key: '' })
  expect(songs().at(-1)).not.toHaveProperty('arrangement')
})

const rowSteps = () =>
  useProgramStore.getState().programs.flatMap((p) => p.items.map((i) => i.kind === 'song' && i.transpose))
const twoPrograms = (...library: ReturnType<typeof song>[]) => {
  useLibraryStore.setState({ songs: library })
  useProgramStore.setState({
    programs: [
      program('p1', { items: [row('r1', 's1'), row('r2', 's1', { transpose: 2 })] }),
      program('p2', { items: [row('r3', 's1', { transpose: 2 })] }),
    ],
  })
}
const heardIn = (programId: string) =>
  songsForProgram(useProgramStore.getState().programs.find((p) => p.id === programId)!, songs()).map((r) => r.key)

test('a key chosen for a row changes that row, not the song and not other programs', () => {
  twoPrograms(song('s1', { original_key: 'D' }))
  chooseKey({ songId: 's1', programId: 'p1', itemId: 'r1' }, 'A')
  expect(rowSteps()).toEqual([-5, 2, 2])
  expect(songs()[0]).toEqual(song('s1', { original_key: 'D' }))
  transposeTo({ songId: 's1', programId: 'p1', itemId: 'r2' }, 7)
  expect(rowSteps()).toEqual([-5, -5, 2])
  // A minor key cannot be reached from a major one
  chooseKey({ songId: 's1', programId: 'p1', itemId: 'r1' }, 'Bm')
  expect(rowSteps()).toEqual([-5, -5, 2])
})

test('without a program the song itself is transposed', () => {
  twoPrograms(song('s1', { original_key: 'D' }))
  chooseKey({ songId: 's1' }, 'E')
  expect(songs()[0]).toMatchObject({ original_key: 'D', transpose_steps: 2 })
  expect(stepsOf({ songId: 's1' })).toBe(2)
  expect(rowSteps()).toEqual([0, 2, 2])
})

test('a song without a key shows exactly the key chosen for it, and no chord moves', () => {
  twoPrograms(song('s1', { original_key: '' }))
  chooseKey({ songId: 's1', programId: 'p1', itemId: 'r2' }, 'G')
  expect(songs()[0].original_key).toBe('F')
  expect(rowSteps()).toEqual([0, 2, 2])
  expect(heardIn('p1')).toEqual(['F', 'G'])
  expect(heardIn('p2')).toEqual(['G'])
})

test('a song without a key added by hand in G shows G, though it was last moved by 2', () => {
  twoPrograms(song('s1', { original_key: '' }))
  const added = rowInChosenKey(newSongRow(songs()[0]), songs()[0], 'G')
  useProgramStore.getState().addItems('p1', [added])
  expect(heardIn('p1').at(-1)).toBe('G')
  expect(added.keyHint).toBeUndefined()
})

test('a fetched chart fills an empty song and never replaces one written meanwhile', async () => {
  useLibraryStore.setState({ songs: [song('s1', { chart: '', original_key: '' }), song('s2', { chart: '' })] })
  fetchPcoSongLyrics.mockResolvedValue({ best: { chordChart: '[G]adus', chordChartKey: 'G' } })
  expect(await fetchMissingChart('s1', '7')).toBe('[G]adus')
  expect(songs()[0]).toMatchObject({ chart: '[G]adus', original_key: 'G' })

  const waiting = fetchMissingChart('s2', '8')
  useLibraryStore.getState().updateSong('s2', { chart: '[C]scris acum' })
  expect(await waiting).toBe('[C]scris acum')

  vi.spyOn(console, 'error').mockImplementation(() => {})
  fetchPcoSongLyrics.mockRejectedValue(new Error('fără net'))
  expect(await fetchMissingChart('s1', '7')).toBe('[G]adus')
})
