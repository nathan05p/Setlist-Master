import { describe, expect, it } from 'vitest'
import { findSongs } from './songSearch'
import { program, row, song } from './testData'

const songs = [
  song('s1', { title: 'Vântul serii', original_key: 'D', chart: '[Verse 1]\n[D]Lampa ar[A]de sus\nPeste toata valea' }),
  song('s2', { title: 'Înalță-te, Țară', original_key: 'F#m', chart: 'Șapte stele' }),
  song('s3', { title: 'Alt cântec', original_key: '', arrangement: 'Varianta ţărănească', chart: 'Doar vantul' }),
]
const programs = [program('p1', { title: 'Seară de tineret', items: [row('r1', 's3')] })]
const ids = (query: string) => findSongs(songs, programs, query).map((s) => s.id)

describe('findSongs', () => {
  it('lists every song by title when nothing is asked', () => expect(ids('  ')).toEqual(['s3', 's2', 's1']))

  it.each([
    ['ȚARĂ', ['s2', 's3']],
    ['ţară', ['s2', 's3']],
    ['tara', ['s2', 's3']],
    ['şapte', ['s2']],
    ['sapte', ['s2']],
    ['inalta te', ['s2']],
  ])('%s is found whatever the case and the diacritics', (query, found) => expect(ids(query)).toEqual(found))

  it('reads the words of a chart without its chords', () => {
    expect(ids('lampa arde sus peste')).toEqual(['s1'])
    expect(ids('toată')).toEqual(['s1'])
  })

  it('puts titles before arrangements and charts', () => expect(ids('vantul')).toEqual(['s1', 's3']))

  it('finds a key only by its whole name', () => {
    expect(ids('f#m')).toEqual(['s2'])
    expect(ids('F#')).toEqual([])
    expect(ids('D')[0]).toBe('s1')
  })

  it('finds the songs of a program by its title', () => expect(ids('tineret')).toEqual(['s3']))
  it('finds nothing for words that are nowhere', () => expect(ids('xyz')).toEqual([]))
})
