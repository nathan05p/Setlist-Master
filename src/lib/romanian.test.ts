import { describe, expect, it } from 'vitest'
import { awayFrom, counted, dayName } from './romanian'

it('counts with "de" where Romanian needs it', () => {
  const songs = (n: number) => counted(n, 'piesă', 'piese')
  expect([1, 2, 19, 20, 100, 101, 119, 120].map(songs)).toEqual([
    '1 piesă', '2 piese', '19 piese', '20 de piese', '100 de piese', '101 piese', '119 piese', '120 de piese',
  ])
})

it('says how far a day is', () =>
  expect([0, 1, 2, 21, -1, -3].map(awayFrom)).toEqual([
    'azi', 'mâine', 'peste 2 zile', 'peste 21 de zile', 'ieri', 'acum 3 zile',
  ]))

describe('dayName', () => {
  it('names the day whatever the time zone', () =>
    expect(dayName('2027-01-03', '2026-12-29')).toBe('duminică, 3 ianuarie'))
  it('adds the year only to a day far away', () => {
    expect(dayName('2025-08-03', '2026-12-29')).toBe('duminică, 3 august 2025')
    expect(dayName('2026-12-20', '2027-01-02')).toBe('duminică, 20 decembrie')
  })
})
