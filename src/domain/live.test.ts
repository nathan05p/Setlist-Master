import { describe, expect, it } from 'vitest'
import { liveSteps, placeIn } from './live'
import type { MomentItem, ProgramItem } from './model'
import { program, row, song } from './testData'

const songs = [
  song('s1', { title: 'Oceans', original_key: 'D', tempo: 66 }),
  song('s2', { title: 'Har', original_key: 'F', tempo: 70 }),
]
const moment = (id: string, title: string, over: Partial<MomentItem> = {}): MomentItem => ({
  id,
  kind: 'moment',
  title,
  durationSec: null,
  note: '',
  transitionAfter: '',
  ...over,
})
const withSermon = program('p', {
  items: [
    row('r1', 's1', { transitionAfter: 'țin D, fără pauză' }),
    moment('m1', 'Predică', { durationSec: 2100 }),
    row('r2', 's2', { transpose: 2, bpm: 80 }),
  ],
})
const stepsOf = (...items: ProgramItem[]) =>
  liveSteps(program('p', { items }), songs).steps

describe('liveSteps', () => {
  it('counts songs only and says what comes next', () => {
    const { steps, songCount } = liveSteps(withSermon, songs)
    expect(songCount).toBe(2)
    expect(steps.map((s) => (s.kind === 'song' ? s.order : s.kind))).toEqual([1, 'moment', 2])
    expect(steps[0].after).toBe('țin D, fără pauză → Predică (35 min)')
    expect(steps[0]).toMatchObject({ transition: 'țin D, fără pauză', following: 'Predică (35 min)' })
    expect(steps[1]).toMatchObject({ next: { song: { title: 'Har' } } })
    expect(steps[2].after).toBe('')
  })
  it('gives the next song as it is heard in this program', () =>
    expect(liveSteps(withSermon, songs).steps[1]).toMatchObject({ next: { key: 'G', bpm: 80 } }))
  it('names the next step also without a transition', () =>
    expect(stepsOf(row('r1', 's1', { transitionAfter: '  ' }), moment('m1', 'Rugăciune'), row('r2', 's2')).map((s) => s.after))
      .toEqual(['Rugăciune', 'Har', '']))
  it('says nothing after the last step, whatever is written there', () =>
    expect(stepsOf(row('r1', 's1', { transitionAfter: 'țin D' }))[0].after).toBe(''))
  it('looks past other moments for the song to prepare', () => {
    const steps = stepsOf(moment('m1', 'Predică'), moment('m2', 'Anunțuri'), row('r1', 's1'), moment('m3', 'Final'))
    expect(steps.map((s) => (s.kind === 'moment' ? (s.next?.song.title ?? null) : s.order))).toEqual(['Oceans', 'Oceans', 1, null])
  })
  it('leaves out a song that is no longer in the library', () => {
    const steps = stepsOf(row('r1', 's1'), row('gone', 'deleted'), row('r2', 's2'))
    expect(steps.map((s) => [s.itemId, s.after])).toEqual([['r1', 'Har'], ['r2', '']])
  })
  it('keeps the same song twice as two steps', () =>
    expect(stepsOf(row('a', 's1'), row('b', 's1', { transpose: 2 }))).toMatchObject([
      { itemId: 'a', order: 1, row: { key: 'D' } },
      { itemId: 'b', order: 2, row: { key: 'E' } },
    ]))
  it('has no steps in an empty program', () =>
    expect(liveSteps(program('p'), songs)).toEqual({ steps: [], songCount: 0 }))
})

describe('placeIn', () => {
  const steps = stepsOf(row('a', 's1'), row('b', 's2'), row('c', 's1'))
  it('starts at the first step', () => expect(placeIn(steps, null)).toBe(0))
  it('follows a row that was moved', () => expect(placeIn(steps, { itemId: 'c', index: 0 })).toBe(2))
  it('takes the nearest step when the row is gone', () => {
    expect(placeIn(steps, { itemId: 'gone', index: 1 })).toBe(1)
    expect(placeIn(steps, { itemId: 'gone', index: 3 })).toBe(2)
  })
  it('is -1 when nothing is left', () => expect(placeIn([], { itemId: 'a', index: 0 })).toBe(-1))
})
