import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CanvasLayer } from '@/types/canvas'
import { createSafeStorage, isRaw, type SavedValue } from '@/lib/safeStorage'
import { CANVAS_KEY } from '@/lib/storageKeys'
import type { SetlistLayoutDirection, SetlistSongLayoutItem } from '@/lib/smartChords'

export interface PlacingSetlistPayload {
  setlistName: string
  songs: SetlistSongLayoutItem[]
  direction: SetlistLayoutDirection
  includeFrames: boolean
  includeConnectors: boolean
}

export interface DraggingSongPreview {
  source: 'setlist' | 'library'
  title: string
  songKey?: string | null
  bpm?: number | null
  meter?: string | null
  chordChart?: string | null
  pcoSongId?: string
  librarySongId?: string
  boardId?: string
  itemId?: string
}

export type ToolType =
  | 'pointer'
  | 'hand'
  | 'text'
  | 'pencil'
  | 'eraser'
  | 'square'
  | 'chord'
  | 'note'
  | 'highlighter'
  | 'shape-rect'
  | 'shape-ellipse'
  | 'shape-arrow'
  | 'chord-stamp'
  | 'lyric-block'

export type BackgroundStyle = 'dot-grid' | 'minimal' | 'dark' | 'blueprint'

export interface DockConfig {
  /** Normalized or pixel position; null means default centered bottom */
  x: number | null
  y: number | null
  orientation: 'horizontal' | 'vertical'
  edge: 'bottom' | 'top' | 'left' | 'right' | 'free'
  locked: boolean
  compact: boolean
}

/** Undo/redo stacks for a single board. Snapshots only ever contain that board's layers. */
export interface BoardHistory {
  past: CanvasLayer[][]
  future: CanvasLayer[][]
}

interface CanvasState {
  layers: CanvasLayer[]
  history: Record<string, BoardHistory>
  selectedLayerIds: string[]
  recentlyAddedIds: string[]
  stageScale: number
  stagePosition: { x: number; y: number }
  currentTool: ToolType
  pencilSize: number
  pencilColor: string
  activeChordStamp: string
  canvasFormat: { textAlign: 'left' | 'center' | 'right'; lineSpacing: number }
  placingLyrics: { text: string; songId: string; title: string; splitSections?: boolean } | null
  placingChords: string[] | null
  placingSetlist: PlacingSetlistPayload | null
  draggingSong: DraggingSongPreview | null
  gridSnap: boolean
  backgroundStyle: BackgroundStyle
  dockConfig: DockConfig

  // Board-level fallback musical settings (used when no specific song is targeted)
  boardKey: string
  boardTranspose: number
  boardDisplayFormat: 'letters' | 'nashville' | 'solfege'

  // Actions
  setLayers: (layers: CanvasLayer[]) => void
  addLayer: (layer: CanvasLayer) => void
  addLayers: (newLayers: CanvasLayer[]) => void
  updateLayer: (id: string, attrs: Partial<CanvasLayer>, skipHistory?: boolean) => void
  /** Apply several edits as one undo step */
  updateLayers: (updates: { id: string; attrs: Partial<CanvasLayer> }[]) => void
  /** Store a snapshot for `boardId`; pass `snapshot` when the edit has already been applied */
  pushHistory: (boardId: string, snapshot?: CanvasLayer[]) => void
  removeLayer: (id: string) => void
  removeLayers: (ids: string[]) => void
  /** Puts new layers where the removed ones were, as one undo step */
  replaceLayers: (removeIds: string[], add: CanvasLayer[]) => void
  duplicateLayers: (ids: string[]) => void
  reorderLayer: (id: string, direction: 'up' | 'down') => void
  selectLayers: (ids: string[]) => void
  clearRecentlyAdded: (ids: string[]) => void
  setStageConfig: (config: { scale?: number; position?: { x: number; y: number } }) => void
  resetView: () => void
  setCurrentTool: (tool: ToolType) => void
  setPencilSize: (size: number) => void
  setPencilColor: (color: string) => void
  setActiveChordStamp: (chord: string) => void
  setCanvasFormat: (format: Partial<{ textAlign: 'left' | 'center' | 'right'; lineSpacing: number }>) => void
  setGridSnap: (enabled: boolean) => void
  setBackgroundStyle: (style: BackgroundStyle) => void
  setDockConfig: (config: Partial<DockConfig>) => void
  resetDockPosition: () => void
  setBoardMusicSettings: (settings: Partial<{ boardKey: string; boardTranspose: number; boardDisplayFormat: 'letters' | 'nashville' | 'solfege' }>) => void
  undo: (boardId: string) => void
  redo: (boardId: string) => void
  setPlacingLyrics: (lyrics: { text: string; songId: string; title: string; splitSections?: boolean } | null) => void
  setPlacingChords: (chords: string[] | null) => void
  setPlacingSetlist: (payload: PlacingSetlistPayload | null) => void
  updatePlacingSetlist: (partial: Partial<PlacingSetlistPayload>) => void
  setDraggingSong: (song: DraggingSongPreview | null) => void
  groupLayers: (ids: string[]) => void
  ungroupLayers: (ids: string[]) => void
}

