import { describe, expect, it } from 'vitest'
import { program, row, song } from '@/domain/testData'
import { songsForProgram } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import { buildLiveProgram, getBoardSongs, toLayoutItem } from './boardSongs'

/** A title and one chord, the way the board places a song */
const drawn = (key: string, title: string, x: number, over: Partial<CanvasLayer> = {}): CanvasLayer[] => {
  const layer = (id: string, type: CanvasLayer['type'], content: CanvasLayer['content'], y: number) => ({
    id: `${key}-${id}`,
    song_id: 'p',
    type,
    content,
    x,
    y,
    rotation: 0,
    z_index: 1,
    is_locked: false,
    placementId: key,
    ...over,
  })
  return [layer('title', 'TEXT', { text: `01  ${title}`, fontSize: 24 }, 0), layer('ch', 'CHORD', { chord: 'D' }, 40)]
}

const oceans = song('s1', { title: 'Oceans', original_key: 'D', tempo: 66 })
const har = song('s2', { title: 'Har', original_key: 'F' })
const mare = song('s3', { title: 'Cât de Mare Ești', original_key: 'A', chart: '' })
const songs = [oceans, har, mare]
const rowsOf = (...items: ReturnType<typeof row>[]) => songsForProgram(program('p', { items }), songs)

describe('getBoardSongs', () => {
  it('gives an untagged drawing to the first song with its title, not to a later arrangement', () => {
    const later = song('s9', { title: 'OCEANS ', arrangement: 'Varianta din Repetiție' })
    expect(getBoardSongs(drawn('p1', 'Oceans', 0), [oceans, later])[0].songId).toBe('s1')
  })

  it('knows the row a drawing is tied to', () => {
    const [placed] = getBoardSongs(drawn('p1', 'Oceans', 0, { programItemId: 'r7' }), songs)
    expect(placed.programItemId).toBe('r7')
  })
})

describe('buildLiveProgram', () => {
  it('returns every song in row order, also the one that was never drawn', () => {
    const layers = [...drawn('p1', 'Oceans', 0, { songRef: 's1' }), ...drawn('p2', 'Har', 900, { songRef: 's2' })]
    const live = buildLiveProgram('p', layers, rowsOf(row('r1', 's3'), row('r2', 's2'), row('r3', 's1')), songs)
    expect(live.songs.map((s) => [s.itemId, s.title, s.songId])).toEqual([
      ['r1', 'Cât de Mare Ești', 's3'],
      ['r2', 'Har', 's2'],
      ['r3', 'Oceans', 's1'],
    ])
    expect(live.songs.slice(1).map((s) => s.key)).toEqual(['p2', 'p1'])
    // The missing song gets a sheet of its own, clear of what is already there
    expect(live.layers.slice(0, layers.length)).toEqual(layers)
    expect(live.layers.length).toBeGreaterThan(layers.length)
    expect(live.songs[0].bounds.x).toBeGreaterThan(900)
  })

  it('says so when the missing song has no chart', () => {
    const live = buildLiveProgram('p', [], rowsOf(row('r1', 's3')), songs)
    expect(live.layers.map((l) => l.content.text)).toContain('(Piesa nu are încă versuri sau acorduri)')
  })

  it('gives a row that became its own arrangement the drawing it always had', () => {
    const arrangement = song('n1', { title: 'Oceans', original_key: 'G' })
    const all = [...songs, arrangement]
    const layers = [
      ...drawn('p1', 'Oceans', 0, { songRef: 's1', programItemId: 'r2' }),
      ...drawn('p2', 'Oceans', 900, { songRef: 's1', programItemId: 'r1' }),
    ]
    const rows = songsForProgram(program('p', { items: [row('r1', 's1'), row('r2', 'n1')] }), all)
    const live = buildLiveProgram('p', layers, rows, all)
    expect(live.songs.map((s) => [s.itemId, s.key, s.songKey])).toEqual([
      ['r1', 'p2', 'D'],
      ['r2', 'p1', 'G'],
    ])
    expect(live.layers).toEqual(layers)
  })

  it('takes tempo from the row, and puts drawings without a row last, in reading order', () => {
    const layers = [
      ...drawn('p3', 'Doar pe tablă', 2000),
      ...drawn('p2', 'Har', 900, { songRef: 's2' }),
      ...drawn('p1', 'Oceans', 0, { songRef: 's1' }),
    ]
    const live = buildLiveProgram('p', layers, rowsOf(row('r1', 's2', { bpm: 81 })), songs)
    expect(live.songs.map((s) => [s.title, s.bpm, s.itemId])).toEqual([
      ['Har', 81, 'r1'],
      ['Oceans', 66, undefined],
      ['Doar pe tablă', undefined, undefined],
    ])
  })
})

describe('toLayoutItem', () => {
  it('places the chart and the original key of the song, with the tempo of the row', () => {
    const [first] = rowsOf(row('r1', 's1', { bpm: 70, transpose: 2 }))
    expect(toLayoutItem(first)).toMatchObject({
      itemId: 'r1',
      librarySongId: 's1',
      title: 'Oceans',
      chordChart: '[G]Vers',
      songKey: 'D',
      bpm: 70,
      meter: '4/4',
    })
  })
})
