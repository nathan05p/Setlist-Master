import { describe, expect, it } from 'vitest'
import { chartSections, composeChart, isMarkedRow, lineWords, playedRows, withoutDirectives } from './chart'

describe('chartSections', () => {
  it('reads inline chords and chords written above the words', () => {
    const s = chartSections('[Strofa 1]\n[G]Doamne [C]sfânt\n\nRefren:\nG  D/F#  Em\nCântăm Ție iar')
    expect(s.map((x) => [x.name, x.chords])).toEqual([
      ['Strofa 1', ['G', 'C']],
      ['Refren', ['G', 'D/F#', 'Em']],
    ])
    expect(s[0].lines[0]).toEqual([{ chord: 'G', text: 'Doamne ' }, { chord: 'C', text: 'sfânt' }])
    expect(s[1].lines[0].map((c) => c.text).join('')).toBe('Cântăm Ție iar')
  })
  it('keeps every chord inside one word', () => {
    expect(chartSections('[G]Înăl[C]ța[D]te')[0].chords).toEqual(['G', 'C', 'D'])
  })
  it('names text before the first heading with an empty name', () => {
    expect(chartSections('Fără titlu')[0].name).toBe('')
  })
  it('returns nothing for an empty chart', () => expect(chartSections('  \n')).toEqual([]))
  it('keeps chords of a row that has bars and repeats', () => {
    const [s] = chartSections('| G | C x2\nVersul')
    expect(s.chords).toEqual(['G', 'C'])
    expect(s.lines).toHaveLength(2)
  })
  it('keeps chords placed past the end of the words', () => {
    expect(chartSections('G      C\nDa')[0].chords).toEqual(['G', 'C'])
  })
})

describe('playedRows', () => {
  it.each<[string, string, string[][]]>([
    ['a repeat at the end of a row', '| G C | D Em | x2', [['G', 'C', 'D', 'Em', 'x2']]],
    ['a repeat alone on its row', 'G C\n2x', [['G', 'C'], ['2x']]],
    ['a repeat in parentheses', 'G D (x2)', [['G', 'D', '(x2)']]],
    ['a repeat in brackets', '[G] [D] [x2]', [['G', 'D', 'x2']]],
    ['rows, when one of them is repeated', 'G C\nD Em x2\nAm', [['G', 'C'], ['D', 'Em', 'x2'], ['Am']]],
    ['a new row after a repeat', '| G C x2 | D Em |', [['G', 'C', 'x2'], ['D', 'Em']]],
    ['a repeat at the end of the words', '[G]Aleluia, [C]amin (x2)', [['G', 'C', '(x2)']]],
    ['one row, when nothing is repeated', 'G C\nD Em\n\nAm | N.C.', [['G', 'C', 'D', 'Em', 'Am']]],
    ['nothing in words that only mention it', 'Cântăm 2x mai tare', []],
  ])('gives %s', (_, chart, rows) => expect(playedRows(chartSections(chart)[0])).toEqual(rows))
  it('keeps the repeats out of the chords, which are compared elsewhere', () =>
    expect(chartSections('| G C | x2')[0].chords).toEqual(['G', 'C']))
})

describe('chord rows', () => {
  it.each([
    ['C(add9)  G\nDa', ['C(add9)', 'G']],
    ['Am7(b5) D7\nDa', ['Am7(b5)', 'D7']],
    ['Am7(b5) E7(#9)\nla', ['Am7(b5)', 'E7(#9)']],
    ['[Verse 1]\nC(add9)\nDa', ['C(add9)']],
    ['G D (x2)', ['G', 'D']],
    ['(G D)\nDa', ['G', 'D']],
    ['(C(add9) G)\nDa', ['C(add9)', 'G']],
    ['(G) D\nDa', ['G', 'D']],
    ['N.C. G', ['G']],
    ['G | N.C.', ['G']],
  ])('reads %j as chords', (chart, chords) => {
    expect(chartSections(chart)[0].chords).toEqual(chords)
  })
  it('does not add a progression to a section whose chords have extensions', () => {
    const lyrics = '[Verse 1]\nC(add9)  G\nDa'
    expect(composeChart(lyrics, [{ name: 'Verse 1', progression: 'D', lyrics: null }])).toBe(lyrics)
  })
})

