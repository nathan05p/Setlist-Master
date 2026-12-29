import { describe, expect, it } from 'vitest'
import { chartSections, chartStamp, composeChart } from '@/domain/chart'
import { buildPcoChordProFromSong } from './pcoChordPro'
import { chordPillWidth } from './boardGeometry'
import {
  buildBoardSongDropLayers,
  buildCanvasLayersFromSmartLines,
  buildStructuredSetlistLayers,
  parseToSmartLines,
  placementTags,
  serializeToChordPro,
  writeChart,
} from './smartChords'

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

describe('every chord written in a chart is placed', () => {
  const written = (chart: string) => chartSections(chart).flatMap((s) => s.chords)

  it.each<[string, string, string[]]>([
    ['chords in the words', '[Refren]\n[G]Doam[D/F#]ne, [Em]vin la [C]Tine[D]', ['G', 'D/F#', 'Em', 'C', 'D']],
    ['two chords before a word', '[G] [D]Doamne', ['G', 'D']],
    ['hyphens', '[Intro]\n[G]-[D]-[Em]', ['G', 'D', 'Em']],
    ['hyphens after a word', 'Final: [G]-[D/F#]-[Em]', ['G', 'D/F#', 'Em']],
    ['chords without spaces', '[G][D][Em]Doamne', ['G', 'D', 'Em']],
    ['bars and repeats in brackets', '| [G] | [D] | [Em]  [C] | x2', ['G', 'D', 'Em', 'C']],
    ['bars and repeats without brackets', '[Refren]\n| G  D | Em  C | x2\nDoamne, vin la Tine', ['G', 'D', 'Em', 'C']],
    ['parentheses in a chord', '[C(add9)]Doamne [Am7(b5)]vin', ['C(add9)', 'Am7(b5)']],
    ['a row with parentheses in a chord, above words', 'C(add9)      Am7(b5)\nDoamne, vin la Tine', ['C(add9)', 'Am7(b5)']],
    ['a row above words', 'G        D/F#\nDoamne, vin', ['G', 'D/F#']],
    ['more chords than words', 'G    D    Em   C\nDoamne vin', ['G', 'D', 'Em', 'C']],
    ['two rows, then words', 'G  D\nEm  C\nDoamne, vin la Tine', ['G', 'D', 'Em', 'C']],
    ['a row on its own', '[Interludiu]\nG  D  Em  C', ['G', 'D', 'Em', 'C']],
    ['a row above words that have chords', 'G  D\n[Em]Doamne', ['G', 'D', 'Em']],
    ['a spaced row in brackets above a row', '[G]       [D]\nEm  C', ['G', 'D', 'Em', 'C']],
    ['a row in parentheses', '(G  D  Em)\n(doar chitara)', ['G', 'D', 'Em']],
    ['words in parentheses with chords', '([G]Doamne, [D]vin)', ['G', 'D']],
    ['no chord', '[N.C.] Doamne [G]vin', ['N.C.', 'G']],
    ['no chord in a row', 'G  N.C.  D', ['G', 'D']],
    ['a section name of the user', '[Refren final x2]\n[G]Doamne', ['G']],
  ])('%s', (_, chart, chords) => {
    expect(written(chart)).toEqual(chords)
    expect(chordsOf(place(chart))).toEqual(chords)
  })

  it('writes the marks between the chords of a row, in order and clear of each other', () => {
    const row = place('| G  Am7(b5) | D/F# | x2').filter((l) => !/-(title|roadmap)$/.test(l.id))
    expect(row.map((l) => l.content.chord ?? l.content.text)).toEqual(['|', 'G', 'Am7(b5)', '|', 'D/F#', '|', 'x2'])
    expect(new Set(row.filter((l) => l.type === 'TEXT').map((l) => l.y)).size).toBe(1)
    const ends = row.map((l) => l.x + (l.type === 'CHORD' ? chordPillWidth(l.content.chord, 16) - 8 : 0))
    row.slice(1).forEach((l, i) => expect(l.x - (l.type === 'CHORD' ? 8 : 0)).toBeGreaterThanOrEqual(ends[i]))
  })

  it('does not draw one chord over another above short words', () => {
    const chords = place('Final: [G]-[D/F#]-[Em] [C]o [D]vin').filter((l) => l.type === 'CHORD')
    chords.slice(1).forEach((l, i) =>
      expect(l.x).toBeGreaterThanOrEqual(chords[i].x + chordPillWidth(chords[i].content.chord, 16))
    )
  })

  it('shows a section name of the user as a section', () => {
    expect(place('[Refren final x2]\n[G]Doamne').map((l) => l.content.text)).toContain('[Refren final x2]')
  })

  it('keeps every chord and mark when the chord studio writes the chart back', () => {
    const chart = serializeToChordPro(parseToSmartLines('| [G] | [D] | x2\n[G]-[D]-[Em]\n[G]Doam[D]ne'))
    expect(written(chart)).toEqual(['G', 'D', 'G', 'D', 'Em', 'G', 'D'])
    expect(chart).toMatch(/x2/)
    expect(chart.split('\n').at(-1)).toBe('[G]Doam[D]ne')
  })

  it.each([
    ['[G]Doam[D]ne', 'Doamne'],
    ['Doam[G][D]ne, vin', 'Doamne, vin'],
    ['[G]A[D]le[Em]lu[C]ia Tie', 'Aleluia Tie'],
    ['Stai [G]lângă-[D]mine', 'Stai lângă-mine'],
    ['Doamne — [G]vin', 'Doamne — vin'],
    ['— [G]Doamne —', '— Doamne —'],
    ['Tine[D] [G]vin', 'Tine     vin'],
  ])('leaves the words of %s whole, on the board and in the saved chart', (chart, words) => {
    expect(place(chart).find((l) => /-lyr-/.test(l.id))!.content.text).toBe(words)
    const saved = serializeToChordPro(parseToSmartLines(chart))
    expect(chordsOf(place(saved))).toEqual(chordsOf(place(chart)))
    expect(saved.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()).toBe(words.replace(/\s+/g, ' '))
    expect(serializeToChordPro(parseToSmartLines(saved))).toBe(saved)
  })

  it('stays whole when a chord between two halves of a word is taken away', () => {
    const [line] = parseToSmartLines('Doam[G][D]ne')
    const tokens = line.tokens.filter((t) => !t.isGap)
    expect(serializeToChordPro([{ ...line, tokens }])).toBe('Doam[D]ne')
  })

  it('leaves the word „Amin” a word', () => {
    expect(chordsOf(place('Slavă Lui!\nAmin\nAmin, Amin\n(Amin)'))).toEqual([])
    expect(chordsOf(place('Amin  G'))).toEqual(['Amin', 'G'])
  })
})

