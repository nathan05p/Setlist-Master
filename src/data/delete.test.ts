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
  type: 'NOTE',
  content: { text: id },
  x: 0,
  y: 0,
  rotation: 0,
  z_index: 1,
  is_locked: false,
  ...over,
})

async function open() {
  const [boot, programs, library, widget, canvas, workspace, removal, songRemoval] = await Promise.all([
    import('./boot'),
    import('./useProgramStore'),
    import('@/store/useLibraryStore'),
    import('@/store/useBoardSetlistStore'),
    import('@/store/useCanvasStore'),
    import('@/store/useWorkspaceStore'),
    import('./deleteProgram'),
    import('./deleteSong'),
  ])
  expect(boot.bootData()).toEqual({ status: 'ready' })
  const page = {
    programs: programs.useProgramStore,
    library: library.useLibraryStore,
    widget: widget.useBoardSetlistStore,
    canvas: canvas.useCanvasStore,
    workspace: workspace.useWorkspaceStore,
    deleteProgram: removal.deleteProgram,
    deleteSong: songRemoval.deleteSong,
  }
  page.library.setState({ songs: [song('s1'), song('s2')] })
  const create = page.programs.getState().createProgram
  const first = create({ title: 'Unu', items: [row('r1', 's1'), row('r2', 's2')] })
  const second = create({ title: 'Doi', items: [row('r3', 's1')] })
  page.canvas.getState().addLayers([layer('a', first, { songRef: 's1' }), layer('b', second), layer('c', 's1')])
  page.widget.getState().setActiveItem(first, 'r1')
  return { ...page, first, second }
}

it('deletes a program with its drawings, history and list, and nothing else', async () => {
  const { programs, library, widget, canvas, workspace, deleteProgram, first, second } = await open()
  workspace.getState().setCurrentProgramId(first)
  expect(canvas.getState().history).toHaveProperty([first])
  deleteProgram(first)
  expect(programs.getState().programs.map((p) => p.id)).toEqual([second])
  expect(canvas.getState().layers.map((l) => l.id)).toEqual(['b', 'c'])
  expect(canvas.getState().history).not.toHaveProperty([first])
  expect(canvas.getState().history).toHaveProperty([second])
  expect(widget.getState().byBoard).toEqual({})
  expect(library.getState().songs).toHaveLength(2)
  expect(workspace.getState().currentProgramId).toBeNull()
})

it('leaves the open program open when another one is deleted', async () => {
  const { workspace, deleteProgram, first, second } = await open()
  workspace.getState().setCurrentProgramId(second)
  deleteProgram(first)
  expect(workspace.getState().currentProgramId).toBe(second)
})

it('deletes a song with its rows and its own board, not what programs have drawn', async () => {
  const { programs, library, canvas, workspace, deleteSong } = await open()
  workspace.getState().setCurrentSongId('s1')
  deleteSong('s1')
  expect(library.getState().songs.map((s) => s.id)).toEqual(['s2'])
  expect(programs.getState().programs.map((p) => p.items.map((i) => i.id))).toEqual([['r2'], []])
  expect(canvas.getState().layers.map((l) => l.id)).toEqual(['a', 'b'])
  expect(canvas.getState().history).not.toHaveProperty(['s1'])
  expect(workspace.getState().currentSongId).toBeNull()
})

it('unties copies from the row of the drawing they come from', async () => {
  const { canvas, first } = await open()
  canvas.getState().addLayer(layer('d', first, { placementId: 'p', programItemId: 'r1' }))
  canvas.getState().duplicateLayers(['d'])
  const copy = canvas.getState().layers.at(-1)!
  expect(copy.id).not.toBe('d')
  expect(copy.programItemId).toBeUndefined()
})