const HISTORY_LIMIT = 50
const EMPTY_HISTORY: BoardHistory = { past: [], future: [] }

const pushToPast = (snapshot: CanvasLayer[], past: CanvasLayer[][]) =>
  [...past, snapshot].slice(-HISTORY_LIMIT)

const boardLayersOf = (layers: CanvasLayer[], boardId: string) =>
  layers.filter((l) => l.song_id === boardId)

/** Records the current content of every board touched by an edit, leaving the others alone. */
const recordHistory = (
  state: Pick<CanvasState, 'layers' | 'history'>,
  boardIds: Iterable<string>
): Record<string, BoardHistory> => {
  const history = { ...state.history }
  for (const boardId of new Set(boardIds)) {
    const current = history[boardId] || EMPTY_HISTORY
    history[boardId] = {
      past: pushToPast(boardLayersOf(state.layers, boardId), current.past),
      future: [],
    }
  }
  return history
}

const boardIdsOf = (layers: CanvasLayer[], ids: string[]) =>
  layers.filter((l) => ids.includes(l.id)).map((l) => l.song_id)

const CANVAS_VERSION = 3

/** Whether these boards can be shown; `persist` itself drops other versions without a word */
export const isSavedCanvas = ({ state, version }: SavedValue): boolean =>
  (typeof version !== 'number' || version === CANVAS_VERSION) &&
  Array.isArray(state.layers) &&
  state.layers.every(isRaw)

/** The boards just read, with the work under way in this window; drops what refers to older ones. */
function mergeSaved(saved: unknown, current: CanvasState): CanvasState {
  if (!saved) return current
  const next = { ...current, ...(saved as Partial<CanvasState>) }
  const present = new Set(next.layers.map((l) => l.id))
  // The same list when nothing is gone, so that it does not count as a new selection
  const known = (ids: string[]) =>
    ids.every((id) => present.has(id)) ? ids : ids.filter((id) => present.has(id))
  const contentOf = (layers: CanvasLayer[], boardId: string) =>
    JSON.stringify(boardLayersOf(layers, boardId))
  return {
    ...next,
    selectedLayerIds: known(current.selectedLayerIds),
    recentlyAddedIds: known(current.recentlyAddedIds),
    // Undo puts back a whole board, which would erase what another window changed on it
    history: Object.fromEntries(
      Object.entries(current.history).filter(
        ([id]) => contentOf(current.layers, id) === contentOf(next.layers, id)
      )
    ),
  }
}

