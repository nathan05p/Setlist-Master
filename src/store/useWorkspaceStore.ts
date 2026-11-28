import { create } from 'zustand'

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface WorkspaceState {
  mode: 'EDIT' | 'LIVE'
  setMode: (mode: 'EDIT' | 'LIVE') => void
  
  isLeftPanelOpen: boolean
  setLeftPanelOpen: (isOpen: boolean) => void
  toggleLeftPanel: () => void

  isRightPanelOpen: boolean
  setRightPanelOpen: (isOpen: boolean) => void
  toggleRightPanel: () => void

  autosaveStatus: AutosaveStatus
  setAutosaveStatus: (status: AutosaveStatus) => void

  currentSongId: string | null
  setCurrentSongId: (id: string | null) => void

  currentSetlistId: string | null
  setCurrentSetlistId: (id: string | null) => void

  isSongPreviewOpen: boolean
  setSongPreviewOpen: (isOpen: boolean) => void

  currentBoardId: string | null
  setCurrentBoardId: (id: string | null) => void
}

let modeSwitchTimeout: ReturnType<typeof setTimeout> | null = null

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  mode: 'EDIT',
  
  setMode: (mode) => {
    if (modeSwitchTimeout) return
    if (get().mode === mode) return
    
    set({ mode })
    
    modeSwitchTimeout = setTimeout(() => {
      modeSwitchTimeout = null
    }, 300)
  },
  
  isLeftPanelOpen: true,
  setLeftPanelOpen: (isOpen) => set({ isLeftPanelOpen: isOpen }),
  toggleLeftPanel: () => set((state) => ({ isLeftPanelOpen: !state.isLeftPanelOpen })),

  isRightPanelOpen: true,
  setRightPanelOpen: (isOpen) => set({ isRightPanelOpen: isOpen }),
  toggleRightPanel: () => set((state) => ({ isRightPanelOpen: !state.isRightPanelOpen })),

  autosaveStatus: 'idle',
  setAutosaveStatus: (status) => set({ autosaveStatus: status }),

  currentSongId: null,
  setCurrentSongId: (id) => set({ currentSongId: id }),

  currentSetlistId: null,
  setCurrentSetlistId: (id) => set({ currentSetlistId: id, currentBoardId: id ? null : get().currentBoardId }),

  isSongPreviewOpen: false,
  setSongPreviewOpen: (isOpen) => set({ isSongPreviewOpen: isOpen }),

  currentBoardId: null,
  setCurrentBoardId: (id) => set({ currentBoardId: id, currentSetlistId: id ? null : get().currentSetlistId })
}))
