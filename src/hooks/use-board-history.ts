import { useCallback } from 'react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'

/** Undo/redo for the board that is currently open. Never touches other boards. */
export function useBoardHistory() {
  const boardId = useWorkspaceStore(selectActiveBoardId)
  const canUndo = useCanvasStore((s) => (s.history[boardId]?.past.length ?? 0) > 0)
  const canRedo = useCanvasStore((s) => (s.history[boardId]?.future.length ?? 0) > 0)
  const undoBoard = useCanvasStore((s) => s.undo)
  const redoBoard = useCanvasStore((s) => s.redo)

  const undo = useCallback(() => undoBoard(boardId), [undoBoard, boardId])
  const redo = useCallback(() => redoBoard(boardId), [redoBoard, boardId])

  return { undo, redo, canUndo, canRedo }
}
