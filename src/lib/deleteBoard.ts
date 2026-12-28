import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'

/** Removes a board or a setlist together with everything drawn on it. */
export function deleteBoard(id: string) {
  const library = useLibraryStore.getState()
  if (library.boards.some((b) => b.id === id)) library.removeBoard(id)
  else library.removeSetlist(id)

  useBoardSetlistStore.getState().clearBoard(id)
  useCanvasStore.setState((s) => {
    const history = { ...s.history }
    delete history[id]
    return { layers: s.layers.filter((l) => l.song_id !== id), history }
  })

  const { currentBoardId, currentSetlistId, setCurrentBoardId, setCurrentSetlistId } =
    useWorkspaceStore.getState()
  if (currentBoardId === id) setCurrentBoardId(null)
  if (currentSetlistId === id) {
    const next = useLibraryStore.getState().folders.flatMap((f) => f.setlists || [])[0]
    setCurrentSetlistId(next?.id ?? null)
  }
}
