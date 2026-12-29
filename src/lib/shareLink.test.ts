import { describe, expect, it } from 'vitest'
import { row, song } from '@/domain/testData'
import { program } from '@/domain/testData'
import { songsForProgram } from '@/domain/program'
import type { Song } from '@/types/database'
import { buildLiveProgram, createChordLabeler, keyRowsOf } from './boardSongs'
import { decodeShared, encodeShared, type SharedProgram } from './shareLink'
import { board, chord, place, rowsOf, songs, strip } from './testData'

/** Made by `encodeShared` of commit 4f6d90f: Oceans in D moved by 2, Har in F, and a note */
const LINK_V1 =
  'jdLNasJAFIbhWxm-biwccJJKimfXGkNWDbQuCuIixmkN1aQk06KVrLrvTbUXViY_atCAm1kEzsN5Z7LDJ9giaDDcj3WcxNHfNwgLMCzJUoLwAsZKaa2yHIQ8TV5z8HRXzgSRChPzOTYTuQXCm6FAmIMdh7AGY9AfgKAzsE2YpxvwVJKkGylpKGcFVZYfZnvIriHvHFQJQ3lszAircGtWbFabjJ8nIGzAkrAtz_fyzJtNlypclPUReAetNmZMWkJUVUL03GvTnyb6Kf5SYHtQNMuO_ODRPeadU79ko2WaLeorOUiWc066tS-i7vqjqy7tUG3u59Bt1Zjd2W0L4YeZED3vkuhGd0751q7eBdnDdnendT_vwh6Cyfj4Mcxf0ar7_UkipVEUs-If'

const share = (rows: ReturnType<typeof rowsOf>, layers: Parameters<typeof buildLiveProgram>[1], library: Song[] = songs): SharedProgram => ({
  title: 'Duminică',
  details: '10:00',
  program: buildLiveProgram('p', layers, rows, library),
  rows: keyRowsOf(rows),
  loose: { key: 'D', steps: 2 },
  songs: library,
  format: 'letters',
})
const labels = ({ program, songs, rows, loose }: SharedProgram, look: Partial<typeof board> = {}) => {
  const label = createChordLabeler(program.layers, {
    songs,
    rows,
    activeSongId: null,
    board: { ...board, boardKey: loose.key, boardTranspose: loose.steps, ...look },
  })
  return program.layers.filter((l) => l.type === 'CHORD').map(label)
}

const twoKeys = rowsOf(row('r1', 's1'), row('r2', 's1', { transpose: 2 }))
const sharedWithTwoKeys = share(twoKeys, [...place('s1', 'r1', { x: 0 }), ...place('s1', 'r2', { x: 2000 })])