const defaultDockConfig: DockConfig = {
  x: null,
  y: null,
  orientation: 'horizontal',
  edge: 'bottom',
  locked: false,
  compact: false,
}

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set) => ({
      layers: [],
      history: {},
      selectedLayerIds: [],
      recentlyAddedIds: [],
      stageScale: 1,
      stagePosition: { x: 0, y: 0 },
      currentTool: 'pointer',
      pencilSize: 3,
      pencilColor: '#1F1F1D',
      activeChordStamp: 'C',
      canvasFormat: { textAlign: 'left', lineSpacing: 1.65 },
      placingLyrics: null,
      placingChords: null,
      placingSetlist: null,
      draggingSong: null,
      gridSnap: false,
      backgroundStyle: 'dot-grid',
      dockConfig: defaultDockConfig,
      boardKey: 'G',
      boardTranspose: 0,
      boardDisplayFormat: 'letters',

      setLayers: (layers) =>
        set((state) => ({
          layers,
          history: recordHistory(
            state,
            [...state.layers, ...layers].map((l) => l.song_id)
          ),
        })),

      addLayer: (layer) =>
        set((state) => ({
          layers: [...state.layers, layer],
          recentlyAddedIds: [...state.recentlyAddedIds, layer.id],
          history: recordHistory(state, [layer.song_id]),
        })),

      addLayers: (newLayers) =>
        set((state) => ({
          layers: [...state.layers, ...newLayers],
          recentlyAddedIds: [...state.recentlyAddedIds, ...newLayers.map((l) => l.id)],
          history: recordHistory(state, newLayers.map((l) => l.song_id)),
        })),

      updateLayer: (id, attrs, skipHistory = false) =>
        set((state) => {
          const newLayers = state.layers.map((layer) =>
            layer.id === id ? { ...layer, ...attrs } : layer
          )
          return skipHistory
            ? { layers: newLayers }
            : { layers: newLayers, history: recordHistory(state, boardIdsOf(state.layers, [id])) }
        }),

      updateLayers: (updates) =>
        set((state) => {
          if (updates.length === 0) return state
          const byId = new Map(updates.map((u) => [u.id, u.attrs]))
          return {
            layers: state.layers.map((l) => (byId.has(l.id) ? { ...l, ...byId.get(l.id) } : l)),
            history: recordHistory(state, boardIdsOf(state.layers, [...byId.keys()])),
          }
        }),

      pushHistory: (boardId, snapshot) =>
        set((state) => {
          const current = state.history[boardId] || EMPTY_HISTORY
          return {
            history: {
              ...state.history,
              [boardId]: {
                past: pushToPast(snapshot ?? boardLayersOf(state.layers, boardId), current.past),
                future: [],
              },
            },
          }
        }),

      removeLayer: (id) =>
        set((state) => ({
          layers: state.layers.filter((layer) => layer.id !== id),
          selectedLayerIds: state.selectedLayerIds.filter((sId) => sId !== id),
          history: recordHistory(state, boardIdsOf(state.layers, [id])),
        })),

      removeLayers: (ids) =>
        set((state) => ({
          layers: state.layers.filter((layer) => !ids.includes(layer.id)),
          selectedLayerIds: state.selectedLayerIds.filter((sId) => !ids.includes(sId)),
          history: recordHistory(state, boardIdsOf(state.layers, ids)),
        })),

      replaceLayers: (removeIds, add) =>
        set((state) => {
          const gone = new Set(removeIds)
          const first = state.layers.findIndex((l) => gone.has(l.id))
          const at = first === -1 ? state.layers.length : first
          return {
            layers: [
              ...state.layers.slice(0, at),
              ...add,
              ...state.layers.slice(at).filter((l) => !gone.has(l.id)),
            ],
            selectedLayerIds: state.selectedLayerIds.filter((id) => !gone.has(id)),
            history: recordHistory(state, [
              ...boardIdsOf(state.layers, removeIds),
              ...add.map((l) => l.song_id),
            ]),
          }
        }),

      duplicateLayers: (ids) =>
        set((state) => {
          const originals = state.layers.filter((l) => ids.includes(l.id))
          if (originals.length === 0) return state
          // A copied song is a drawing of its own; a copied chord still belongs to the same row
          const copiedRows = new Set(
            originals
              .filter((l) => l.type === 'TEXT' && (l.content?.fontSize || 0) >= 20)
              .map((l) => l.programItemId)
          )
          const clones = originals.map((l, idx) => ({
            ...l,
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${idx}`,
            x: l.x + 28,
            y: l.y + 28,
            groupId: undefined,
            placementId: undefined,
            programItemId:
              l.type === 'CHORD' && !copiedRows.has(l.programItemId) ? l.programItemId : undefined,
            chartStamp: undefined,
            z_index: state.layers.length + idx + 1,
          }))
          return {
            layers: [...state.layers, ...clones],
            selectedLayerIds: clones.map((c) => c.id),
            recentlyAddedIds: [...state.recentlyAddedIds, ...clones.map((c) => c.id)],
            history: recordHistory(state, clones.map((c) => c.song_id)),
          }
        }),

      reorderLayer: (id, direction) =>
        set((state) => {
          const target = state.layers.find((l) => l.id === id)
          if (!target) return state
          // Only move past neighbours on the same board; other boards share this array
          const board = boardLayersOf(state.layers, target.song_id)
          const idx = board.indexOf(target)
          const targetIdx = direction === 'up' ? idx + 1 : idx - 1
          if (targetIdx < 0 || targetIdx >= board.length) return state
          board.splice(idx, 1)
          board.splice(targetIdx, 0, target)
          return {
            layers: [
              ...state.layers.filter((l) => l.song_id !== target.song_id),
              ...board.map((l, i) => ({ ...l, z_index: i })),
            ],
            history: recordHistory(state, [target.song_id]),
          }
        }),

      selectLayers: (ids) => set({ selectedLayerIds: ids }),

      clearRecentlyAdded: (ids) =>
        set((state) => ({
          recentlyAddedIds: state.recentlyAddedIds.filter((id) => !ids.includes(id)),
        })),

      setStageConfig: (config) =>
        set((state) => ({
          stageScale: config.scale !== undefined ? Math.min(3, Math.max(0.25, config.scale)) : state.stageScale,
          stagePosition: config.position ?? state.stagePosition,
        })),

      resetView: () => set({ stageScale: 1, stagePosition: { x: 0, y: 0 } }),

      setCurrentTool: (tool) => set({ currentTool: tool }),

      setPencilSize: (size) => set({ pencilSize: size }),

      setPencilColor: (color) => set({ pencilColor: color }),

      setActiveChordStamp: (chord) => set({ activeChordStamp: chord }),

      setCanvasFormat: (format) =>
        set((state) => ({
          canvasFormat: { ...state.canvasFormat, ...format },
        })),

      setGridSnap: (enabled) => set({ gridSnap: enabled }),

      setBackgroundStyle: (style) => set({ backgroundStyle: style }),

      setDockConfig: (config) =>
        set((state) => ({
          dockConfig: { ...state.dockConfig, ...config },
        })),

      resetDockPosition: () =>
        set((state) => ({
          dockConfig: { ...defaultDockConfig, locked: state.dockConfig.locked, compact: state.dockConfig.compact },
        })),

      setBoardMusicSettings: (settings) =>
        set((state) => ({
          boardKey: settings.boardKey ?? state.boardKey,
          boardTranspose: settings.boardTranspose ?? state.boardTranspose,
          boardDisplayFormat: settings.boardDisplayFormat ?? state.boardDisplayFormat,
        })),

      undo: (boardId) =>
        set((state) => {
          const current = state.history[boardId]
          if (!current || current.past.length === 0) return state
          return {
            layers: [
              ...state.layers.filter((l) => l.song_id !== boardId),
              ...current.past[current.past.length - 1],
            ],
            history: {
              ...state.history,
              [boardId]: {
                past: current.past.slice(0, -1),
                future: [boardLayersOf(state.layers, boardId), ...current.future],
              },
            },
            selectedLayerIds: [],
          }
        }),

      redo: (boardId) =>
        set((state) => {
          const current = state.history[boardId]
          if (!current || current.future.length === 0) return state
          return {
            layers: [
              ...state.layers.filter((l) => l.song_id !== boardId),
              ...current.future[0],
            ],
            history: {
              ...state.history,
              [boardId]: {
                past: pushToPast(boardLayersOf(state.layers, boardId), current.past),
                future: current.future.slice(1),
              },
            },
            selectedLayerIds: [],
          }
        }),

      setPlacingLyrics: (lyrics) => set({ placingLyrics: lyrics }),

      setPlacingChords: (chords) => set({ placingChords: chords }),

      setPlacingSetlist: (payload) =>
        set({
          placingSetlist: payload,
          ...(payload ? { placingLyrics: null, placingChords: null, currentTool: 'pointer' as const } : {}),
        }),

      updatePlacingSetlist: (partial) =>
        set((state) => ({
          placingSetlist: state.placingSetlist ? { ...state.placingSetlist, ...partial } : null,
        })),

      setDraggingSong: (song) => set({ draggingSong: song }),

      groupLayers: (ids) =>
        set((state) => {
          if (ids.length < 2) return state
          const groupId = Math.random().toString(36).substring(2, 9)
          const newLayers = state.layers.map((layer) =>
            ids.includes(layer.id) ? { ...layer, groupId } : layer
          )
          return { layers: newLayers, history: recordHistory(state, boardIdsOf(state.layers, ids)) }
        }),

      ungroupLayers: (ids) =>
        set((state) => {
          const newLayers = state.layers.map((layer) =>
            ids.includes(layer.id) ? { ...layer, groupId: undefined } : layer
          )
          return { layers: newLayers, history: recordHistory(state, boardIdsOf(state.layers, ids)) }
        }),
    }),
    {
      name: CANVAS_KEY,
      version: CANVAS_VERSION,
      // The shared view uses this store without waiting for bootData, so it protects itself
      storage: createSafeStorage({ readFirst: true, accepts: isSavedCanvas }),
      merge: mergeSaved,
      partialize: (state) => ({
        layers: state.layers,
        backgroundStyle: state.backgroundStyle,
        gridSnap: state.gridSnap,
        dockConfig: state.dockConfig,
        boardKey: state.boardKey,
        boardTranspose: state.boardTranspose,
        boardDisplayFormat: state.boardDisplayFormat,
      }),
    }
  )
)
