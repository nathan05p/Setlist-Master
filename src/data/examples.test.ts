import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { chartSections } from '@/domain/chart'
import { missingIn, songsForProgram } from '@/domain/program'
import { row } from '@/domain/testData'
import type { CanvasLayer } from '@/types/canvas'
import { installMemoryStorage } from './memoryStorage'

const recorded = vi.hoisted(() => vi.fn<() => Promise<Set<string>>>())
vi.mock('@/lib/audio/audioStorage', () => ({ songsWithRecordings: recorded }))

beforeEach(() => {
  installMemoryStorage()
  vi.resetModules()
  recorded.mockReset().mockResolvedValue(new Set())
})
afterEach(() => vi.unstubAllGlobals())

async function open() {
  const [boot, programStore, libraryStore, canvasStore, examples] = await Promise.all([
    import('./boot'),
    import('./useProgramStore'),
    import('@/store/useLibraryStore'),
    import('@/store/useCanvasStore'),
    import('./examples'),
  ])
  expect(boot.bootData()).toEqual({ status: 'ready' })
  const programs = programStore.useProgramStore
  const library = libraryStore.useLibraryStore
  const find = (id: string) => programs.getState().programs.find((p) => p.id === id)!
  return {
    ...examples,
    programs,
    library,
    find,
    canvas: canvasStore.useCanvasStore,
    leaving: async (id: string) => (await examples.exampleSongsOf(find(id))).map((s) => s.title),
  }
}

it('adds a program that lacks nothing, with a sermon between its songs', async () => {
  const { addExample, find, library } = await open()
  const program = find(addExample())
  const { songs } = library.getState()
  expect(program).toMatchObject({ title: 'Exemplu: program de duminică', date: null })
  expect(program.items.map((i) => i.kind)).toEqual(['song', 'moment', 'song'])
  expect(program.items[1]).toMatchObject({ title: 'Predică', durationSec: 2100 })
  expect(songsForProgram(program, songs).map((r) => [r.song.title, r.key, r.bpm, r.meter])).toEqual([
    ['Amazing Grace', 'G', 72, '3/4'],
    ['O, ce veste minunată', 'D', 96, '4/4'],
  ])
  expect(missingIn(program, songs)).toEqual([])
  expect(chartSections(songs[0].chart)[0]).toMatchObject({
    name: 'Verse 1',
    chords: ['G', 'C', 'G', 'D', 'G', 'C', 'G', 'D', 'G'],
  })
  expect(chartSections(songs[1].chart)[0]).toMatchObject({ name: 'Strofa 1' })
})

it('takes along only the songs nobody has made their own', async () => {
  const { addExample, leaving, library, programs } = await open()
  const id = addExample()
  const [grace, news] = library.getState().songs
  expect(await leaving(id)).toEqual(['Amazing Grace', 'O, ce veste minunată'])

  library.getState().updateSong(grace.id, { notes: 'Intru încet' })
  expect(await leaving(id)).toEqual(['O, ce veste minunată'])
  programs.getState().createProgram({ title: 'Al meu', items: [row('r1', news.id)] })
  expect(await leaving(id)).toEqual([])
})

it('keeps a song that is drawn on a board of its own or of another program', async () => {
  const { addExample, leaving, library, canvas } = await open()
  const id = addExample()
  const [grace, news] = library.getState().songs
  const layer = (key: string, board: string, songRef?: string) =>
    ({ id: key, song_id: board, type: 'NOTE', content: {}, x: 0, y: 0, rotation: 0, z_index: 1, is_locked: false, songRef }) as CanvasLayer
  canvas.getState().addLayers([layer('a', id, grace.id)])
  expect(await leaving(id)).toHaveLength(2)
  canvas.getState().addLayers([layer('b', grace.id), layer('c', 'other', news.id)])
  expect(await leaving(id)).toEqual([])
})

it('keeps a song with a recording, and both when the recordings cannot be read', async () => {
  const { addExample, leaving, library } = await open()
  const id = addExample()
  recorded.mockResolvedValue(new Set([library.getState().songs[0].id]))
  expect(await leaving(id)).toEqual(['O, ce veste minunată'])
  recorded.mockRejectedValue(new Error('locked'))
  expect(await leaving(id)).toEqual([])
})

it('takes nothing along with a program that is not the example', async () => {
  const { addExample, leaving, programs } = await open()
  const id = addExample()
  programs.getState().updateProgram(id, { title: 'Programul meu' })
  expect(await leaving(id)).toEqual([])
})

it('uses the untouched songs of an earlier example again', async () => {
  const { addExample, library, programs } = await open()
  programs.getState().removeProgram(addExample())
  addExample()
  expect(library.getState().songs).toHaveLength(2)
})
