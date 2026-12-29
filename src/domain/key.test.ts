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
