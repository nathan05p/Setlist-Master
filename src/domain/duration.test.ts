import { expect, it } from 'vitest'
import { minutesOf, parseMinutes } from './duration'

it('reads minutes, and tells an empty field from a wrong one', () => {
  expect(parseMinutes(' 35 ')).toBe(2100)
  expect(parseMinutes('  ')).toBeNull()
  for (const wrong of ['0', '-5', '3,5', '601', 'mult']) expect(parseMinutes(wrong)).toBeUndefined()
})

it('shows whole minutes', () => {
  expect([2100, 90, 20].map(minutesOf)).toEqual([35, 2, 1])
})
