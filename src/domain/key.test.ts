import { describe, expect, it } from 'vitest'
import { chordLabel, normalizeSteps, semitonesBetween } from './key'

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
