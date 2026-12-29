import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { row, song } from '@/domain/testData'
import type { CanvasLayer } from '@/types/canvas'
import { installMemoryStorage } from './memoryStorage'

beforeEach(() => {
  installMemoryStorage()
  vi.resetModules()
})
afterEach(() => vi.unstubAllGlobals())

const layer = (id: string, board: string, over: Partial<CanvasLayer> = {}): CanvasLayer => ({
  id,
  song_id: board,
  type: 'TEXT',
  content: { text: id },
  x: 5,
  y: 6,
  rotation: 0,
  z_index: 1,
  is_locked: false,
  ...over,
})

it('copies the rows and the board, without the day and what was only for it', async () => {
  const [{ bootData }, { useProgramStore }, { useLibraryStore }, { useCanvasStore }, { duplicateProgram }] =
    await Promise.all([
      import('./boot'),
      import('./useProgramStore'),
      import('@/store/useLibraryStore'),
      import('@/store/useCanvasStore'),
      import('./duplicateProgram'),
    ])
  bootData()
  useLibraryStore.setState({ songs: [song('s1')] })
  const id = useProgramStore.getState().createProgram({
    title: 'Unu',
    date: '2027-01-03',
    details: 'Ora 10',
    source: { kind: 'planning-center', serviceTypeId: 'a', planId: 'b', lastPulledAt: '' },
    items: [
      row('r1', 's1', { transpose: 2, bpm: 80, note: 'Fără tobe', transitionAfter: 'Țin D', pcoItemId: 'i1' }),
      { id: 'm1', kind: 'moment', title: 'Predică', durationSec: 60, note: 'Ecran', transitionAfter: '' },
    ],
  })
  useCanvasStore.getState().addLayers([
    layer('x-title', id, { programItemId: 'r1', placementId: 'p' }),
    layer('x-chord', id, { parent_layer_id: 'x-title' }),
    layer('other', 's1'),
  ])
  const before = structuredClone(useProgramStore.getState().programs[0])

  const copyId = duplicateProgram(id, 'Unu (copie)')!
  const [original, copy] = useProgramStore.getState().programs
  expect(original).toEqual(before)
  expect(copy).toMatchObject({ id: copyId, title: 'Unu (copie)', date: null, details: 'Ora 10', source: null })
  const [first, second] = copy.items
  expect(first).toEqual({ ...row(first.id, 's1'), transpose: 2, bpm: 80, transitionAfter: 'Țin D' })
  expect(second).toMatchObject({ kind: 'moment', title: 'Predică', durationSec: 60, note: 'Ecran' })
  expect(new Set(['r1', 'm1', first.id, second.id]).size).toBe(4)

  const { layers } = useCanvasStore.getState()
  expect(layers).toHaveLength(5)
  const [title, chord] = layers.filter((l) => l.song_id === copyId)
  expect(title).toMatchObject({ programItemId: first.id, placementId: 'p', x: 5, y: 6 })
  // The board knows a title by how its id ends
  expect(title.id).toMatch(/.-title$/)
  expect(chord.parent_layer_id).toBe(title.id)
  // Loads the stores, which takes long on a busy computer
}, 20_000)

it('remembers that a key was in the plan', async () => {
  const [{ useProgramStore }, { duplicateProgram }] = await Promise.all([
    import('./useProgramStore'),
    import('./duplicateProgram'),
  ])
  const items = [row('r1', 's1', { keyHint: 'E' }), row('r2', 's1')]
  const source = { kind: 'planning-center' as const, serviceTypeId: 'a', planId: 'b', lastPulledAt: '' }
  const { createProgram } = useProgramStore.getState()
  const copyOf = (id: string) => {
    const copyId = duplicateProgram(id, 'x')
    return useProgramStore.getState().programs.find((p) => p.id === copyId)!
  }
  const copy = copyOf(createProgram({ title: 'Plan', source, items }))
  expect(copy.items[0]).toMatchObject({ keyHint: 'E', keyHintFrom: 'plan' })
  expect(copy.items[1]).not.toHaveProperty('keyHintFrom')
  expect(copyOf(copy.id).items[0]).toMatchObject({ keyHintFrom: 'plan' })
  expect(copyOf(createProgram({ title: 'Lista veche', items })).items[0]).not.toHaveProperty('keyHintFrom')
}, 20_000)

it('does nothing for a program that is gone', async () => {
  const { duplicateProgram } = await import('./duplicateProgram')
  expect(duplicateProgram('nu-exista', 'x')).toBeNull()
})
