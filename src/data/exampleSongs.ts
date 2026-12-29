import { newSong } from '@/store/useLibraryStore'
import type { Song } from '@/types/database'
import { AMAZING_GRACE } from './amazingGrace'

/** In the public domain, like Amazing Grace */
export const CE_VESTE_MINUNATA = {
  title: 'O, ce veste minunată',
  original_key: 'D',
  tempo: 96,
  time_signature: '4/4',
  notes: 'Colind tradițional',
  chart: `[Strofa 1]
[D]O, ce veste [A]minu[D]nată
[D]În Betleem [A]ni s-a[D]rată
[G]Astăzi [D]s-a născut
[G]Cel făr' [D]de-nceput
[A]Cum au spus pro[D]rocii`,
}

export type Example = typeof AMAZING_GRACE

// The last two say how the song was looked at, not what it is
const NOT_COMPARED = ['id', 'created_at', 'updated_at', 'display_format', 'transpose_steps']

export const isUnchanged = (song: Song, example: Example): boolean => {
  const added: Record<string, unknown> = newSong(example)
  return Object.entries(song).every(([field, value]) => NOT_COMPARED.includes(field) || value === added[field])
}

/** A song that came with the example, and that nobody has changed */
export const isExampleSong = (song: Song): boolean =>
  [AMAZING_GRACE, CE_VESTE_MINUNATA].some((example) => isUnchanged(song, example))
