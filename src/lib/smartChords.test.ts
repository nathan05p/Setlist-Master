import { describe, expect, it } from 'vitest'
import { composeChart } from '@/domain/chart'
import { buildBoardSongDropLayers } from './smartChords'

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
