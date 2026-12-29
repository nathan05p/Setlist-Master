import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { row, song } from '@/domain/testData'
import { PROGRAMS_KEY } from '@/lib/storageKeys'
import { installMemoryStorage, snapshot } from './memoryStorage'

let useProgramStore: typeof import('./useProgramStore').useProgramStore
let useLibraryStore: typeof import('@/store/useLibraryStore').useLibraryStore

const store = () => useProgramStore.getState()
const get = (id: string) => store().programs.find((p) => p.id === id)!
const items = (id: string) => get(id).items
const ids = (id: string) => items(id).map((i) => i.id)
const saved = () => JSON.parse(localStorage.getItem(PROGRAMS_KEY)!)
/** Row ids; the song of row "a" is "song-a" */
const create = (rows: string[]) =>
  store().createProgram({ title: 'Duminică', items: rows.map((id) => row(id, `song-${id}`)) })

beforeEach(async () => {
  vi.useFakeTimers()
  installMemoryStorage()
  vi.resetModules()
  useProgramStore = (await import('./useProgramStore')).useProgramStore
  await useProgramStore.persist.rehydrate()
  useLibraryStore = (await import('@/store/useLibraryStore')).useLibraryStore
  const songs = [...'abcxy'].map((id) => ({ ...song(`song-${id}`), lyrics: null, structure: null }))
  useLibraryStore.setState({ songs })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('programs', () => {
  it('creates a program with everything else empty, and saves it', () => {
    const id = store().createProgram({ title: 'Duminică' })
    expect(get(id)).toEqual({
      id,
      title: 'Duminică',
      date: null,
      details: '',
      items: [],
      source: null,
      lastView: 'fir',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastOpenedAt: null,
    })
    expect(saved()).toEqual({ state: { programs: [get(id)] }, version: 0 })
  })

  it('changes updatedAt on edits but not on opening', () => {
    const id = create(['a'])
    const before = get(id).updatedAt
    vi.advanceTimersByTime(1000)
    store().updateProgram(id, { lastOpenedAt: 'x', lastView: 'tabla' })
    expect(get(id)).toMatchObject({ updatedAt: before, lastOpenedAt: 'x', lastView: 'tabla' })
    store().updateItem(id, 'a', { note: 'x' })
    const afterNote = get(id).updatedAt
    expect(afterNote).not.toBe(before)
    vi.advanceTimersByTime(1000)
    store().updateProgram(id, { title: 'Alt nume' })
    expect(get(id).updatedAt).not.toBe(afterNote)
  })

  it('removes only the program asked for', () => {
    const [first, second] = [create(['a']), create(['b'])]
    store().removeProgram(first)
    expect(store().programs.map((p) => p.id)).toEqual([second])
    expect(store().undo(first)).toBe(false)
  })
})

describe('rows', () => {
  it('adds songs and moments at the end and returns their ids', () => {
    const id = create(['a'])
    const song = store().addSong(id, 's1', 2)
    const moment = store().addMoment(id, 'Predică', 1800)
    store().addItems(id, [row('z', 's2')])
    expect(items(id).slice(1)).toEqual([
      { id: song, kind: 'song', songId: 's1', transpose: 2, bpm: null, note: '', transitionAfter: '' },
      { id: moment, kind: 'moment', title: 'Predică', durationSec: 1800, note: '', transitionAfter: '' },
      row('z', 's2'),
    ])
    expect(new Set(ids(id)).size).toBe(4)
  })

  it('leaves the other programs alone', () => {
    const [first, second] = [create(['a', 'b']), create(['a', 'b'])]
    const before = get(second)
    vi.advanceTimersByTime(1000)
    store().updateItem(first, 'a', { transpose: 3 })
    store().moveItem(first, 0, 1)
    store().removeItem(first, 'a')
    expect(get(second)).toBe(before)
  })

  it('does not mark a program as edited when nothing changed', () => {
    const id = create(['a', 'b'])
    const before = get(id)
    vi.advanceTimersByTime(1000)
    store().removeItem(id, 'nu-exista')
    store().updateItem(id, 'nu-exista', { note: 'x' })
    store().moveItem(id, 1, 1)
    store().moveItem(id, 0, 9)
    expect(get(id)).toBe(before)
    expect(store().undo(id)).toBe(false)
  })

  it('removes a song from every program, and undo does not bring it back', () => {
    const [first, second, third] = [create(['a', 'b']), create(['b', 'a', 'c']), create(['c'])]
    store().removeItem(first, 'a')
    const untouched = get(third)
    store().removeSongEverywhere('song-a')
    expect([ids(first), ids(second), ids(third)]).toEqual([['b'], ['b', 'c'], ['c']])
    expect(get(third)).toBe(untouched)
    expect(store().undo(first)).toBe(false)
  })
})

describe('undo', () => {
  it('puts a removed row back without touching later notes', () => {
    const id = create(['a', 'b', 'c'])
    store().removeItem(id, 'b')
    store().updateItem(id, 'c', { note: 'nou' })
    expect(store().undo(id)).toBe(true)
    expect(items(id).map((i) => [i.id, i.note])).toEqual([['a', ''], ['b', ''], ['c', 'nou']])
    expect(store().undo(id)).toBe(false)
  })

  it('reverses a move', () => {
    const id = create(['a', 'b', 'c'])
    store().moveItem(id, 0, 2)
    expect(ids(id)).toEqual(['b', 'c', 'a'])
    store().undo(id)
    expect(ids(id)).toEqual(['a', 'b', 'c'])
  })

  it('goes back one step at a time, each program on its own', () => {
    const [first, second] = [create(['a', 'b', 'c']), create(['x', 'y'])]
    store().moveItem(first, 2, 0)
    store().removeItem(first, 'a')
    store().removeItem(second, 'x')
    store().undo(first)
    expect([ids(first), ids(second)]).toEqual([['c', 'a', 'b'], ['y']])
    store().undo(first)
    expect(ids(first)).toEqual(['a', 'b', 'c'])
  })

  it('skips a move whose row is gone and never doubles a row', () => {
    const id = create(['a', 'b'])
    store().removeItem(id, 'a')
    // The same row came back from another window
    store().addItems(id, [row('a', 'song-a')])
    expect(store().undo(id)).toBe(false)
    expect(ids(id)).toEqual(['b', 'a'])
  })

  it('does nothing for a program that is gone', () => {
    const id = create(['a', 'b'])
    store().removeItem(id, 'a')
    // Deleted in another window, so removeProgram did not run here
    useProgramStore.setState({ programs: [] })
    expect(store().undo(id)).toBe(false)
    expect(store().programs).toEqual([])
  })

  it('does not bring back a row whose song is gone, and drops that change', () => {
    const id = create(['a', 'b', 'c'])
    store().moveItem(id, 2, 0)
    store().removeItem(id, 'a')
    const { songs } = useLibraryStore.getState()
    useLibraryStore.setState({ songs: songs.filter((s) => s.id !== 'song-a') })
    expect(store().undo(id)).toBe(false)
    expect(ids(id)).toEqual(['c', 'b'])
    expect(store().undo(id)).toBe(true)
    expect(ids(id)).toEqual(['b', 'c'])
  })

  it('brings back a moment', () => {
    const id = create(['a'])
    const moment = store().addMoment(id, 'Predică', null)
    store().removeItem(id, moment)
    expect(store().undo(id)).toBe(true)
    expect(ids(id)).toEqual(['a', moment])
  })

  it('takes back one action by its id, also after others followed', () => {
    const id = create(['a', 'b', 'c', 'x'])
    const removed = store().removeItem(id, 'b')!
    const moved = store().moveItem(id, 2, 0)!
    expect(ids(id)).toEqual(['x', 'a', 'c'])
    expect(store().undo(id, removed.id)).toBe(true)
    // Next to the row it was under, not at the place with the same number
    expect(ids(id)).toEqual(['x', 'a', 'b', 'c'])
    // It is taken back once; what is left is the move
    expect(store().canUndo(id, removed.id)).toBe(false)
    expect(store().undo(id, removed.id)).toBe(false)
    expect(store().lastChange(id)).toBe(moved)
    store().undo(id)
    expect(ids(id)).toEqual(['a', 'b', 'c', 'x'])
  })

  it('no longer takes back a move of a row that was moved again or is gone', () => {
    const id = create(['a', 'b', 'c'])
    const first = store().moveItem(id, 0, 1)!
    expect(store().canUndo(id, first.id)).toBe(true)
    const second = store().moveItem(id, 1, 2)!
    expect(store().canUndo(id, first.id)).toBe(false)
    expect(store().undo(id, first.id)).toBe(false)
    expect(ids(id)).toEqual(['b', 'c', 'a'])
    store().removeItem(id, 'a')
    expect(store().canUndo(id, second.id)).toBe(false)
  })

  it('tells that a removal can no longer be taken back once its song or program is gone', () => {
    const id = create(['a', 'b'])
    const removed = store().removeItem(id, 'a')!
    expect(store().canUndo(id, removed.id)).toBe(true)
    const { songs } = useLibraryStore.getState()
    useLibraryStore.setState({ songs: songs.filter((s) => s.id !== 'song-a') })
    expect(store().canUndo(id, removed.id)).toBe(false)
    useLibraryStore.setState({ songs })
    store().removeProgram(id)
    expect(store().canUndo(id, removed.id)).toBe(false)
  })

  it('is not saved', () => {
    const id = create(['a', 'b'])
    store().removeItem(id, 'a')
    expect(Object.keys(saved().state)).toEqual(['programs'])
  })
})

describe('redo', () => {
  it('does again what was taken back, and undo still works after it', () => {
    const id = create(['a', 'b', 'c'])
    store().moveItem(id, 0, 2)
    store().removeItem(id, 'b')
    store().undo(id)
    store().updateItem(id, 'b', { note: 'nou' })
    store().undo(id)
    expect(ids(id)).toEqual(['a', 'b', 'c'])
    expect(store().redo(id)).toBe(true)
    expect(ids(id)).toEqual(['b', 'c', 'a'])
    expect(store().redo(id)).toBe(true)
    expect(ids(id)).toEqual(['c', 'a'])
    expect(store().redo(id)).toBe(false)
    store().undo(id)
    // As it was when it was removed the second time
    expect(items(id)[0]).toMatchObject({ id: 'b', note: 'nou' })
  })

  it('forgets what was taken back once something new is done', () => {
    const id = create(['a', 'b', 'c'])
    store().removeItem(id, 'a')
    store().undo(id)
    store().moveItem(id, 0, 1)
    expect(store().redo(id)).toBe(false)
    expect(ids(id)).toEqual(['b', 'a', 'c'])
  })

  it('skips a row that is gone', () => {
    const id = create(['a', 'b'])
    store().removeItem(id, 'a')
    store().undo(id)
    store().removeSongEverywhere('song-a')
    expect(store().redo(id)).toBe(false)
    expect(ids(id)).toEqual(['b'])
  })
})

describe('saving', () => {
  it('writes nothing until the saved programs have been read', async () => {
    localStorage.setItem(PROGRAMS_KEY, '{rupt')
    vi.resetModules()
    useProgramStore = (await import('./useProgramStore')).useProgramStore
    const before = snapshot()
    create(['a'])
    expect(snapshot()).toEqual(before)
  })

  it('never writes over programs that cannot be read, and says it is not saving', async () => {
    localStorage.setItem(PROGRAMS_KEY, '{rupt')
    vi.resetModules()
    useProgramStore = (await import('./useProgramStore')).useProgramStore
    const { subscribeToStorage: subscribe } = await import('@/lib/safeStorage')
    const seen: unknown[] = []
    subscribe((status, reason) => seen.push([status, reason]))
    await useProgramStore.persist.rehydrate()
    create(['a'])
    expect(localStorage.getItem(PROGRAMS_KEY)).toBe('{rupt')
    expect(seen).toEqual([['error', 'refused']])
  })
})
