import { describe, expect, it } from 'vitest'
import { row } from '@/domain/testData'
import type { CanvasLayer } from '@/types/canvas'
import { arrangeProgram } from './boardArrange'
import { getLayerBounds } from './boardGeometry'
import { isHiddenOnPages, isOnPages, layFree, layOnPages, pageContent, pageOf, pagesOf } from './boardPages'
import { getBoardSongs } from './boardSongs'
import { rowsOf, songs } from './testData'

const both = rowsOf(row('r1', 's1'), row('r2', 's2'))
const LONG = Array.from({ length: 9 }, (_, i) => `[Strofa ${i + 1}]\n[C]Un vers cu [G]acorduri\nAl doilea\nAl treilea`).join('\n')
const long = both.map((r) => ({ ...r, song: { ...r.song, chart: LONG } }))
const board = (rows = both, direction: 'vertical' | 'horizontal' = 'vertical') =>
  arrangeProgram({ boardId: 'p', layers: [], rows, songs, direction, title: 'Duminică' }).add
const note = (id: string, x: number, y: number): CanvasLayer => ({
  id, song_id: 'p', type: 'NOTE', content: { text: 'atenție' }, x, y, width: 120, height: 60, rotation: 0, z_index: 99, is_locked: false,
})
const seen = (layers: CanvasLayer[]) => layers.filter((l) => !isHiddenOnPages(l))
const songOn = (layers: CanvasLayer[], itemId: string) => getBoardSongs(layers, songs).find((s) => s.programItemId === itemId)!
const titleOf = (layers: CanvasLayer[], itemId: string) => layers.find((l) => l.id === songOn(layers, itemId).headingId)!

describe('layOnPages', () => {
  it('starts each song on its own page, in the order of the program', () => {
    const swapped = [both[1], both[0]]
    const laid = layOnPages(board(both, 'horizontal'), swapped, songs)
    const pages = pagesOf(laid)
    expect(pages).toHaveLength(2)
    expect(pages[0].height / pages[0].width).toBeCloseTo(297 / 210, 2)
    expect(pageOf(pages, titleOf(laid, 'r2') as never)).toBe(pages[0])
    expect(pageOf(pages, titleOf(laid, 'r1') as never)).toBe(pages[1])
  })

  it('cuts no line at the edge of a page and keeps a part together', () => {
    const laid = layOnPages(board(long), long, songs)
    const pages = pagesOf(laid)
    expect(pages.length).toBeGreaterThan(2)
    for (const l of seen(laid)) {
      const box = getLayerBounds(l)
      const page = pageOf(pages, box)
      expect(box.y + box.height).toBeLessThanOrEqual(page.y + page.height)
      expect(box.x + box.width).toBeLessThanOrEqual(page.width)
    }
    const headings = laid.filter((l) => l.type === 'TEXT' && /^\[/.test(l.content.text)).map((l) => l.y)
    const lines = laid.filter((l) => l.type === 'TEXT' && l.content.text === 'Al treilea').map((l) => l.y)
    headings.forEach((y, i) => expect(pageOf(pages, { y: lines[i] } as never)).toBe(pageOf(pages, { y } as never)))
  })

  it('takes a note along with its song and puts the rest beside the pages', () => {
    const free = board()
    const { bounds } = songOn(free, 'r2')
    const laid = layOnPages([...free, note('n1', bounds.x + 30, bounds.y + 60), note('n2', 5000, 5000)], both, songs)
    const pages = pagesOf(laid)
    expect(pageOf(pages, laid.find((l) => l.id === 'n1') as never)).toBe(pages[1])
    expect(laid.find((l) => l.id === 'n2')!.x).toBeGreaterThan(pages[0].width)
    expect(pages).toHaveLength(2)
  })

  it('changes nothing when it is done again', () => {
    const laid = layOnPages(board(long), long, songs)
    expect(layOnPages(laid, long, songs)).toEqual(laid)
  })

  it('holds on an empty board and on one with only notes', () => {
    expect(layOnPages([], both, songs)).toEqual([])
    const laid = layOnPages([note('n1', -900, 40)], [], songs)
    expect(pagesOf(laid)).toHaveLength(1)
    expect(laid[0].x).toBeGreaterThan(0)
  })
})

describe('layFree', () => {
  it('finds the free board exactly as it was', () => {
    const free = [...board(long, 'horizontal'), note('n1', 60, 300), note('n2', 5000, 5000)]
    const back = layFree(layOnPages(free, long, songs), songs)
    expect(back).toEqual(free)
    expect(isOnPages(back)).toBe(false)
  })

  it('keeps what was changed on the pages, but not a whole song moved to another place', () => {
    const free = board()
    const laid = layOnPages(free, both, songs)
    const own = songOn(laid, 'r1').layerIds
    const line = [...laid].reverse().find((l) => own.has(l.id) && l.type === 'TEXT')!
    const edited = laid.map((l) =>
      own.has(l.id) ? { ...l, x: l.x + 200 + (l === line ? 15 : 0), y: l.y + 500 } : l
    )
    const back = layFree(edited, songs)
    for (const before of free) {
      const now = back.find((l) => l.id === before.id)!
      expect([now.x, now.y]).toEqual([before.x + (before.id === line.id ? 15 : 0), before.y])
    }
  })

  it('keeps a note added on a page next to the same line', () => {
    const free = board()
    const laid = layOnPages(free, both, songs)
    const title = titleOf(laid, 'r2')
    const back = layFree([...laid, note('n1', title.x + 10, title.y + 5)], songs)
    const before = titleOf(free, 'r2')
    expect(back.find((l) => l.id === 'n1')).toMatchObject({ x: before.x + 10, y: before.y + 5 })
  })

  it('keeps what was written in the empty part of a page on that page', () => {
    const laid = layOnPages(board(), both, songs)
    const [first] = pagesOf(laid)
    const written = [...laid, note('n1', 400, first.height - 120)]
    const again = layOnPages(layFree(written, songs), both, songs)
    expect(again.find((l) => l.id === 'n1')).toMatchObject({ x: 400, y: first.height - 120 })
    expect(pagesOf(again)).toHaveLength(2)
  })

  it('puts a song placed on the pages under the others', () => {
    const first = [both[0]]
    const laid = layOnPages(board(first), first, songs)
    const added = arrangeProgram({ boardId: 'p', layers: [], rows: [both[1]], songs, direction: 'vertical', title: 'x' }).add
    const all = [...laid, ...added.filter((l) => l.programItemId === 'r2')]
    expect(pageContent(all, songs)).not.toBe(pageContent(laid, songs))
    const back = layFree(all, songs)
    const [a, b] = ['r1', 'r2'].map((id) => songOn(back, id).bounds)
    expect(b.y).toBeGreaterThan(a.y + a.height)
    expect(pagesOf(layOnPages(all, both, songs))).toHaveLength(2)
  })
})
