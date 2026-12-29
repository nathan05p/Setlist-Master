import { describe, expect, it } from 'vitest'
import { pairDrawnSongs } from './pairing'

describe('pairDrawnSongs', () => {
  it('prefers the exact row, then pairs one to one by song or title', () => {
    const { byItem, extras } = pairDrawnSongs(
      [{ key: 'k1', title: 'Oceans', songId: 's1' }, { key: 'k2', title: 'Oceans', songId: 's1', programItemId: 'r1' },
       { key: 'k3', title: 'Har' }, { key: 'k4', title: 'Altă piesă' }],
      [{ itemId: 'r1', songId: 's1', title: 'Oceans' }, { itemId: 'r2', songId: 's1', title: 'Oceans' },
       { itemId: 'r3', songId: 's9', title: 'har' }])
    expect([...byItem].map(([id, d]) => [id, d.key])).toEqual([['r1', 'k2'], ['r2', 'k1'], ['r3', 'k3']])
    expect(extras.map((d) => d.key)).toEqual(['k4'])
  })
  it('leaves a row unpaired and reuses a drawing whose row is gone', () => {
    const { byItem, extras } = pairDrawnSongs(
      [{ key: 'k1', title: 'Ţie  Doamne', programItemId: 'deleted' }],
      [{ itemId: 'r1', title: 'ție doamne' }, { itemId: 'r2', title: 'ție doamne' }])
    expect([...byItem].map(([id, d]) => [id, d.key])).toEqual([['r1', 'k1']])
    expect(extras).toEqual([])
  })
  it('pairs by song alone when the titles differ', () => {
    const { byItem, extras } = pairDrawnSongs(
      [{ key: 'k1', title: 'Oceans (live)', songId: 's1' }], [{ itemId: 'r1', songId: 's1', title: 'Oceans' }])
    expect(byItem.get('r1')?.key).toBe('k1')
    expect(extras).toEqual([])
  })
  it('gives each of two songs with the same title its own drawing, whatever the order', () => {
    const { byItem } = pairDrawnSongs(
      [{ key: 'kb', title: 'Har', songId: 'b' }, { key: 'ka', title: 'Har', songId: 'a' }],
      [{ itemId: 'r1', songId: 'a', title: 'Har' }, { itemId: 'r2', songId: 'b', title: 'Har' }])
    expect([...byItem].map(([id, d]) => [id, d.key]).sort()).toEqual([['r1', 'ka'], ['r2', 'kb']])
  })
  it('does not hand a second drawing of one row to another row', () => {
    const { byItem, extras } = pairDrawnSongs(
      [{ key: 'k1', title: 'Har', songId: 'a', programItemId: 'r1' }, { key: 'k2', title: 'Har', songId: 'a', programItemId: 'r1' }],
      [{ itemId: 'r1', songId: 'a', title: 'Har' }, { itemId: 'r2', songId: 'a', title: 'Har' }])
    expect([...byItem].map(([id, d]) => [id, d.key])).toEqual([['r1', 'k1']])
    expect(extras.map((d) => d.key)).toEqual(['k2'])
  })
})
