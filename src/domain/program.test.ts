import { describe, expect, it } from 'vitest'
import {
  daysUntil, groupPrograms, lastTransposeOf, missingIn, moveItem, normalizeTitle,
  programsUsing, songsForProgram, toLocalDate,
} from './program'
import { program, row, song } from './testData'

const ids = (list: { id: string }[]) => list.map((p) => p.id)

describe('dates', () => {
  it('uses the local day, not the UTC one', () =>
    expect(toLocalDate(new Date('2027-01-02T22:30:00Z'))).toBe('2027-01-03'))
  it('counts whole days, also across the clock change', () => {
    expect(daysUntil('2027-01-03', '2027-01-03')).toBe(0)
    expect(daysUntil('2027-03-29', '2027-03-27')).toBe(2)
    expect(daysUntil('2026-12-31', '2027-01-02')).toBe(-2)
  })
})

describe('groupPrograms', () => {
  it('picks the closest date from today on, today included', () => {
    const g = groupPrograms([program('a', { date: '2027-01-10' }), program('b', { date: '2027-01-03' }),
      program('c', { date: '2026-12-27' }), program('d', { date: null })], '2027-01-03')
    expect(g.next?.id).toBe('b')
    expect([g.upcoming, g.undated, g.past].map(ids)).toEqual([['a'], ['d'], ['c']])
  })
  it('falls back to the last opened program', () => {
    const g = groupPrograms([program('a', { lastOpenedAt: '2026-12-01T10:00:00Z' }),
      program('b', { date: '2026-01-04', lastOpenedAt: '2026-12-20T10:00:00Z' })], '2027-01-03')
    expect(g.next?.id).toBe('b')
    expect(g.past).toEqual([])
  })
  it('has no next program when none is ahead and none was opened', () => {
    const g = groupPrograms([program('a', { date: '2026-12-01' }), program('b')], '2027-01-03')
    expect(g.next).toBeNull()
    expect([ids(g.past), ids(g.undated)]).toEqual([['a'], ['b']])
  })
  it('sorts every list and breaks equal dates by the last opened, then by position', () => {
    const g = groupPrograms([
      program('far', { date: '2027-02-01' }),
      program('same1', { date: '2027-01-10' }),
      program('same2', { date: '2027-01-10', lastOpenedAt: '2026-12-01T10:00:00Z' }),
      program('same3', { date: '2027-01-10' }),
      program('old', { date: '2026-11-01' }),
      program('recent', { date: '2026-12-01' }),
      program('u1', { updatedAt: '2026-10-01T00:00:00Z' }),
      program('u2', { updatedAt: '2026-12-01T00:00:00Z' }),
    ], '2027-01-03')
    expect(g.next?.id).toBe('same2')
    expect(ids(g.upcoming)).toEqual(['same1', 'same3', 'far'])
    expect(ids(g.past)).toEqual(['recent', 'old'])
    expect(ids(g.undated)).toEqual(['u2', 'u1'])
  })
  it('treats an empty or invalid date as no date', () => {
    const g = groupPrograms([program('a', { date: '' }), program('b', { date: '2027-02-30' }),
      program('c', { date: 'duminică' })], '2027-01-03')
    expect(g.next).toBeNull()
    expect(ids(g.undated)).toEqual(['a', 'b', 'c'])
  })
})

describe('missingIn', () => {
  it('lists only missing charts and keys', () => {
    const p = program('p', { items: [row('r1', 's1'), row('r2', 's2')] })
    expect(missingIn(p, [song('s1', { chart: '', original_key: '' }), song('s2')]).map((m) => [m.itemId, m.kind]))
      .toEqual([['r1', 'chart'], ['r1', 'key']])
  })
  it('reports a song once, on its first row, and a chart of bare headings as missing', () => {
    const p = program('p', { items: [row('r1', 's1'), row('r2', 's1'), row('r3', 'gone')] })
    expect(missingIn(p, [song('s1', { title: 'Har', chart: '[Strofa 1]\n\n[Refren]' })]))
      .toEqual([{ itemId: 'r1', songId: 's1', title: 'Har', kind: 'chart' }])
  })
})

describe('songsForProgram', () => {
  it('keeps key and tempo separate for the same song used twice', () => {
    const p = program('p', { items: [row('r1', 's1', { transpose: 2 }), row('r2', 's1', { bpm: 90 })] })
    expect(songsForProgram(p, [song('s1', { original_key: 'D', tempo: 66 })]).map((s) => [s.order, s.key, s.bpm]))
      .toEqual([[1, 'E', 66], [2, 'D', 90]])
  })
  it('skips moments and deleted songs, numbering without gaps', () => {
    const p = program('p', {
      items: [
        { id: 'm', kind: 'moment', title: 'Predică', durationSec: null, note: '', transitionAfter: '' },
        row('r1', 'gone'),
        row('r2', 's1', { transpose: 2 }),
      ],
    })
    expect(songsForProgram(p, [song('s1', { original_key: '' })]).map((s) => [s.item.id, s.order, s.key, s.meter]))
      .toEqual([['r2', 1, '', '4/4']])
  })
})

describe('moveItem', () => {
  it('ignores moves outside the list', () => {
    const items = [row('r1', 's1'), row('r2', 's2')]
    expect(moveItem(items, 0, 5)).toBe(items)
    expect(moveItem(items, -1, 0)).toBe(items)
    expect(moveItem(items, 1, 0).map((i) => i.id)).toEqual(['r2', 'r1'])
    expect(ids(items)).toEqual(['r1', 'r2'])
  })
})

describe('song use', () => {
  const programs = [
    program('a', { updatedAt: '2026-12-01', items: [row('r', 's1', { transpose: 3 })] }),
    program('b', { updatedAt: '2026-12-20', items: [row('r', 's1', { transpose: -2 })] }),
    program('c', { updatedAt: '2026-12-25', items: [row('r', 's2')] }),
  ]
  it('lists the programs that use a song', () => expect(ids(programsUsing(programs, 's1'))).toEqual(['a', 'b']))
  it('takes the key last used from the program edited most recently', () => {
    expect(lastTransposeOf(programs, 's1')).toBe(-2)
    expect(lastTransposeOf(programs, 's9')).toBeNull()
  })
})

describe('normalizeTitle', () => {
  it('treats old cedillas, case and double spaces as the same title', () =>
    expect(normalizeTitle('  DOAMNE,  Numele-Ţi ')).toBe(normalizeTitle('Doamne, Numele-Ți')))
  it('composes separate accents but keeps diacritics', () => {
    expect(normalizeTitle('S\u0327i')).toBe('și')
    expect(normalizeTitle('Țară')).not.toBe(normalizeTitle('Tara'))
  })
})
