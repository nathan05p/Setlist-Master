import { describe, expect, it } from 'vitest'
import { row } from '@/domain/testData'
import type { CanvasLayer } from '@/types/canvas'
import { arrangeProgram, boardStateOf, placeMissing, type Arrangement, type Direction } from './boardArrange'
import { getBoardSongs } from './boardSongs'
import { drawing, place, rowsOf, songs, text } from './testData'

const both = rowsOf(row('r1', 's1'), row('r2', 's2'))
const swapped = rowsOf(row('r2', 's2'), row('r1', 's1'))
const options = (layers: CanvasLayer[], rows = both, direction: Direction = 'vertical') => ({
  boardId: 'p',
  layers,
  rows,
  songs,
  direction,
  title: 'Duminică',
})
const after = (layers: CanvasLayer[], { removeIds, add }: Arrangement) => [
  ...layers.filter((l) => !removeIds.includes(l.id)),
  ...add,
]
const placed = (direction: Direction, rows = both) => arrangeProgram(options([], rows, direction)).add
const boxOf = (layers: CanvasLayer[], itemId: string) =>
  getBoardSongs(layers, songs).find((s) => s.programItemId === itemId)!.bounds
const headings = (layers: CanvasLayer[]) =>
  layers.filter((l) => /-title$/.test(l.id)).map((l) => l.content.text.slice(0, 2))
const unique = (layers: CanvasLayer[]) => new Set(layers.map((l) => l.id)).size === layers.length

describe('arrangeProgram', () => {
  it('lays an empty board in order, down or across', () => {
    const down = placed('vertical')
    expect(boxOf(down, 'r1').x).toBe(boxOf(down, 'r2').x)
    expect(boxOf(down, 'r2').y).toBeGreaterThan(boxOf(down, 'r1').y + boxOf(down, 'r1').height)
    const across = placed('horizontal')
    expect(boxOf(across, 'r1').y).toBe(boxOf(across, 'r2').y)
    expect(boxOf(across, 'r2').x).toBeGreaterThan(boxOf(across, 'r1').x + boxOf(across, 'r1').width)
    for (const [layers, direction] of [[down, 'vertical'], [across, 'horizontal']] as const) {
      expect(unique(layers)).toBe(true)
      expect(boardStateOf(layers, both, songs)).toMatchObject({ missing: [], direction, isReordered: false, isNeat: true })
    }
  })

  it('turns the line around, and takes along what was written on a song', () => {
    const note = text('mine', 40, 90, 'Intru încet')
    const far = drawing('far')
    const layers = [...placed('horizontal'), note, { ...far, x: 4000, y: 4000 }]
    const box = boxOf(layers, 'r2')
    note.x = box.x + 60
    note.y = box.y + 60
    const turned = after(layers, arrangeProgram(options(layers)))
    expect(boardStateOf(turned, both, songs)).toMatchObject({ direction: 'vertical', isNeat: true })
    const moved = boxOf(turned, 'r2')
    expect(turned.find((l) => l.id === 'mine')).toMatchObject({ x: moved.x + 60, y: moved.y + 60 })
    expect(turned.find((l) => l.id === 'far')).toMatchObject({ x: 4000, y: 4000 })
    expect(turned).toHaveLength(layers.length)
    expect(unique(turned)).toBe(true)
  })

  it('follows a new order, in the numbers too', () => {
    const layers = placed('vertical')
    expect(boardStateOf(layers, swapped, songs).isReordered).toBe(true)
    const again = after(layers, arrangeProgram(options(layers, swapped)))
    expect(boardStateOf(again, swapped, songs)).toMatchObject({ isReordered: false, isNeat: true })
    expect(headings(again)).toEqual(['01', '02'])
  })

  it('is not laid over what is already on the board', () => {
    const mine = [text('a', 0, 0, 'Idei'), text('b', 100, 300, 'Final')]
    const layers = after(mine, arrangeProgram(options(mine)))
    expect(boxOf(layers, 'r1').y).toBeGreaterThan(300)
    expect(layers.slice(0, 2)).toEqual(mine)
  })
})

describe('placeMissing', () => {
  it('puts a new song at its place while the songs stand in line', () => {
    const layers = placed('horizontal', rowsOf(row('r1', 's1')))
    const rows = rowsOf(row('r2', 's2'), row('r1', 's1'))
    const all = after(layers, placeMissing(options(layers, rows, 'horizontal')))
    expect(boardStateOf(all, rows, songs)).toMatchObject({ missing: [], isReordered: false, direction: 'horizontal' })
    expect(headings(all)).toEqual(['01', '02'])
  })

  it('does not move songs laid by hand', () => {
    const three = rowsOf(row('r1', 's1'), row('r2', 's2'), row('r3', 's1'))
    const layers = [...place('s1', 'r1', { x: 0, y: 0 }), ...place('s2', 'r2', { x: 700, y: 500 })]
    const { removeIds, add } = placeMissing(options(layers, three))
    expect(removeIds).toEqual([])
    expect(boardStateOf([...layers, ...add], three, songs).missing).toEqual([])
  })
})
