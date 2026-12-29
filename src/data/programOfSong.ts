import { programsUsing } from '@/domain/program'
import { buildBoardSongDropLayers } from '@/lib/smartChords'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import type { Song } from '@/types/database'
import { newSongRow } from './songRows'
import { useProgramStore } from './useProgramStore'

/** The program this song belongs to; a song without one gets a program of its own, placed on its board. */
export function programOfSong(song: Song): string {
  useWorkspaceStore.getState().setCurrentSongId(song.id)
  const { programs, createProgram } = useProgramStore.getState()
  const [using] = programsUsing(programs, song.id)
  if (using) return using.id

  const { layers, addLayers } = useCanvasStore.getState()
  const drawn = programs.find(
    (p) =>
      p.title === song.title && layers.some((l) => l.song_id === p.id && l.songRef === song.id)
  )
  if (drawn) return drawn.id

  const row = newSongRow(song)
  const programId = createProgram({ title: song.title, items: [row] })
  addLayers(
    buildBoardSongDropLayers(
      {
        title: song.title,
        songKey: song.original_key,
        bpm: song.tempo,
        meter: song.time_signature,
        chordChart: song.chart,
        librarySongId: song.id,
        itemId: row.id,
      },
      programId,
      120,
      120,
      1
    )
  )
  return programId
}
