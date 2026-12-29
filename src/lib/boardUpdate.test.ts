import { beforeEach, describe, expect, it, vi } from 'vitest'
import { row } from '@/domain/testData'
import type { ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import { getLayersBounds } from './boardGeometry'
import { getBoardSongs, toLayoutItem } from './boardSongs'
import { chartStamp, rebuildBoardSong, staleBoardSongs } from './boardUpdate'
import { buildStructuredSetlistLayers } from './smartChords'
import { drawing, place, rowsOf, songs, strip, text } from './testData'

const rows = rowsOf(row('r1', 's1'))
const withChart = (list: ProgramSong[], chart: string) =>
  list.map((r) => ({ ...r, song: { ...r.song, chart } }))
const changed = (list: ProgramSong[]) => withChart(list, '[Verse 1]\n[D]Pașii mei pe [Bm]mal se duc')
const texts = (layers: CanvasLayer[]) => layers.map((l) => l.content.text ?? l.content.chord)
const cards = (...list: ProgramSong[]) =>
  buildStructuredSetlistLayers({
    boardId: 'p',
    startX: 100,
    startY: 80,
    direction: 'horizontal',
    songs: list.map(toLayoutItem),
  }).layers

describe('chartStamp', () => {
  it('changes with the words and the chords, not with invisible spaces', () => {
    expect(chartStamp('[D]Ape\nLin')).toBe(chartStamp('[D]Ape  \r\nLin\n'))
    expect(new Set(['[D]Ape', '[E]Ape', '[D]Apa', ''].map(chartStamp)).size).toBe(4)
    expect(chartStamp('')).toBeTruthy()
  })
})

describe('staleBoardSongs', () => {
  it('reports a placement only after its chart changed', () => {
    const layers = place('s1', 'r1', { x: 0 })
    expect(staleBoardSongs(layers, rows, songs)).toEqual([])
    expect(staleBoardSongs(layers, changed(rows), songs)).toEqual([{ itemId: 'r1', title: 'Oceans' }])
    expect(staleBoardSongs(strip(layers), changed(rows), songs)).toEqual([])
  })

  it('does not report a change of key, a chart that was emptied, or a row that is gone', () => {
    const layers = place('s1', 'r1')
    expect(staleBoardSongs(layers, rowsOf(row('r1', 's1', { transpose: 2 })), songs)).toEqual([])
    expect(staleBoardSongs(layers, withChart(rows, ' '), songs)).toEqual([])
    expect(staleBoardSongs(layers, rowsOf(row('r2', 's2')), songs)).toEqual([])
  })

  it('reports each row of a program placed in one go', () => {
    const two = rowsOf(row('r1', 's1'), row('r2', 's1', { transpose: 2 }))
    expect(staleBoardSongs(cards(...two), changed(two), songs).map((s) => s.itemId)).toEqual(['r1', 'r2'])
  })
})

describe('rebuildBoardSong', () => {
  it('rebuilds in the same place and leaves drawings and free text alone', () => {
    const free = [text('t1', 60, 200, 'Notița mea'), drawing('d1')]
    const loose = strip(place('s1', 'r1', { x: 100, y: 80 }), { keepGroup: true })
    const { removeIds, add } = rebuildBoardSong([...loose, ...free], rows[0], songs, 'p')!
    expect(removeIds).not.toContain('t1')
    expect(removeIds).not.toContain('d1')
    expect(removeIds.sort()).toEqual(loose.map((l) => l.id).sort())
    expect(getLayersBounds(add)).toMatchObject({ x: getLayersBounds(loose)!.x, y: getLayersBounds(loose)!.y })
    expect(add.every((l) => l.programItemId === 'r1' && l.chartStamp)).toBe(true)
  })

  it('leaves a note and a drawing that the user grouped with the song', () => {
    const grouped = [text('t1', 60, 200, 'x'), drawing('d1')].map((l) => ({ ...l, groupId: 'g1' }))
    grouped[0].type = 'NOTE'
    const loose = strip(place('s1', 'r1'), { keepGroup: true })
    const { removeIds, add } = rebuildBoardSong([...loose, ...grouped], rows[0], songs, 'p')!
    expect(removeIds).toHaveLength(loose.length)
    expect(add.every((l) => l.groupId === 'g1')).toBe(true)
  })

  it('keeps the frame, the place and the group of a card, and its neighbours', () => {
    const two = rowsOf(row('r1', 's1'), row('r2', 's2'))
    const layers = cards(...two)
    const second = layers.filter((l) => l.programItemId === 'r2')
    const [, target] = withChart(two, '[F]Alt text\n[C]și încă un rând')
    const { removeIds, add } = rebuildBoardSong(layers, target, songs, 'p')!
    expect(removeIds.sort()).toEqual(second.map((l) => l.id).sort())
    expect(add[0]).toMatchObject({ x: second[0].x, y: second[0].y, width: second[0].width, groupId: second[0].groupId })
    expect(add[0].content.isSongCard).toBe(true)
    expect(texts(add)).toEqual(expect.arrayContaining(['02  Har  (F)', 'Alt text', 'și încă un rând']))
    const after = layers.filter((l) => !removeIds.includes(l.id)).concat(add)
    expect(getBoardSongs(after, songs)).toHaveLength(2)
    expect(staleBoardSongs(after, [two[0], target], songs)).toEqual([])
  })

  it('takes the drawing of the row it is asked for, and all the drawings of that row', () => {
    const two = rowsOf(row('r1', 's1'), row('r2', 's1'))
    const layers = [0, 1000, 2000].flatMap((x, i) => place('s1', i === 1 ? 'r2' : 'r1', { x }))
    const ids = (item: string) => layers.filter((l) => l.programItemId === item).map((l) => l.id)
    expect(rebuildBoardSong(layers, two[1], songs, 'p')!.removeIds).toEqual(ids('r2'))
    const first = rebuildBoardSong(layers, two[0], songs, 'p')!
    expect(first.removeIds.sort()).toEqual(ids('r1').sort())
    expect(first.add.filter((l) => l.id.endsWith('-title')).map((l) => l.x)).toEqual([0, 2000])
    expect(new Set(first.add.map((l) => l.id)).size).toBe(first.add.length)
    // Untied, as before stage 1: the second row has the second drawing
    const old = strip([...place('s1', 'r1', { x: 0 }), ...place('s1', 'r2', { x: 1000 })])
    expect(rebuildBoardSong(old, two[1], songs, 'p', two)!.add[0].x).toBe(1000)
  })

  it('leaves alone a copy the user duplicated', () => {
    const layers = place('s1', 'r1')
    const copy = strip(layers).map((l) => ({
      ...l,
      id: `1767000000000-${l.id.slice(-6)}`,
      x: l.x + 28,
      y: l.y + 28,
      placementId: undefined,
    }))
    for (const all of [[...layers, ...copy], [...copy, ...layers]]) {
      expect(rebuildBoardSong(all, rows[0], songs, 'p')!.removeIds.sort()).toEqual(layers.map((l) => l.id).sort())
    }
  })

  it('finds the pieces of a song placed when they had nothing in common but the id', () => {
    const bare = strip(place('s1', 'r1', { x: 100, y: 80 }), { keepGroup: true }).map((l) => ({ ...l, groupId: undefined }))
    const free = text('t1', 120, 200, 'Scris de mine')
    const { removeIds, add } = rebuildBoardSong([...bare, free], rows[0], songs, 'p')!
    expect(removeIds.sort()).toEqual(bare.map((l) => l.id).sort())
    expect(add[0]).toMatchObject({ x: 100, y: 80 })
  })

  it('removes only the title of a song written by hand, and covers nothing of it', () => {
    const byHand = [text('h1', 100, 80, 'Oceans'), text('h2', 100, 130, 'Versul meu')]
    byHand[0].content.fontSize = 24
    const { removeIds, add } = rebuildBoardSong(byHand, rows[0], songs, 'p')!
    expect(removeIds).toEqual(['h1'])
    expect(getLayersBounds(add)!.x).toBeGreaterThan(getLayersBounds([byHand[1]])!.x + getLayersBounds([byHand[1]])!.width)
  })

  it('refuses when there is nothing to place or nothing to replace', () => {
    const layers = place('s1', 'r1')
    expect(rebuildBoardSong(layers, withChart(rows, '')[0], songs, 'p')).toBeNull()
    expect(rebuildBoardSong(layers, rowsOf(row('r2', 's2'))[0], songs, 'p')).toBeNull()
  })
})

describe('replaceLayers', () => {
  beforeEach(() => vi.resetModules())

  it('is one step of Undo, keeps the order of the layers, and drops the selection of what is gone', async () => {
    const { useCanvasStore } = await import('@/store/useCanvasStore')
    const store = () => useCanvasStore.getState()
    const other = { ...text('o1', 0, 0, 'altă tablă'), song_id: 'q' }
    const old = place('s1', 'r1')
    const layers = [other, text('t0', 0, 0, 'sub'), ...old, drawing('d1')]
    useCanvasStore.setState({ layers, history: {}, selectedLayerIds: [old[0].id, 'd1'] })
    const { removeIds, add } = rebuildBoardSong(layers, changed(rows)[0], songs, 'p')!
    store().replaceLayers(removeIds, add)
    expect(store().layers.map((l) => l.id)).toEqual(['o1', 't0', ...add.map((l) => l.id), 'd1'])
    expect(store().selectedLayerIds).toEqual(['d1'])
    expect(store().history.p.past).toHaveLength(1)
    expect(store().history.q).toBeUndefined()
    store().undo('p')
    expect(store().layers).toEqual(layers)
  })

  it('gives a copy neither the row nor the stamp, so it never asks for an update', async () => {
    const { useCanvasStore } = await import('@/store/useCanvasStore')
    const layers = place('s1', 'r1')
    useCanvasStore.setState({ layers, history: {} })
    useCanvasStore.getState().duplicateLayers(layers.map((l) => l.id))
    const copies = useCanvasStore.getState().layers.slice(layers.length)
    expect(copies.some((l) => l.programItemId || l.chartStamp)).toBe(false)
    expect(staleBoardSongs(copies, changed(rows), songs)).toEqual([])
  })
})