describe('shared link', () => {
  it('shares both keys of a repeated song, and still opens old links', async () => {
    const back = await decodeShared(await encodeShared(sharedWithTwoKeys))
    expect(back.rows.map((r) => r.steps)).toEqual([0, 2])
    expect((await decodeShared(LINK_V1)).program.songs[0].title).toBe('Oceans')
  })

  it('reads the chords as the program does', async () => {
    const back = await decodeShared(await encodeShared(sharedWithTwoKeys))
    expect(labels(back)).toEqual(['D', 'A', 'E', 'B'])
    expect(labels(back)).toEqual(labels(sharedWithTwoKeys))
    expect(back.program.songs.map((s) => back.rows.find((r) => r.itemId === s.itemId)?.steps)).toEqual([0, 2])
  })

  it('keeps the keys when the second use of the song was never placed, or drawn before stage 1', async () => {
    for (const layers of [place('s1', 'r1'), strip([...place('s1', 'r1'), ...place('s1', 'r2', { x: 2000 })])]) {
      expect(labels(await decodeShared(await encodeShared(share(twoKeys, layers))))).toEqual(['D', 'A', 'E', 'B'])
    }
  })

  it('carries what is on the board or would be, and no note, moment or transition', async () => {
    const mine = { note: 'Fără tobe', transitionAfter: 'Țin acordul' }
    const library = songs.map((s) => ({ ...s, notes: 'Intru singur' }))
    const rows = songsForProgram(
      program('p', { items: [
        row('r1', 's1', mine),
        { id: 'm1', kind: 'moment', title: 'Predică', durationSec: 60, note: 'Ecran', transitionAfter: '' },
      ] }),
      library
    )
    for (const layers of [[], place('s1', 'r1')]) {
      const back = JSON.stringify(await decodeShared(await encodeShared(share(rows, layers, library))))
      expect(back).toContain(library[0].title)
      expect(back).toContain('"type":"CHORD"')
      expect(back).not.toMatch(/Fără tobe|Țin acordul|Intru singur|Predică|Ecran/)
    }
  })

  it('shows the chords of an old link as before', async () => {
    const back = await decodeShared(LINK_V1)
    expect(labels(back)).toEqual(['E', 'B/D#', 'F', 'Bb'])
    expect(back.rows.map((r) => r.steps)).toEqual([2, 0])
    expect(back).toMatchObject({ title: 'Duminică', details: '10:00', format: 'letters' })
  })

  it('reads chords outside any song in one key of the link, and the tied ones with their row', async () => {
    const own = (id: string, name: string, tie: object) => ({ ...chord(id, name), ...tie })
    const untitled = place('s1', 'r2', { x: 2000 }).filter((l) => !l.id.endsWith('-title'))
    const layers = [
      ...place('s1', 'r1'),
      ...untitled,
      own('c1', 'G', {}),
      own('c2', 'G', { songRef: 's1', programItemId: 'r2' }),
      own('c3', 'F', { songRef: 's2' }),
    ]
    const library = [songs[0], { ...songs[1], transpose_steps: 3 }]
    const shared = share(twoKeys, layers, library)
    const back = await decodeShared(await encodeShared(shared))
    expect(back.loose).toEqual({ key: 'D', steps: 2 })
    expect(labels(back).slice(0, 7)).toEqual(['D', 'A', 'E', 'B', 'A', 'A', 'Ab'])
    expect(labels(back)).toEqual(labels(shared))
  })

  it('gives an old link a fixed key for such chords, whoever opens it', async () => {
    expect((await decodeShared(LINK_V1)).loose).toEqual({ key: 'D', steps: 0 })
  })

  it('keeps the spelling of songs without a key, and of chords outside them', async () => {
    const flat = (l: ReturnType<typeof chord>, name: string) => ({ ...l, content: { ...l.content, chord: name } })
    const library = [{ ...songs[0], original_key: '' }, songs[1], song('s3', { title: 'Alta', original_key: '' })]
    const rows = songsForProgram(program('p', { items: [row('r1', 's1'), row('r2', 's1', { transpose: 5 })] }), library)
    const inFlats = [...place('s1', 'r1'), ...place('s1', 'r2', { x: 2000 })].map((l) => (l.type === 'CHORD' ? flat(l, 'Bb') : l))
    const layers = [
      ...inFlats,
      chord('c1', 'Bb'),
      { ...chord('c2', 'Bb'), songRef: 's3' },
      { ...chord('c3', 'A#', 5000, { shownAs: 'Eb', shownIn: '5' }), songRef: 's1', programItemId: 'r2' },
    ]
    const shared = { ...share(rows, layers, library), loose: { key: '', steps: 0 } }
    const back = await decodeShared(await encodeShared(shared))
    expect(back.loose).toEqual({ key: '', steps: 0 })
    for (const boardDisplayFormat of ['letters', 'nashville'] as never[]) {
      back.songs.forEach((s) => delete s.display_format)
      expect(labels(back, { boardDisplayFormat })).toEqual(['Bb', 'Bb', 'Eb', 'Eb', 'Bb', 'Bb', 'Eb'])
      expect(labels(back, { boardDisplayFormat })).toEqual(labels(shared, { boardDisplayFormat }))
    }
  })

  it('does not lend the key of an arrangement to the old drawing of a song without one', async () => {
    const library = [{ ...songs[0], original_key: '' }, songs[1], song('n1', { title: 'Oceans', original_key: 'G' })]
    const rows = songsForProgram(program('p', { items: [row('r1', 'n1')] }), library)
    const drawn = place('s1', 'r1').map((l) => (l.type === 'CHORD' ? { ...l, content: { ...l.content, chord: 'Bb' } } : l))
    const shared = share(rows, drawn, library)
    expect(labels(shared)).toEqual(['Bb', 'Bb'])
    expect(labels(await decodeShared(await encodeShared(shared)))).toEqual(['Bb', 'Bb'])
  })

  it('numbers a chord added to a row with its own arrangement as the program does', async () => {
    const library = [...songs, song('n1', { title: 'Oceans', original_key: 'G' })]
    const rows = songsForProgram(program('p', { items: [row('r1', 'n1')] }), library)
    const added = { ...chord('c1', 'G'), songRef: 'n1', programItemId: 'r1' }
    const shared = share(rows, [...place('s1', 'r1'), added], library)
    const back = await decodeShared(await encodeShared(shared))
    back.songs.forEach((s) => delete s.display_format)
    const numbers = { boardDisplayFormat: 'nashville' as never }
    expect(labels(shared, numbers).at(-1)).toBe('1')
    expect(labels(back, numbers)).toEqual(labels(shared, numbers))
  })

  it('numbers the chords as the program does, also in the old drawing of an arrangement', async () => {
    const library = [...songs, song('n1', { title: 'Oceans', original_key: 'G' })]
    const rows = songsForProgram(program('p', { items: [row('r1', 'n1'), row('r2', 's1')] }), library)
    const shared = share(rows, [...place('s1', 'r1'), ...place('s1', 'r2', { x: 2000 })], library)
    const numbers = { boardDisplayFormat: 'nashville' as never }
    const back = await decodeShared(await encodeShared(shared))
    back.songs.forEach((s) => delete s.display_format)
    expect(labels(back, numbers)).toEqual(labels(shared, numbers))
  })
})
