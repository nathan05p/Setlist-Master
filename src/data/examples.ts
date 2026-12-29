import type { Program } from '@/domain/model'
import { programsUsing } from '@/domain/program'
import { songsWithRecordings } from '@/lib/audio/audioStorage'
import { useCanvasStore } from '@/store/useCanvasStore'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import type { Song } from '@/types/database'
import { AMAZING_GRACE } from './amazingGrace'
import { CE_VESTE_MINUNATA, isExampleSong, isUnchanged, type Example } from './exampleSongs'
import { newSongRow } from './songRows'
import { newId, useProgramStore } from './useProgramStore'

const EXAMPLE_TITLE = 'Exemplu: program de duminică'

function songFor(example: Example): Song {
  const { songs, addSong } = useLibraryStore.getState()
  const id = songs.find((s) => isUnchanged(s, example))?.id ?? addSong(newSong(example))
  return useLibraryStore.getState().songs.find((s) => s.id === id)!
}

/** Adds the example program with its songs. Returns the id of the program. */
export function addExample(): string {
  return useProgramStore.getState().createProgram({
    title: EXAMPLE_TITLE,
    items: [
      newSongRow(songFor(AMAZING_GRACE)),
      { id: newId(), kind: 'moment', title: 'Predică', durationSec: 2100, note: '', transitionAfter: '' },
      newSongRow(songFor(CE_VESTE_MINUNATA)),
    ],
  })
}

/**
 * The songs that came with the example and may leave with it: nobody has changed them or tied a
 * recording to them, and no other program or board has them. Empty for any other program, for an
 * example given another title, and when the recordings cannot be read.
 */
export async function exampleSongsOf(program: Program): Promise<Song[]> {
  if (program.title !== EXAMPLE_TITLE) return []
  const recorded = await songsWithRecordings().catch(() => null)
  if (!recorded) return []
  const { programs } = useProgramStore.getState()
  const { layers } = useCanvasStore.getState()
  return useLibraryStore.getState().songs.filter(
    (song) =>
      isExampleSong(song) &&
      !recorded.has(song.id) &&
      programsUsing(programs, song.id).every((p) => p.id === program.id) &&
      !layers.some((l) => l.song_id !== program.id && (l.song_id === song.id || l.songRef === song.id))
  )
}
