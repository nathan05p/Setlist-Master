import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CanvasLayer } from '@/types/canvas'

export type ToolType = 'pointer' | 'text' | 'pencil' | 'eraser' | 'square' | 'chord' | 'note' | 'highlighter' | 'shape-rect' | 'shape-ellipse' | 'shape-arrow' | 'chord-stamp' | 'lyric-block'

interface CanvasState {
  layers: CanvasLayer[]
  past: CanvasLayer[][]
  future: CanvasLayer[][]
  selectedLayerIds: string[]
  stageScale: number
  stagePosition: { x: number; y: number }
  currentTool: ToolType
  pencilSize: number
  pencilColor: string
  canvasFormat: { textAlign: 'left' | 'center' | 'right', lineSpacing: number }
  placingLyrics: { text: string; songId: string; title: string } | null
  placingChords: string[] | null
  gridSnap: boolean
  backgroundStyle: 'dark' | 'blueprint' | 'minimal' | 'dot-grid'
  
  // Actions
  setLayers: (layers: CanvasLayer[]) => void
  addLayer: (layer: CanvasLayer) => void
  updateLayer: (id: string, attrs: Partial<CanvasLayer>) => void
  removeLayer: (id: string) => void
  selectLayers: (ids: string[]) => void
  setStageConfig: (config: { scale?: number; position?: { x: number; y: number } }) => void
  setCurrentTool: (tool: ToolType) => void
  setPencilSize: (size: number) => void
  setPencilColor: (color: string) => void
  setCanvasFormat: (format: Partial<{ textAlign: 'left' | 'center' | 'right', lineSpacing: number }>) => void
  setGridSnap: (enabled: boolean) => void
  setBackgroundStyle: (style: 'dark' | 'blueprint' | 'minimal' | 'dot-grid') => void
  undo: () => void
  redo: () => void
  setPlacingLyrics: (lyrics: { text: string; songId: string; title: string } | null) => void
  setPlacingChords: (chords: string[] | null) => void
  groupLayers: (ids: string[]) => void
  ungroupLayers: (ids: string[]) => void
}

const pushToPast = (layers: CanvasLayer[], past: CanvasLayer[][]) => {
  const newPast = [...past, layers]
  if (newPast.length > 50) newPast.shift()
  return newPast
}

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set) => ({
      layers: [],
      past: [],
      future: [],
      selectedLayerIds: [],
      stageScale: 1,
      stagePosition: { x: 0, y: 0 },
      currentTool: 'pointer',
      pencilSize: 3,
      pencilColor: '#ffffff',
      canvasFormat: { textAlign: 'left', lineSpacing: 1.8 },
      placingLyrics: null,
      placingChords: null,
      gridSnap: false,
      backgroundStyle: 'dark',
      
      setLayers: (layers) => set((state) => ({ 
        layers, 
        past: pushToPast(state.layers, state.past), 
        future: [] 
      })),
      
      addLayer: (layer) => set((state) => {
        const newLayers = [...state.layers, layer]
        return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
      }),
      
      updateLayer: (id, attrs) => set((state) => {
        const newLayers = state.layers.map((layer) =>
          layer.id === id ? { ...layer, ...attrs } : layer
        )
        // Optimization: don't push to past if only selection/lock changed? 
        // For now, any update saves state.
        return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
      }),
      
      removeLayer: (id) => set((state) => {
        const newLayers = state.layers.filter((layer) => layer.id !== id)
        return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
      }),
      
      selectLayers: (ids) => set({ selectedLayerIds: ids }),
      
      setStageConfig: (config) =>
        set((state) => ({
          stageScale: config.scale ?? state.stageScale,
          stagePosition: config.position ?? state.stagePosition,
        })),
        
      setCurrentTool: (tool) => set({ currentTool: tool }),
      
      setPencilSize: (size) => set({ pencilSize: size }),
      
      setPencilColor: (color) => set({ pencilColor: color }),
      
      setCanvasFormat: (format) => set((state) => ({ 
        canvasFormat: { ...state.canvasFormat, ...format } 
      })),
      
      setGridSnap: (enabled) => set({ gridSnap: enabled }),
      setBackgroundStyle: (style) => set({ backgroundStyle: style }),
      
      undo: () => set((state) => {
        if (state.past.length === 0) return state
        
        const previous = state.past[state.past.length - 1]
        const newPast = state.past.slice(0, state.past.length - 1)
        
        return {
          layers: previous,
          past: newPast,
          future: [state.layers, ...state.future]
        }
      }),
      
      redo: () => set((state) => {
        if (state.future.length === 0) return state
        
        const next = state.future[0]
        const newFuture = state.future.slice(1)
        
        return {
          layers: next,
          past: pushToPast(state.layers, state.past),
          future: newFuture
        }
      }),

      setPlacingLyrics: (lyrics) => set({ placingLyrics: lyrics }),

      setPlacingChords: (chords) => set({ placingChords: chords }),

      groupLayers: (ids) => set((state) => {
        if (ids.length < 2) return state
        const groupId = Math.random().toString(36).substring(2, 9)
        const newLayers = state.layers.map((layer) =>
          ids.includes(layer.id) ? { ...layer, groupId } : layer
        )
        return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
      }),

      ungroupLayers: (ids) => set((state) => {
        const newLayers = state.layers.map((layer) =>
          ids.includes(layer.id) ? { ...layer, groupId: undefined } : layer
        )
        return { layers: newLayers, past: pushToPast(state.layers, state.past), future: [] }
      })
    }),
    {
      name: 'setlist-canvas-v2',
      version: 2,
      // Only persist annotation layers (CHORD, NOTE, PENCIL, SHAPE) — never TEXT (lyrics are in the editor)
      partialize: (state) => ({
        layers: state.layers.filter(l => l.type !== 'TEXT')
      }),
    }
  )
)
