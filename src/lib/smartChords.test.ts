import { describe, expect, it } from 'vitest'
import { composeChart } from '@/domain/chart'
import { buildPcoChordProFromSong } from './pcoChordPro'
import { buildBoardSongDropLayers, parseToSmartLines } from './smartChords'

const place = (chordChart: string) =>
  buildBoardSongDropLayers({ title: 'Oceans', songKey: 'D', chordChart }, 'p')
const chordsOf = (layers: ReturnType<typeof place>) =>
  layers.filter((l) => l.type === 'CHORD').map((l) => l.content.chord)

describe('placing a migrated chart on the board', () => {
  const progression = 'Bm  A/C#  D  A  G'

  it('keeps every chord of a progression above a short line', () => {
    const chart = composeChart('[Verse 1]\nDoar două', [{ name: 'Verse 1', progression, lyrics: null }])
    const layers = place(chart)
    expect(chordsOf(layers)).toEqual(['Bm', 'A/C#', 'D', 'A', 'G'])
    expect(layers.map((l) => l.content.text)).toContain('Doar două')
  })

  it('sets the chords of a row without words apart', () => {
    const layers = place(composeChart(null, [{ name: 'Verse 1', progression, lyrics: null }]))
    const xs = layers.filter((l) => l.type === 'CHORD').map((l) => l.x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(Math.min(...xs.slice(1).map((x, i) => x - xs[i]))).toBeGreaterThanOrEqual(60)
  })

  it('leaves no empty line between such a row and the words under it', () => {
    const layers = place(composeChart('[Verse 1]\nDoar două', [{ name: 'Verse 1', progression, lyrics: null }]))
    const words = layers.find((l) => l.content.text === 'Doar două')!
    expect(words.y - layers.find((l) => l.type === 'CHORD')!.y).toBe(34)
  })
})

describe('a row of bracketed chords above a line of words', () => {
  const words = 'Pașii mei pe mal se duc'
  const read = (chart: string) =>
    parseToSmartLines(chart).map((l) => l.tokens.map((t) => (t.chord ? `[${t.chord}]${t.word}` : t.word)).join(' '))

  it.each([
    ['[D]          [A]    [Bm]', '[D]Pașii mei pe [A]mal se [Bm]duc'],
    ['      [G]', 'Pașii [G]mei pe mal se duc'],
  ])('is set above its words when it was spaced by hand: %s', (row, merged) => {
    expect(read(`${row}\n${words}`)).toEqual([merged])
    const song = { title: 'x', chart: `[Verse 1]\n${row}\n${words}` }
    expect(buildPcoChordProFromSong(song as never)).toBe(`Verse 1\n${merged}`)
  })

  it.each(['[D]   [A]   [G]', '[D] [A] [G]', '[D]'])('stays a row with the spacing the app itself writes: %s', (row) => {
    const lines = read(`${row}\n${words}`)
    expect(lines).toHaveLength(2)
    expect(lines[1]).toBe(words)
  })

  it('stays a row above another row of chords', () => {
    expect(read(`[D]  [A]\n[G]  [Em]`)).toEqual(['[D]— [A]—', '[G]— [Em]—'])
    expect(buildPcoChordProFromSong({ title: 'x', chart: '[D]  [A]\n[G]  [Em]' } as never)).toBe('[D]   [A]\n[G]   [Em]')
  })

  it('stays a row when two chords would fall on one word', () => {
    expect(read('[D]  [A]  [G]  [Em]\nDoar două')).toEqual(['[D]— [A]— [G]— [Em]—', 'Doar două'])
  })
})
