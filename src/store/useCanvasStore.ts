import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CanvasLayer } from '@/types/canvas'
import type { SongSection } from '@/types/database'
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
  songKey?: string
  bpm?: number | null
  meter?: string
  lyrics?: string
  chordChart?: string
  structure?: SongSection[] | null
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

interface CanvasState {
  layers: CanvasLayer[]
  past: CanvasLayer[][]
  future: CanvasLayer[][]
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
  pushHistory: () => void
  removeLayer: (id: string) => void
  removeLayers: (ids: string[]) => void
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
  undo: () => void
  redo: () => void
  setPlacingLyrics: (lyrics: { text: string; songId: string; title: string; splitSections?: boolean } | null) => void
  setPlacingChords: (chords: string[] | null) => void
  setPlacingSetlist: (payload: PlacingSetlistPayload | null) => void
  updatePlacingSetlist: (partial: Partial<PlacingSetlistPayload>) => void
  setDraggingSong: (song: DraggingSongPreview | null) => void
  groupLayers: (ids: string[]) => void
  ungroupLayers: (ids: string[]) => void
}

const pushToPast = (layers: CanvasLayer[], past: CanvasLayer[][]) => {
  const newPast = [...past, layers]
  if (newPast.length > 50) newPast.shift()
  return newPast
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
      past: [],
      future: [],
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
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      addLayer: (layer) =>
        set((state) => ({
          layers: [...state.layers, layer],
          recentlyAddedIds: [...state.recentlyAddedIds, layer.id],
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      addLayers: (newLayers) =>
        set((state) => ({
          layers: [...state.layers, ...newLayers],
          recentlyAddedIds: [...state.recentlyAddedIds, ...newLayers.map((l) => l.id)],
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      updateLayer: (id, attrs, skipHistory = false) =>
        set((state) => {
          const newLayers = state.layers.map((layer) =>
            layer.id === id ? { ...layer, ...attrs } : layer
          )
          return skipHistory
            ? { layers: newLayers }
            : { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
        }),

      pushHistory: () =>
        set((state) => ({
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      removeLayer: (id) =>
        set((state) => ({
          layers: state.layers.filter((layer) => layer.id !== id),
          selectedLayerIds: state.selectedLayerIds.filter((sId) => sId !== id),
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      removeLayers: (ids) =>
        set((state) => ({
          layers: state.layers.filter((layer) => !ids.includes(layer.id)),
          selectedLayerIds: state.selectedLayerIds.filter((sId) => !ids.includes(sId)),
          past: pushToPast(state.layers, state.past),
          future: [],
        })),

      duplicateLayers: (ids) =>
        set((state) => {
          const originals = state.layers.filter((l) => ids.includes(l.id))
          if (originals.length === 0) return state
          const clones = originals.map((l, idx) => ({
            ...l,
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${idx}`,
            x: l.x + 28,
            y: l.y + 28,
            groupId: undefined,
            z_index: state.layers.length + idx + 1,
          }))
          return {
            layers: [...state.layers, ...clones],
            selectedLayerIds: clones.map((c) => c.id),
            recentlyAddedIds: [...state.recentlyAddedIds, ...clones.map((c) => c.id)],
            past: pushToPast(state.layers, state.past),
            future: [],
          }
        }),

      reorderLayer: (id, direction) =>
        set((state) => {
          const idx = state.layers.findIndex((l) => l.id === id)
          if (idx === -1) return state
          const targetIdx = direction === 'up' ? idx + 1 : idx - 1
          if (targetIdx < 0 || targetIdx >= state.layers.length) return state
          const copy = [...state.layers]
          const [moved] = copy.splice(idx, 1)
          copy.splice(targetIdx, 0, moved)
          return {
            layers: copy.map((l, i) => ({ ...l, z_index: i })),
            past: pushToPast(state.layers, state.past),
            future: [],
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

      undo: () =>
        set((state) => {
          if (state.past.length === 0) return state
          const previous = state.past[state.past.length - 1]
          const newPast = state.past.slice(0, state.past.length - 1)
          return {
            layers: previous,
            past: newPast,
            future: [state.layers, ...state.future],
            selectedLayerIds: [],
          }
        }),

      redo: () =>
        set((state) => {
          if (state.future.length === 0) return state
          const next = state.future[0]
          const newFuture = state.future.slice(1)
          return {
            layers: next,
            past: pushToPast(state.layers, state.past),
            future: newFuture,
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
          return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
        }),

      ungroupLayers: (ids) =>
        set((state) => {
          const newLayers = state.layers.map((layer) =>
            ids.includes(layer.id) ? { ...layer, groupId: undefined } : layer
          )
          return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
        }),
    }),
    {
      name: 'setlist-canvas-v3',
      version: 3,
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
