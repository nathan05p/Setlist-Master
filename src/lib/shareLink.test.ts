import { describe, expect, it } from 'vitest'
import { row, song } from '@/domain/testData'
import { program } from '@/domain/testData'
import { songsForProgram } from '@/domain/program'
import type { Song } from '@/types/database'
import { buildLiveProgram, createChordLabeler, keyRowsOf } from './boardSongs'
import { decodeShared, encodeShared, type SharedProgram } from './shareLink'
import { board, place, rowsOf, songs, strip } from './testData'

/** Made by `encodeShared` of commit 4f6d90f: Oceans in D moved by 2, Har in F, and a note */
const LINK_V1 =
  'jdLNasJAFIbhWxm-biwccJJKimfXGkNWDbQuCuIixmkN1aQk06KVrLrvTbUXViY_atCAm1kEzsN5Z7LDJ9giaDDcj3WcxNHfNwgLMCzJUoLwAsZKaa2yHIQ8TV5z8HRXzgSRChPzOTYTuQXCm6FAmIMdh7AGY9AfgKAzsE2YpxvwVJKkGylpKGcFVZYfZnvIriHvHFQJQ3lszAircGtWbFabjJ8nIGzAkrAtz_fyzJtNlypclPUReAetNmZMWkJUVUL03GvTnyb6Kf5SYHtQNMuO_ODRPeadU79ko2WaLeorOUiWc066tS-i7vqjqy7tUG3u59Bt1Zjd2W0L4YeZED3vkuhGd0751q7eBdnDdnendT_vwh6Cyfj4Mcxf0ar7_UkipVEUs-If'

const share = (rows: ReturnType<typeof rowsOf>, layers: Parameters<typeof buildLiveProgram>[1], library: Song[] = songs): SharedProgram => ({
  title: 'Duminică',
  details: '10:00',
  program: buildLiveProgram('p', layers, rows, library),
  rows: keyRowsOf(rows),
  songs: library,
  format: 'letters',
})
const labels = ({ program, songs, rows }: SharedProgram, look: Partial<typeof board> = {}) => {
  const label = createChordLabeler(program.layers, { songs, rows, activeSongId: null, board: { ...board, ...look } })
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

  it('shows the chords of an old link as before', async () => {
    const back = await decodeShared(LINK_V1)
    expect(labels(back)).toEqual(['E', 'B/D#', 'F', 'Bb'])
    expect(back.rows.map((r) => r.steps)).toEqual([2, 0])
    expect(back).toMatchObject({ title: 'Duminică', details: '10:00', format: 'letters' })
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
