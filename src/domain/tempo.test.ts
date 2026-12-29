import { expect, it } from 'vitest'
import { bpmOfTaps, parseBpm } from './tempo'

it.each([
  [[0, 500, 1000], 120],
  [[0, 1000, 1990, 3000], 60],
  [[0], null],
  [[0, 100], null],
])('taps at %j make %s', (taps, bpm) => expect(bpmOfTaps(taps)).toBe(bpm))

it.each([
  ['72', 72],
  [' 300 ', 300],
  ['', null],
  ['7', undefined],
  ['301', undefined],
  ['72,5', undefined],
  ['abc', undefined],
])('%j is read as %s', (text, bpm) => expect(parseBpm(text)).toBe(bpm))
