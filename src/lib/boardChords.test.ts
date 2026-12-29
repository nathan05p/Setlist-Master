import { describe, expect, it } from 'vitest'
import type { CanvasLayer } from '@/types/canvas'
import { useCanvasStore } from '@/store/useCanvasStore'
import { chordAs, editChord, writeHeardChords } from './boardChords'
import { createChordLabeler, type LabelContext } from './boardSongs'
import { board, chord, key, place, songs, strip } from './testData'

const rows = [key('r1', 's1', 0), key('r2', 's1', 7 - 12), key('r3', 's2', 0)]
const context = (activeSongId: string | null, activeItemId: string | null, over: Partial<LabelContext> = {}) => ({
  songs, rows, activeSongId, activeItemId, board, ...over,
})
const press = (names: string[], onBoard: CanvasLayer[], ctx: LabelContext) =>
  writeHeardChords(names.map((name, i) => chord(`new-${i}`, name, 5000 + i * 90)), onBoard, ctx)

describe('a chord added to the board', () => {
  const pressed = ['A', 'Bm', 'E/G#', 'Dmaj7', 'Db', 'C#', 'Bb', '1', 'b3', 'dim', 'm7', 'N.C.', 'Coda']

  it.each<[string, LabelContext]>([
    ['a moved row', context('s1', 'r2')],
    ['a row in the original key', context('s1', 'r1')],
    ['a flat key', context('s2', 'r3')],
    ['a moved song without a row', context('s1', null, { rows: [], songs: [{ ...songs[0], transpose_steps: 3 }] })],
    ['a song without a key', context('s1', 'r2', { songs: [{ ...songs[0], original_key: '' }] })],
    ['no song, on a moved board', context(null, null, { board: { ...board, boardTranspose: 3 } })],
  ])('reads exactly as it was pressed, for %s', (_, ctx) => {
    const added = press(pressed, [], ctx)
    expect(added.map(createChordLabeler(added, ctx))).toEqual(pressed)
  })

  it.each([0, 2, -5])('keeps its spelling in a song without a key moved by %i, whatever key the board had', (steps) => {
    const keyless = [{ ...songs[0], original_key: '' }, songs[1]]
    const names = ['Bb', 'A#', 'Db', 'C#', 'Gb/Bb', 'F#/A#', 'Emi7', 'Eb/F#']
    const ctx = (boardKey: string, over: Partial<LabelContext> = {}) =>
      context('s1', 'r1', { songs: keyless, rows: [key('r1', 's1', steps), rows[2]], board: { ...board, boardKey }, ...over })
    const added = press(names, [], ctx('G'))
    for (const boardKey of ['G', 'F', 'E'])
      expect(added.map(createChordLabeler(added, ctx(boardKey)))).toEqual(names)
    const inSolfege = { board: { ...board, boardDisplayFormat: 'solfege' as const } }
    expect(added.slice(0, 4).map(createChordLabeler(added, ctx('G', inSolfege)))).toEqual(['Sib', 'La#', 'Reb', 'Do#'])
    // Moved further, each still follows its own spelling and not the text that was pressed
    const further = { rows: [key('r1', 's1', steps + 5)] }
    expect(added.slice(0, 2).map(createChordLabeler(added, ctx('G', further))).map((c) => c[0])).toEqual(['E', 'D'])
  })

  it('stays with its row when another song is chosen, and moves with the key of its row', () => {
    const onBoard = [...place('s1', 'r1'), ...place('s2', 'r3', { x: 1500 })]
    const added = press(['A', 'E'], onBoard, context('s1', 'r2'))
    expect(added[0]).toMatchObject({ songRef: 's1', programItemId: 'r2', content: { chord: 'D' } })
    const read = (ctx: LabelContext) => added.map(createChordLabeler([...onBoard, ...added], ctx))
    expect(read(context('s2', 'r3'))).toEqual(['A', 'E'])
    expect(read(context(null, null))).toEqual(['A', 'E'])
    expect(read(context('s2', 'r3', { rows: [rows[0], { ...rows[1], steps: 0 }, rows[2]] }))).toEqual(['D', 'A'])
  })

  it('beside an old drawing of another row changes neither', () => {
    const old = strip(place('s1', 'r1')).map((l) => ({ ...l, placementId: undefined, songRef: undefined }))
    const ctx = context('s1', 'r2')
    const [added] = writeHeardChords([{ ...chord('new', 'A'), x: 200, y: 200 }], old, ctx)
    const label = createChordLabeler([...old, added], ctx)
    expect(label(added)).toBe('A')
    expect(old.filter((l) => l.type === 'CHORD').map(label)).toEqual(['D', 'A'])
  })

  it('keeps the spelling that was pressed only while the key is the same', () => {
    const [added] = press(['Db'], [], context('s1', 'r1'))
    const read = (steps: number) =>
      createChordLabeler([added], context('s1', 'r1', { rows: [key('r1', 's1', steps)] }))(added)
    expect([read(0), read(2), read(0)]).toEqual(['Db', 'D#', 'Db'])
  })
})

describe('a chord edited on the board', () => {
  it('is saved in the key it is written in', () => {
    const layers = place('s1', 'r2')
    const first = layers.find((l) => l.type === 'CHORD')!
    const ctx = context('s2', 'r3')
    const edited = { ...first, ...editChord(first, 'F#m7', layers, ctx) }
    expect(edited.content).toMatchObject({ chord: 'Bm7', fontSize: 16 })
    expect(edited.programItemId).toBe('r2')
    expect(createChordLabeler([edited], ctx)(edited)).toBe('F#m7')
  })

  it('ties a loose chord to the chosen row, and leaves a tied one with its own', () => {
    const loose = chord('c', 'G')
    const edited = { ...loose, ...editChord(loose, 'A', [loose], context('s1', 'r2')) }
    expect(edited).toMatchObject({ programItemId: 'r2', songRef: 's1' })
    expect(createChordLabeler([edited], context('s2', 'r3'))(edited)).toBe('A')
    expect(editChord(edited, 'E', [edited], context('s2', 'r3'))).not.toHaveProperty('programItemId')
  })

  it('forgets the spelling of the chord it replaces', () => {
    const [added] = press(['b3'], [], context('s1', 'r1'))
    const edited = { ...added, ...editChord(added, 'E', [added], context('s1', 'r1')) }
    expect(createChordLabeler([edited], context('s1', 'r1'))(edited)).toBe('E')
  })
})

describe('chordAs', () => {
  it('writes a chord back in the original key', () => {
    expect(chordAs('A/C#', { key: 'D', steps: 7 }).chord).toBe('D/F#')
    expect(chordAs('Bb', { key: 'G', steps: 3 }).chord).toBe('G')
  })
})

describe('duplicating', () => {
  it('leaves a chord in the key it reads in, and unties a whole copied song', () => {
    const layers = place('s1', 'r2')
    const added = press(['A'], layers, context('s1', 'r2'))
    const copyOf = (ids: string[]) => {
      useCanvasStore.setState({ layers: [...layers, ...added], history: {}, recentlyAddedIds: [] })
      useCanvasStore.getState().duplicateLayers(ids)
      return useCanvasStore.getState().layers.slice(layers.length + added.length)
    }
    const one = layers.find((l) => l.type === 'CHORD')!
    const copies = copyOf([one.id, added[0].id])
    expect(copies.map(createChordLabeler([...layers, ...added, ...copies], context('s2', 'r3')))).toEqual(['A', 'A'])
    expect(copyOf(layers.map((l) => l.id)).every((l) => !l.programItemId)).toBe(true)
  })
})