describe('composeChart', () => {
  const structure = [
    { name: 'Verse 1', progression: 'G  C', lyrics: '' },
    { name: 'Bridge', progression: 'Em | D x2', lyrics: 'Punte' },
  ]
  it('puts each progression under its own heading and appends the rest', () => {
    expect(composeChart('[Verse 1]\nVersul unu', structure)).toBe(
      '[Verse 1]\n[G]   [C]\nVersul unu\n\n[Bridge]\n[Em]   |   [D]   x2\nPunte'
    )
  })
  it('repeats the progression under every heading with that name', () => {
    const chart = composeChart('[Chorus]\nunu\n\n[Verse 1]\ndoi\n\n[Chorus]\ntrei', [
      { name: 'Chorus', progression: 'G D', lyrics: null },
    ])
    expect(chart.match(/\[G\] {3}\[D\]/g)).toHaveLength(2)
  })
  it('leaves a section that already has chords and appends the missing ones', () => {
    expect(composeChart('[Verse 1]\n[G]Da', structure)).toBe(
      '[Verse 1]\n[G]Da\n\n[Bridge]\n[Em]   |   [D]   x2\nPunte'
    )
  })
  it('does not touch a chorded section', () => {
    expect(composeChart('[Verse 1]\nG   C\nDa', [{ name: 'Verse 1', progression: 'Am F', lyrics: '' }])).toBe(
      '[Verse 1]\nG   C\nDa'
    )
  })
  it('gives an unchorded section its progression beside a chorded one', () => {
    expect(composeChart('[Verse 1]\n[G]Da\n\n[Chorus]\nNu', [{ name: 'Chorus', progression: 'D', lyrics: null }])).toBe(
      '[Verse 1]\n[G]Da\n\n[Chorus]\n[D]\nNu'
    )
  })
  it('judges each of two headings with the same name on its own', () => {
    expect(composeChart('[Chorus]\n[G]unu\n\n[Chorus]\ndoi', [{ name: 'Chorus', progression: 'D', lyrics: null }])).toBe(
      '[Chorus]\n[G]unu\n\n[Chorus]\n[D]\ndoi'
    )
  })
  it('keeps new structure text of a chorded section without changing the section', () => {
    expect(composeChart('[Verse 1]\n[G]Da', [{ name: 'Verse 1', progression: 'Am', lyrics: 'Alt vers' }])).toBe(
      '[Verse 1]\n[G]Da\n\n[Verse 1]\nAlt vers'
    )
  })
  it('sees plain structure text inside chorded lyrics', () => {
    expect(composeChart('[Verse 1]\nG\nDoam[C]ne', [{ name: 'Verse 1', progression: '', lyrics: 'Doamne' }])).toBe(
      '[Verse 1]\nG\nDoam[C]ne'
    )
  })
  it('adds only what chorded lyrics without headings do not have yet', () => {
    expect(composeChart('G   C\nDa', structure)).toBe('G   C\nDa\n\n[Bridge]\n[Em]   |   [D]   x2\nPunte')
  })
  it('works from the structure alone, and from nothing', () => {
    expect(composeChart(null, [structure[0]])).toBe('[Verse 1]\n[G]   [C]')
    expect(composeChart('', null)).toBe('')
  })
  it('matches headings across languages and does not repeat text already there', () => {
    expect(composeChart('Refren:\nAleluia', [{ name: 'Chorus', progression: 'G', lyrics: 'aleluia ' }])).toBe(
      'Refren:\n[G]\nAleluia'
    )
  })
  it('keeps two different progressions that share a name', () => {
    const chart = composeChart('[Chorus]\nunu', [
      { name: 'Chorus', progression: 'G', lyrics: null },
      { name: 'Chorus', progression: 'D', lyrics: null },
    ])
    expect(chartSections(chart)[0].chords).toEqual(['G', 'D'])
  })
  it('writes headings that read back as headings, whatever the section is called', () => {
    const chart = composeChart(null, [{ name: 'Refren final x2', progression: 'C(add9) G', lyrics: '' }])
    expect(chartSections(chart).map((s) => [s.name, s.chords])).toEqual([['Refren final x2', ['C(add9)', 'G']]])
  })
  it.each([
    ['G-D-Em-C', ['G', 'D', 'Em', 'C']],
    ['G - D', ['G', 'D']],
    ['G–D | Cm7-5', ['G', 'D', 'Cm7-5']],
    ['(G D)', ['G', 'D']],
  ])('keeps every chord of the progression %j', (progression, chords) => {
    const chart = composeChart(null, [{ name: 'Pre-Chorus', progression, lyrics: 'Numele-Ți' }])
    const [section] = chartSections(chart)
    expect([section.name, section.chords]).toEqual(['Pre-Chorus', chords])
    expect(chart).toContain('Numele-Ți')
  })
  it('leaves hyphenated words in a progression whole', () => {
    expect(composeChart(null, [{ name: 'Tag', progression: 'G Numele-Ți Pre-Chorus', lyrics: null }])).toBe(
      '[Tag]\n[G]   Numele-Ți   Pre-Chorus'
    )
  })
})

describe('a line laid out on the screen', () => {
  const words = (chart: string) =>
    lineWords(chartSections(chart)[0].lines[0]).map((w) => w.map((c) => `${c.chord ? `[${c.chord}]` : ''}${c.text}`).join('+'))

  it.each([
    ['[G]Lampa arde [C]în', ['[G]Lampa', 'arde', '[C]în']],
    ['Lam[D]pa', ['Lam+[D]pa']],
    ['[G] [D]Lampa', ['[G]', '[D]Lampa']],
    ['[G]-[D]  lin[Em]', ['[G]-+[D]', 'lin+[Em]']],
    ['  Doar vorbe ', ['Doar', 'vorbe']],
  ])('%s breaks only between words', (chart, wanted) => expect(words(chart)).toEqual(wanted))

  it.each([
    ['| [G] | [D] | x2', true],
    ['G  D', true],
    ['[G]Lampa', false],
    ['Lampa', false],
  ])('%s is a row of chords: %s', (chart, isRow) =>
    expect(isMarkedRow(chartSections(chart)[0].lines[0])).toBe(isRow)
  )
})

it('leaves the directives of a ChordPro file out of what is read', () => {
  expect(withoutDirectives('{title: Lampa}\r\n G   D\n  {c:încet}  \nLampa arde {tare}\n{soc}')).toBe(
    ' G   D\nLampa arde {tare}'
  )
})
