import { describe, expect, it } from 'vitest'
import { program, row, song } from '@/domain/testData'
import { songsForProgram } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import { buildLiveProgram, createChordLabeler, getBoardSongs, toLayoutItem } from './boardSongs'
import { board, chord, key, place, songs as placedSongs, strip } from './testData'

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

describe('createChordLabeler', () => {
  type Context = Parameters<typeof createChordLabeler>[1]
  const labeler = (layers: CanvasLayer[], over: Partial<Context> = {}) =>
    createChordLabeler(layers, { songs: placedSongs, rows: [], activeSongId: null, board, ...over })
  const firstChord = (layers: CanvasLayer[], itemId: string | null, label: (l: CanvasLayer) => string) =>
    label(layers.find((l) => l.type === 'CHORD' && (!itemId || l.programItemId === itemId))!)
  const titleOf = (layers: CanvasLayer[], label: (l: CanvasLayer) => string) =>
    label(layers.find((l) => l.id.endsWith('-title'))!)

  it('gives each placement of the same song the key of its own row', () => {
    const layers = [...place('s1', 'r1', { x: 0 }), ...place('s1', 'r2', { x: 2000 })]
    const label = labeler(layers, { rows: [key('r1', 's1', 0), key('r2', 's1', 2)] })
    expect(firstChord(layers, 'r1', label)).toBe('D')
    expect(firstChord(layers, 'r2', label)).toBe('E')
  })

  it('finds the row of layers placed before stage 1', () => {
    const old = strip(place('s1', 'r1', { x: 0 }))
    expect(firstChord(old, null, labeler(old, { rows: [key('r1', 's1', 2)] }))).toBe('E')
  })

  it('pairs untied placements with the rows one to one, then takes the first row of the song', () => {
    const layers = [0, 2000, 4000].flatMap((x) => strip(place('s1', 'r', { x })))
    const label = labeler(layers, { rows: [key('r1', 's1', 0), key('r2', 's1', 2)] })
    const chords = layers.filter((l) => l.type === 'CHORD' && l.content.chord === 'D')
    expect(chords.map(label)).toEqual(['D', 'E', 'D'])
  })

  it('moves the old drawing of a row that has a separate arrangement', () => {
    const layers = strip(place('s1', 'r1')).map((l) => ({ ...l, programItemId: 'r1' }))
    const songs = [...placedSongs, { ...placedSongs[0], id: 'n1', original_key: 'G' }]
    const rows = [{ ...key('r1', 's1', 2), songId: 'n1' }]
    expect(firstChord(layers, 'r1', labeler(layers, { songs, rows }))).toBe('E')
  })

  it('follows the song itself where there is no program or no row', () => {
    const layers = place('s1', 'r1')
    const songs = [{ ...placedSongs[0], transpose_steps: 3 }, placedSongs[1]]
    expect(firstChord(layers, null, labeler(layers, { songs }))).toBe('F')
    expect(firstChord(layers, null, labeler(layers, { songs, rows: [key('r9', 's2', 1)] }))).toBe('F')
  })

  it('reads a loose chord with the chosen row, then the current song, then the board', () => {
    const layers = [chord('c1', 'C')]
    const rows = [key('r1', 's1', 1), key('r2', 's1', 2)]
    const moved = { ...board, boardTranspose: 5 }
    const read = (over: Partial<Context>) => labeler(layers, { board: moved, ...over })(layers[0])
    expect(read({ rows, activeSongId: 's1', activeItemId: 'r2' })).toBe('D')
    expect(read({ rows, activeSongId: 's1' })).toBe('Db')
    expect(read({ rows, activeSongId: 's2' })).toBe('C')
    expect(read({ rows })).toBe('F')
  })

  it('keeps a song whose title was deleted in the key of its row, whatever is chosen', () => {
    const second = place('s1', 'r2', { x: 2000 }).filter((l) => !l.id.endsWith('-title'))
    const layers = [...place('s1', 'r1'), ...second]
    const rows = [key('r1', 's1', 0), key('r2', 's1', 2), key('r3', 's2', 0)]
    for (const [activeSongId, activeItemId] of [['s1', 'r1'], ['s1', 'r2'], ['s2', 'r3'], [null, null]]) {
      const label = labeler(layers, { rows, activeSongId, activeItemId })
      expect(second.filter((l) => l.type === 'CHORD').map(label)).toEqual(['E', 'B'])
    }
    // Also where there is no program: the song itself is known
    const alone = second.map((l) => ({ ...l, programItemId: undefined }))
    const songs = [{ ...placedSongs[0], transpose_steps: 2 }, placedSongs[1]]
    expect(alone.filter((l) => l.type === 'CHORD').map(labeler(alone, { songs, activeSongId: 's2' }))).toEqual(['E', 'B'])
  })

  it('does not let a deleted title hand its chords to an old title nearby, or its row to that title', () => {
    const old = strip(place('s2', 'r3')).map((l) => ({ ...l, placementId: undefined, songRef: undefined }))
    const rest = place('s1', 'r2', { x: 60, y: 40 }).filter((l) => !l.id.endsWith('-title'))
    const label = labeler([...old, ...rest], { rows: [key('r2', 's1', 2), key('r3', 's2', 0)] })
    expect(rest.filter((l) => l.type === 'CHORD').map(label)).toEqual(['E', 'B'])
    expect(old.filter((l) => l.type === 'CHORD').map(label)).toEqual(['F', 'Bb'])
  })

  it('never moves a word written where a chord could be', () => {
    const layers = [chord('c1', 'Coda')]
    expect(labeler(layers, { rows: [key('r1', 's1', 2)], activeSongId: 's1' })(layers[0])).toBe('Coda')
  })

  it('writes in the title the key that is heard, and leaves old titles as they were', () => {
    const layers = place('s1', 'r1')
    const rows = [key('r1', 's1', 2)]
    expect(titleOf(layers, labeler(layers, { rows }))).toBe('Oceans  (E)  •  66 BPM')
    expect(titleOf(layers, labeler(layers, { rows: [key('r1', 's1', 0)] }))).toBe('Oceans  (D)  •  66 BPM')
    const old = layers.map((l) => ({ ...l, content: { ...l.content, songKey: undefined } }))
    expect(titleOf(old, labeler(old, { rows }))).toBe('Oceans  (D)  •  66 BPM')
  })
})

