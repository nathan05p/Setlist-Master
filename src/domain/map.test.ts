import { describe, expect, it } from 'vitest'
import { arrange, CARD_SIZE, hubsOf, UNDATED, wiresOf } from './map'
import type { Program } from './model'

const program = (id: string, date: string | null, lastView: Program['lastView'] = 'fir'): Program => ({
  id,
  title: id,
  date,
  details: '',
  items: [],
  source: null,
  lastView,
  createdAt: '',
  updatedAt: '',
  lastOpenedAt: null,
})
const TODAY = '2026-12-30'

describe('hubsOf', () => {
  it('starts with this month and the next one, also over the new year', () => {
    expect(hubsOf([], [], [], TODAY).map((h) => h.id)).toEqual(['month:2026-12', 'month:2027-01'])
  })
  it('puts groups after what is ahead and the past last, newest first', () => {
    const programs = [program('a', '2026-09-01'), program('b', '2026-11-01'), program('c', null)]
    expect(hubsOf(programs, [{ id: 'g', title: 'Tabără' }], [], TODAY).map((h) => h.id)).toEqual([
      'month:2026-12', 'month:2027-01', 'g', UNDATED, 'month:2026-11', 'month:2026-09',
    ])
  })
  it('keeps a month that only a wire leads from', () => {
    expect(hubsOf([], [], [{ from: 'month:2026-05', to: 'x' }], TODAY).map((h) => h.id)).toContain('month:2026-05')
  })
})

describe('wiresOf', () => {
  it('draws the month of each program, and the wires made by hand once', () => {
    const programs = [program('a', '2026-12-06')]
    const links = [{ from: 'month:2027-01', to: 'a' }, { from: 'month:2026-12', to: 'a' }]
    expect(wiresOf(programs, hubsOf(programs, [], links, TODAY), links)).toEqual([
      { from: 'month:2026-12', to: 'a', isOwn: false },
      { from: 'month:2027-01', to: 'a', isOwn: true },
    ])
  })
  it('takes a program without a day out of the undated ones once it is linked', () => {
    const programs = [program('a', null)]
    const links = [{ from: 'month:2027-01', to: 'a' }]
    expect(wiresOf(programs, hubsOf(programs, [], links, TODAY), links)).toEqual([
      { from: 'month:2027-01', to: 'a', isOwn: true },
    ])
  })
  it('leaves out wires to what was deleted', () => {
    const links = [{ from: 'gone', to: 'a' }, { from: 'month:2026-12', to: 'gone' }]
    const programs = [program('a', '2026-12-06')]
    expect(wiresOf(programs, hubsOf(programs, [], links, TODAY), links)).toHaveLength(1)
  })
})

it('arranges the cards without any two of them touching', () => {
  const programs = Array.from({ length: 14 }, (_, i) =>
    program(`p${i}`, i % 5 ? `2026-1${i % 3}-0${(i % 9) + 1}` : null, i % 2 ? 'tabla' : 'fir')
  )
  const hubs = hubsOf(programs, [], [], TODAY)
  const places = arrange(programs, hubs, wiresOf(programs, hubs, []))
  expect(Object.keys(places)).toHaveLength(programs.length + hubs.length)
  for (const a of programs) {
    for (const b of programs) {
      if (a.id >= b.id) continue
      const [p, q] = [places[a.id], places[b.id]]
      const isApart =
        p.x + CARD_SIZE[a.lastView].width <= q.x || q.x + CARD_SIZE[b.lastView].width <= p.x ||
        p.y + CARD_SIZE[a.lastView].height <= q.y || q.y + CARD_SIZE[b.lastView].height <= p.y
      expect(isApart, `${a.id} ${b.id}`).toBe(true)
    }
  }
})
