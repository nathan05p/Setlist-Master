import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useProgramStore } from './useProgramStore'

/** Everything drawn on a board, its history and how its song list looks */
export function deleteBoardOf(id: string): void {
  useBoardSetlistStore.getState().clearBoard(id)
  useCanvasStore.setState((s) => {
    const history = { ...s.history }
    delete history[id]
    return { layers: s.layers.filter((l) => l.song_id !== id), history }
  })
}

/** Removes a program together with its board. Its songs stay in the library. */
export function deleteProgram(id: string): void {
  useProgramStore.getState().removeProgram(id)
  deleteBoardOf(id)
  const { currentProgramId, setCurrentProgramId } = useWorkspaceStore.getState()
  if (currentProgramId === id) setCurrentProgramId(null)
}
