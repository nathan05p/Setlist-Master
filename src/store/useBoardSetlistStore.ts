import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage, isRaw } from '@/lib/safeStorage'
import { BOARD_WIDGET_KEY } from '@/lib/storageKeys'

/** How the song list looks on one board. The songs themselves are the rows of the program. */
export interface BoardSetlistWidgetState {
  visible: boolean
  collapsed: boolean
  locked: boolean
  position: { x: number; y: number }
  activeItemId: string | null
  sourceLabel?: string
}

export const DEFAULT_BOARD_SETLIST: BoardSetlistWidgetState = {
  visible: false,
  collapsed: false,
  locked: false,
  position: { x: 24, y: 84 },
  activeItemId: null,
}

interface BoardSetlistStore {
  byBoard: Record<string, BoardSetlistWidgetState>

  setActiveItem: (boardId: string, itemId: string | null) => void
  setPosition: (boardId: string, x: number, y: number) => void
  setVisible: (boardId: string, visible: boolean) => void
  toggleVisible: (boardId: string) => void
  toggleCollapsed: (boardId: string) => void
  toggleLocked: (boardId: string) => void
  clearBoard: (boardId: string) => void
}

const ensure = (
  byBoard: Record<string, BoardSetlistWidgetState>,
  boardId: string
): BoardSetlistWidgetState => byBoard[boardId] || { ...DEFAULT_BOARD_SETLIST }

export const useBoardSetlistStore = create<BoardSetlistStore>()(
  persist(
    (set) => ({
      byBoard: {},

      setActiveItem: (boardId, itemId) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                activeItemId: itemId,
              },
            },
          }
        }),

      setPosition: (boardId, x, y) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                position: { x, y },
              },
            },
          }
        }),

      setVisible: (boardId, visible) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: { ...cur, visible },
            },
          }
        }),

      toggleVisible: (boardId) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: { ...cur, visible: !cur.visible },
            },
          }
        }),

      toggleCollapsed: (boardId) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: { ...cur, collapsed: !cur.collapsed },
            },
          }
        }),

      toggleLocked: (boardId) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: { ...cur, locked: !cur.locked },
            },
          }
        }),

      clearBoard: (boardId) =>
        set((state) => {
          const next = { ...state.byBoard }
          delete next[boardId]
          return { byBoard: next }
        }),
    }),
    {
      name: BOARD_WIDGET_KEY,
      storage: createSafeStorage(),
      // Read back by bootData, once the old data has been moved here
      skipHydration: true,
      partialize: ({ byBoard }) => ({ byBoard }),
      // Holds no content, so damage here only means that the lists look new again
      merge: (saved, current) => {
        const { byBoard } = isRaw(saved) ? saved : {}
        return isRaw(byBoard) ? { ...current, byBoard: byBoard as typeof current.byBoard } : current
      },
    }
  )
)