describe('a song drawn twice for one row', () => {
  it('leaves the other row its own sheet, and both drawings the key of their row', () => {
    const layers = [...place('s1', 'r1', { x: 0 }), ...place('s1', 'r1', { x: 2000 })]
    const live = buildLiveProgram('p', layers, rowsOf(row('r1', 's1'), row('r2', 's1', { transpose: 2 })), songs)
    expect(live.songs.map((s) => s.itemId)).toEqual(['r1', 'r2', 'r1'])
    expect(live.layers.filter((l) => l.programItemId === 'r2')).not.toEqual([])
    expect(new Set(live.songs.map((s) => s.key)).size).toBe(3)
  })
})

describe('a song without a key', () => {
  const keyless = [{ ...placedSongs[0], original_key: '' }, placedSongs[1]]
  const drawn = place('s1', 'r1')
    .filter((l) => l.type === 'CHORD')
    .slice(0, 1)
    .flatMap((l) => ['Bb', 'A#', 'Eb/Bb', 'F#', 'C'].map((name, i) => ({ ...l, id: `k${i}`, content: { ...l.content, chord: name } })))
  const read = (steps: number, boardKey: string, boardDisplayFormat: 'letters' | 'nashville' | 'solfege' = 'letters', layers = drawn) =>
    layers.map(
      createChordLabeler(layers, {
        songs: keyless,
        rows: [key('r1', 's1', steps), key('r2', 's2', 0)],
        activeSongId: 's1',
        activeItemId: 'r1',
        board: { boardKey, boardTranspose: 0, boardDisplayFormat },
      })
    )

  it('shows its chords as written, whatever song was chosen before', () => {
    for (const boardKey of ['G', 'F', 'Bb', '']) {
      expect(read(0, boardKey)).toEqual(['Bb', 'A#', 'Eb/Bb', 'F#', 'C'])
      expect(read(5, boardKey)).toEqual(['Eb', 'D#', 'Ab/Eb', 'B', 'F'])
      expect(read(0, boardKey, 'nashville')).toEqual(['Bb', 'A#', 'Eb/Bb', 'F#', 'C'])
      expect(read(0, boardKey, 'solfege')).toEqual(['Sib', 'La#', 'Mib/Sib', 'Fa#', 'Do'])
    }
  })

  it('gives the same reading to a chord that follows it', () => {
    const loose = ['Bb', 'A#'].map((name, i) => chord(`l${i}`, name))
    for (const boardKey of ['G', 'F']) expect(read(0, boardKey, 'letters', loose)).toEqual(['Bb', 'A#'])
  })
})
