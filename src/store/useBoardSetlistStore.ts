import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import type { SongSection } from '@/types/database'

export interface BoardSetlistItem {
  id: string
  title: string
  songKey: string
  bpm: number | null
  meter: string
  note?: string
  pcoSongId?: string
  arrangementId?: string
  librarySongId?: string
  lyrics?: string
  chordChart?: string
  structure?: SongSection[] | null
}

export interface BoardSetlistWidgetState {
  items: BoardSetlistItem[]
  visible: boolean
  collapsed: boolean
  locked: boolean
  position: { x: number; y: number }
  activeItemId: string | null
  sourceLabel?: string
}

export const DEFAULT_BOARD_SETLIST: BoardSetlistWidgetState = {
  items: [],
  visible: false,
  collapsed: false,
  locked: false,
  position: { x: 24, y: 84 },
  activeItemId: null,
}

interface BoardSetlistStore {
  byBoard: Record<string, BoardSetlistWidgetState>

  getBoardState: (boardId: string) => BoardSetlistWidgetState
  setBoardItems: (
    boardId: string,
    items: Omit<BoardSetlistItem, 'id'>[],
    sourceLabel?: string
  ) => void
  addItem: (boardId: string, item: Omit<BoardSetlistItem, 'id'>) => void
  updateItem: (boardId: string, itemId: string, partial: Partial<BoardSetlistItem>) => void
  removeItem: (boardId: string, itemId: string) => void
  reorderItems: (boardId: string, fromIdx: number, toIdx: number) => void
  setActiveItem: (boardId: string, itemId: string | null) => void
  setPosition: (boardId: string, x: number, y: number) => void
  setVisible: (boardId: string, visible: boolean) => void
  toggleVisible: (boardId: string) => void
  toggleCollapsed: (boardId: string) => void
  toggleLocked: (boardId: string) => void
  clearBoard: (boardId: string) => void
}

const uid = () => Math.random().toString(36).substring(2, 11)

const ensure = (
  byBoard: Record<string, BoardSetlistWidgetState>,
  boardId: string
): BoardSetlistWidgetState => byBoard[boardId] || { ...DEFAULT_BOARD_SETLIST }

export const useBoardSetlistStore = create<BoardSetlistStore>()(
  persist(
    (set, get) => ({
      byBoard: {},

      getBoardState: (boardId) => ensure(get().byBoard, boardId),

      setBoardItems: (boardId, rawItems, sourceLabel) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          const items: BoardSetlistItem[] = rawItems.map((it) => ({
            ...it,
            id: uid(),
          }))
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                items,
                visible: true,
                collapsed: false,
                activeItemId: items[0]?.id || null,
                sourceLabel,
              },
            },
          }
        }),

      addItem: (boardId, item) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          const nextItem: BoardSetlistItem = { ...item, id: uid() }
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                visible: true,
                items: [...cur.items, nextItem],
                activeItemId: cur.activeItemId || nextItem.id,
              },
            },
          }
        }),

      updateItem: (boardId, itemId, partial) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                items: cur.items.map((it) =>
                  it.id === itemId ? { ...it, ...partial } : it
                ),
              },
            },
          }
        }),

      removeItem: (boardId, itemId) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          const nextItems = cur.items.filter((it) => it.id !== itemId)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                items: nextItems,
                activeItemId:
                  cur.activeItemId === itemId ? nextItems[0]?.id || null : cur.activeItemId,
              },
            },
          }
        }),

      reorderItems: (boardId, fromIdx, toIdx) =>
        set((state) => {
          const cur = ensure(state.byBoard, boardId)
          if (
            fromIdx === toIdx ||
            fromIdx < 0 ||
            toIdx < 0 ||
            fromIdx >= cur.items.length ||
            toIdx >= cur.items.length
          ) {
            return state
          }
          const copy = [...cur.items]
          const [moved] = copy.splice(fromIdx, 1)
          copy.splice(toIdx, 0, moved)
          return {
            byBoard: {
              ...state.byBoard,
              [boardId]: {
                ...cur,
                items: copy,
              },
            },
          }
        }),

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
      name: 'setlist-board-order-v1',
      storage: createSafeStorage(),
    }
  )
)
