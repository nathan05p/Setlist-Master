import { normalizeSteps, semitonesBetween } from '@/domain/key'
import { transposeKeyName } from '@/lib/chordEngine'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useProgramStore } from './useProgramStore'

/** A song in a row of a program, or on its own board when there is no row */
export interface KeyTarget {
  songId: string
  programId?: string
  itemId?: string
}

const songOf = ({ songId }: KeyTarget) =>
  useLibraryStore.getState().songs.find((s) => s.id === songId)

const rowOf = ({ programId, itemId }: KeyTarget) => {
  const program = useProgramStore.getState().programs.find((p) => p.id === programId)
  const item = program?.items.find((i) => i.id === itemId)
  return item?.kind === 'song' ? item : undefined
}

/** How many semitones the song is moved by, in its row or on its own board */
export const stepsOf = (target: KeyTarget): number =>
  rowOf(target)?.transpose ?? songOf(target)?.transpose_steps ?? 0

/** Changes only this row; without one, the song's own board. The original key stays as it is. */
export function transposeTo(target: KeyTarget, steps: number): void {
  const transpose = normalizeSteps(steps)
  if (rowOf(target)) {
    useProgramStore.getState().updateItem(target.programId!, target.itemId!, { transpose })
  } else {
    useLibraryStore.getState().updateSong(target.songId, { transpose_steps: transpose })
  }
}

/**
 * Gives a key to a song that had none. A song already moved by `steps` is heard in the chosen key,
 * so its original one is that many steps away and no chord changes.
 */
export function giveKey(songId: string, key: string, steps: number): void {
  useLibraryStore.getState().updateSong(songId, { original_key: transposeKeyName(key, -steps) })
}

/** Makes the song heard in `key`; a key of the other mode cannot be reached and changes nothing */
export function chooseKey(target: KeyTarget, key: string): void {
  const song = songOf(target)
  if (!song || !key) return
  if (!song.original_key) {
    giveKey(song.id, key, stepsOf(target))
    return
  }
  const steps = semitonesBetween(song.original_key, key)
  if (steps !== null) transposeTo(target, steps)
}
