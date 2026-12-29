import { describe, expect, it } from 'vitest'
import { transposeKeyName } from '@/lib/chordEngine'
import { chordLabel, KEY_CHOICES, keysFrom, normalizeSteps, semitonesBetween } from './key'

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
  it.each(['Coda', 'Fade', 'Break', 'End', 'Bis', 'Coda 2x', 'Dom'])('never moves the word %s', (word) => {
    expect(chordLabel(word, 'D', 2, 'letters')).toBe(word)
    expect(chordLabel(word, 'D', 2, 'nashville')).toBe(word)
  })
  it.each([
    ['Csus', 'Dsus'], ['Am7b5', 'Bm7b5'], ['Cm(maj7)', 'Dm(maj7)'], ['C°', 'D°'], ['Co7', 'Do7'],
    ['E7sus4', 'F#7sus4'], ['Gmadd9', 'Amadd9'], ['G7alt', 'A7alt'], ['Cmaj7#11', 'Dmaj7#11'], ['Am', 'Bm'],
  ])('still moves the chord %s', (chord, moved) => expect(chordLabel(chord, 'D', 2, 'letters')).toBe(moved))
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