describe('the layers of a placed song', () => {
  it('from the chord studio are tied like any other', () => {
    const lines = parseToSmartLines('[D]Ape')
    const tags = placementTags({ chart: '[D]Ape', songRef: 's1', itemId: 'r1' })
    const layers = buildCanvasLayersFromSmartLines(lines, 'p', 'Oceans', 'D', 66, 0, 0, 1, tags)
    for (const l of layers) {
      expect(l).toMatchObject({ songRef: 's1', programItemId: 'r1', chartStamp: chartStamp('[D]Ape') })
      expect(l.placementId).toBe(tags.placementId)
    }
  })

  it('know their row and the chart they were made from', () => {
    const input = { title: 'Oceans', songKey: 'D', chordChart: '[D]Ape', librarySongId: 's1', itemId: 'r1' }
    const one = buildBoardSongDropLayers(input, 'p')
    const { layers } = buildStructuredSetlistLayers({
      boardId: 'p', startX: 0, startY: 0, direction: 'vertical', songs: [input, { ...input, itemId: 'r2' }],
    })
    expect(one.every((l) => l.programItemId === 'r1' && l.chartStamp === chartStamp('[D]Ape'))).toBe(true)
    const card = layers.filter((l) => l.placementId)
    expect(card.some((l) => l.content.isSongCard)).toBe(true)
    expect(card.every((l) => l.chartStamp)).toBe(true)
    expect([...new Set(card.map((l) => l.programItemId))]).toEqual(['r1', 'r2'])
    expect(new Set(layers.map((l) => l.id)).size).toBe(layers.length)
  })
})

describe('a chart saved from the chord studio', () => {
  const HAND_WRITTEN = [
    '',
    '{comment: încet}',
    '[Strofa 1]',
    '  G         D/F#',
    'Lampa   arde în fereastră',
    '',
    '',
    '',
    'Refren:',
    '(de două ori)',
    '| G | D | x2',
    '[G]Seara vi[C]ne,   iar  ',
    'G  D  Em  C',
    'Doar două',
    '# nota mea [',
    '',
  ].join('\n')
  /** Takes the chords off the line that has these words, as pressing them away does */
  const withoutChords = (chart: string, words: string) =>
    parseToSmartLines(chart).map((l) =>
      l.tokens.some((t) => t.word === words)
        ? { ...l, tokens: l.tokens.map((t) => ({ ...t, chord: undefined })) }
        : l
    )

  it('is the same text when nothing was changed', () => {
    expect(writeChart(parseToSmartLines(HAND_WRITTEN))).toBe(HAND_WRITTEN)
  })

  it('keeps the empty rows above a first line that was changed', () => {
    expect(writeChart(withoutChords('\n  \n[G]Lampa   arde\nSeara', 'Lampa'))).toBe('\n  \nLampa arde\nSeara')
    expect(writeChart(withoutChords('\n\nG   D\nLampa arde', 'Lampa'))).toBe('\n\nLampa arde')
  })

  it('changes only the line that was changed', () => {
    const rows = HAND_WRITTEN.split('\n')
    rows[11] = 'Seara vine, iar'
    expect(writeChart(withoutChords(HAND_WRITTEN, 'Seara'))).toBe(rows.join('\n'))
  })

  it('writes a changed row and its words as one line', () => {
    const lines = parseToSmartLines(HAND_WRITTEN)
    const at = lines.findIndex((l) => l.tokens.some((t) => t.word === 'Lampa'))
    lines[at] = { ...lines[at], tokens: lines[at].tokens.map((t) => (t.word === 'arde' ? { ...t, chord: 'C' } : t)) }
    const rows = HAND_WRITTEN.split('\n')
    rows.splice(3, 2, '[G]Lampa [C]arde [D/F#]în fereastră')
    expect(writeChart(lines)).toBe(rows.join('\n'))
  })

  it('does not let a row fall onto words that have just lost their chords', () => {
    const chart = 'G      D\n[Em]Lampa arde sus'
    const saved = writeChart(withoutChords(chart, 'Lampa'))
    expect(saved).toBe('[G] [D]\nLampa arde sus')
    expect(parseToSmartLines(saved)).toHaveLength(2)
  })
})
