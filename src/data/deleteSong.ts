import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { deleteBoardOf } from './deleteProgram'
import { dropDraft } from './studioDrafts'
import { useProgramStore } from './useProgramStore'

/** Removes a song from the library and from every program, and its own board with it. */
export function deleteSong(id: string): void {
  useLibraryStore.getState().removeSong(id)
  useProgramStore.getState().removeSongEverywhere(id)
  deleteBoardOf(id)
  dropDraft(id)
  const { currentSongId, setCurrentSongId } = useWorkspaceStore.getState()
  if (currentSongId === id) setCurrentSongId(null)
}
