import { describe, expect, it } from 'vitest'
import { formatChord, parseChord, transposeKeyName } from '@/lib/chordEngine'
import { chordLabel, isKey, KEY_CHOICES, keysFrom, normalizeSteps, semitonesBetween } from './key'

describe('normalizeSteps', () => {
  it.each([[7, -5], [12, 0], [-7, 5], [-6, 6], [6, 6]])('normalizeSteps(%i) = %i', (a, b) =>
    expect(normalizeSteps(a)).toBe(b))
})

describe('semitonesBetween', () => {
  it.each([
    ['D', 'E', 2], ['C', 'A', -3], ['Bb', 'A#', 0], ['F#m', 'Am', 3],
    ['D', 'Bm', null], ['', 'D', null], ['D', '', null],
  ])('semitonesBetween(%s, %s) = %s', (a, b, n) => expect(semitonesBetween(a, b)).toBe(n))
})

describe('chordLabel', () => {
  it('labels chords', () => {
    expect(chordLabel('D/F#', 'G', 2, 'letters')).toBe('E/G#')
    expect(chordLabel('C', 'G', 5, 'nashville')).toBe('4')
    expect(chordLabel('G', '', 0, 'nashville')).toBe('G') // without a key there are no degrees
    expect(chordLabel('x2', 'G', 2, 'letters')).toBe('x2')
  })
  it('spells with flats in a flat key and still transposes without a key', () => {
    expect(chordLabel('G', 'F', 3, 'letters')).toBe('Bb')
    expect(chordLabel('G', '', 2, 'nashville')).toBe('A')
  })
  it('returns a chord as written while the key is unknown and nothing is moved', () => {
    for (const chord of ['Bb', 'A#', 'Eb/Bb', 'Db7']) expect(chordLabel(chord, '', 0, 'letters')).toBe(chord)
    expect(chordLabel('Bb', '', 0, 'solfege')).toBe('Sib')
    expect(chordLabel('A#', '', 0, 'solfege')).toBe('La#')
  })
  it('spells the chords of a song without a key by what is written in each', () => {
    const moved = (chord: string, steps: number, format: 'letters' | 'nashville' | 'solfege' = 'letters') =>
      chordLabel(chord, '', steps, format)
    expect(['Bb', 'A#', 'Eb', 'D#m'].map((c) => moved(c, 5))).toEqual(['Eb', 'D#', 'Ab', 'G#m'])
    expect(['Eb/Bb', 'C/Bb', 'F#/A#', 'Bb/F#'].map((c) => moved(c, 3))).toEqual(['Gb/Db', 'Eb/Db', 'A/C#', 'Db/A'])
    expect(['C', 'G/B', 'Am7b5'].map((c) => moved(c, 1))).toEqual(['C#', 'G#/C', 'A#m7b5'])
    expect(moved('Bb', 5, 'nashville')).toBe('Eb')
    expect([moved('Bb', 5, 'solfege'), moved('A#', 5, 'solfege'), moved('C/Bb', 0, 'solfege')]).toEqual(['Mib', 'Re#', 'Do/Sib'])
  })
  it('never moves words', () => {
    const words = [
      'Coda', 'Codă', 'Fade', 'Fade out', 'Fade-out', 'Break', 'Breakdown', 'Bridge', 'BRIDGE 2', 'End', 'Ending', 'Bis', 'Bis:',
      'Coda 2x', 'Dom', 'Drum', 'Drums', 'Chorus', 'Cor', 'Final', 'Finalul', 'Fine', 'Band', 'Bass', 'Bas', 'Build', 'Drop',
      'Big', 'Crescendo', 'Diamonds', 'Descant', 'Click', 'Call & Response', 'A Cappella', 'Acapella', 'A tempo', 'Ad-lib',
      'Ad lib', 'All', 'D.C.', 'D.S. al Coda', 'Da Capo', 'Dublu', 'Fără chitară', 'Baterie', 'Clape', 'Fete', 'Bărbați',
      'Ecou', 'Echo', 'Gata', 'Guitar', 'dim', 'aug', 'add9',
    ]
    for (const format of ['letters', 'nashville', 'solfege'] as const)
      expect(words.map((word) => chordLabel(word, 'D', 2, format))).toEqual(words)
  })
  it.each(['Coda', 'Bis'])('never moves the word %s', (word) => {
    expect(chordLabel(word, 'D', 2, 'letters')).toBe(word)
    expect(chordLabel(word, 'D', 2, 'nashville')).toBe(word)
  })
  it.each([
    ['Emi7', 'F#mi7'], ['Gma7', 'Ama7'], ['Bø', 'C#ø'], ['Bø7', 'C#ø7'], ['Emi', 'F#mi'], ['Cmi', 'Dmi'],
    ['Gmi9', 'Ami9'], ['Cma9', 'Dma9'], ['EbMa7', 'FMa7'], ['Dminor', 'Eminor'], ['Dmajor7', 'Emajor7'], ['D minor', 'E minor'],
    ['CM7', 'DM7'], ['CΔ7', 'DΔ7'], ['C-7', 'D-7'], ['Gdom7', 'Adom7'], ['Eh7', 'F#h7'], ['Gmi7/F', 'Ami7/G'],
    ['Dsus2', 'Esus2'], ['Dsus4/A', 'Esus4/B'], ['Cadd9', 'Dadd9'], ['C(add9)', 'D(add9)'], ['Am7(b5)', 'Bm7(b5)'],
    ['Bdim', 'C#dim'], ['Bdim7', 'C#dim7'], ['Caug', 'Daug'], ['C+', 'D+'], ['C6/9', 'D6/9'], ['C6/9/E', 'D6/9/F#'],
    ['D/F#', 'E/G#'], ['Bb/D', 'C/E'], ['G5', 'A5'], ['Gno3', 'Ano3'], ['Gomit3', 'Aomit3'], ['Amin', 'Bmin'], ['am', 'Bm'],
    ['Csus', 'Dsus'], ['Am7b5', 'Bm7b5'], ['Cm(maj7)', 'Dm(maj7)'], ['C°', 'D°'], ['Co7', 'Do7'],
    ['E7sus4', 'F#7sus4'], ['Gmadd9', 'Amadd9'], ['G7alt', 'A7alt'], ['Cmaj7#11', 'Dmaj7#11'], ['Am', 'Bm'],
  ])('still moves the chord %s', (chord, moved) => expect(chordLabel(chord, 'D', 2, 'letters')).toBe(moved))
  it('spells the chords of a song with a key by that key alone', () => {
    for (const key of [...KEY_CHOICES, 'C#', 'Gb', 'A#', 'D#m'])
      for (const steps of [-5, -1, 0, 3, 6])
        for (const chord of ['Bb', 'A#', 'Db/F', 'F#m7', 'Emi7', 'C/Bb'])
          for (const format of ['letters', 'nashville', 'solfege'] as const)
            expect(chordLabel(chord, key, steps, format)).toBe(
              formatChord(parseChord(chord)!, steps, format === 'nashville' ? key : transposeKeyName(key, steps), format)
            )
  })
})

describe('isKey', () => {
  it('knows keys written with letters, also by their other name', () => {
    for (const key of [...KEY_CHOICES, 'D#', 'A#m', 'Cb']) expect(isKey(key)).toBe(true)
    for (const text of ['', 'Mi', 'Do', 'Fa', 'G7', 'ton D']) expect(isKey(text)).toBe(false)
  })
})

describe('the keys offered', () => {
  it('are shown exactly as chosen, whatever the song is moved by', () => {
    expect(KEY_CHOICES).toHaveLength(24)
    for (const name of KEY_CHOICES)
      for (const steps of [-5, 0, 2, 6])
        expect(transposeKeyName(transposeKeyName(name, -steps), steps)).toBe(name)
  })
  it('of a song keep its mode, and its own way of writing the original', () => {
    expect(keysFrom('C#')).toHaveLength(12)
    expect(keysFrom('C#')).toEqual(expect.arrayContaining(['C#', 'D', 'Bb']))
    expect(keysFrom('Bm')).toEqual(expect.arrayContaining(['Bm', 'C#m', 'G#m']))
    for (const key of keysFrom('Bm')) expect(transposeKeyName('Bm', semitonesBetween('Bm', key)!)).toBe(key)
  })
})
