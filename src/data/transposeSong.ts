import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useProgramStore } from './useProgramStore'

/**
 * The chords on the board follow the song, the key in the song list follows the row.
 * Both move together, so that the list shows the key that is heard.
 */
export function transposeSong(songId: string, steps: number, itemId?: string): void {
  useLibraryStore.getState().updateSong(songId, { transpose_steps: steps })
  const { programs, updateItem } = useProgramStore.getState()
  const program = programs.find((p) => p.id === useWorkspaceStore.getState().currentProgramId)
  for (const item of program?.items ?? []) {
    if (item.kind !== 'song' || (item.songId !== songId && item.id !== itemId)) continue
    if (item.transpose !== steps) updateItem(program!.id, item.id, { transpose: steps })
  }
}
