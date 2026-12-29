import { sameChart } from '@/domain/chartMerge'
import { bringSong, type PlanItem } from '@/domain/importPlan'
import { semitonesBetween } from '@/domain/key'
import type { SongItem } from '@/domain/model'
import { lastTransposeOf, normalizeTitle, programsUsing } from '@/domain/program'
import type { ExtractedSongMeta } from '@/lib/ai/imageUtils'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import type { Song } from '@/types/database'
import { isExampleSong } from './exampleSongs'
import { giveKey } from './songKey'
import { newId, useProgramStore } from './useProgramStore'

/** The transposition the song was last used with */
export const lastStepsOf = (song: Song): number =>
  lastTransposeOf(useProgramStore.getState().programs, song.id) ?? song.transpose_steps ?? 0

/** How a song of a plan is looked for among the ones here */
export const planSearch = () => {
  const { programs } = useProgramStore.getState()
  return {
    isExample: isExampleSong,
    lastUsed: (song: Song) =>
      programsUsing(programs, song.id).reduce((last, p) => (p.updatedAt > last ? p.updatedAt : last), ''),
  }
}

/** A row that is not in a program yet. It starts in the key the song was last used in. */
export function newSongRow(song: Song): SongItem {
  return {
    id: newId(),
    kind: 'song',
    songId: song.id,
    transpose: lastStepsOf(song),
    bpm: null,
    note: '',
    transitionAfter: '',
  }
}

/**
 * The row in the key asked for. A key that no transposition leads to, like a minor one for a major
 * song, stays written on the row.
 */
export function rowInKey(row: SongItem, song: Song, key: string | undefined): SongItem {
  if (!key) return row
  const steps = semitonesBetween(song.original_key, key)
  return steps === null ? { ...row, keyHint: key } : { ...row, transpose: steps }
}

/** The row in the key the user chose. A song without a key takes it, however the row is moved. */
export function rowInChosenKey(row: SongItem, song: Song, key: string): SongItem {
  if (song.original_key || !key) return rowInKey(row, song, key)
  giveKey(song.id, key, row.transpose)
  return row
}

const songById = (id: string) => useLibraryStore.getState().songs.find((s) => s.id === id)!

/** The library song of an item from Planning Center, added to the library if it is not there */
export function songOfPlanItem(item: Omit<PlanItem, 'id' | 'itemType'>): Song {
  const { songs } = useLibraryStore.getState()
  const brought = bringSong({ id: '', itemType: 'song', ...item }, songs, {
    now: new Date().toISOString(),
    newId,
    ...planSearch(),
  })
  if (brought.songs !== songs) useLibraryStore.setState({ songs: brought.songs })
  return brought.song
}

/**
 * The library song for a chart the AI has read: the one with that title when it has no chart or the
 * same one, otherwise a new song. A chart already written is never replaced.
 */
export function addSongFromAi(meta: ExtractedSongMeta | null, chart: string): Song {
  const { songs, addSong, updateSong } = useLibraryStore.getState()
  const title = meta?.title || 'Piesă extrasă din poză'
  const read = {
    original_key: meta?.key || '',
    tempo: meta?.bpm || null,
    time_signature: meta?.meter || null,
  }
  const sameTitle = songs.filter((s) => normalizeTitle(s.title) === normalizeTitle(title))
  const known =
    sameTitle.find((s) => sameChart(s.chart, chart)) ?? sameTitle.find((s) => !s.chart.trim())
  if (!known) {
    const arrangement = sameTitle.length > 0 && { arrangement: 'Varianta citită de AI' }
    return songById(addSong(newSong({ title, ...read, chart, ...arrangement })))
  }
  if (!known.chart.trim() && chart.trim()) {
    updateSong(known.id, {
      chart,
      original_key: known.original_key || read.original_key,
      tempo: known.tempo ?? read.tempo,
      time_signature: known.time_signature ?? read.time_signature,
    })
  }
  return songById(known.id)
}
