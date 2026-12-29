import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import { WORKSPACE_STORAGE_KEY } from '@/lib/storageKeys'

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error'
export interface StudioTransitionRequest {
  id: number
  onMidpoint: () => void
}

interface WorkspaceState {
  /** False until the last session has been read back; before that nothing can be called missing */
  isRestored: boolean
  markRestored: () => void

  studioTransition: StudioTransitionRequest | null
  /** Covers the screen while `onMidpoint` changes it; with reduced motion it only changes it */
  playStudioTransition: (onMidpoint: () => void) => void
  clearStudioTransition: (id: number) => void

  isAuthModalOpen: boolean
  authModalInitialTab: 'accounts' | 'signin' | 'signup'
  openAuthModal: (tab?: 'accounts' | 'signin' | 'signup') => void
  closeAuthModal: () => void

  mode: 'EDIT' | 'LIVE'
  setMode: (mode: 'EDIT' | 'LIVE') => void

  isRightPanelOpen: boolean
  setRightPanelOpen: (isOpen: boolean) => void
  toggleRightPanel: () => void

  autosaveStatus: AutosaveStatus
  setAutosaveStatus: (status: AutosaveStatus) => void

  currentSongId: string | null
  setCurrentSongId: (id: string | null) => void

  currentProgramId: string | null
  setCurrentProgramId: (id: string | null) => void

  isSongPreviewOpen: boolean
  setSongPreviewOpen: (isOpen: boolean) => void

  // Studio Tool Drawers & Modals
  isAiStudioOpen: boolean
  setAiStudioOpen: (open: boolean) => void
  isSoundPaletteOpen: boolean
  setSoundPaletteOpen: (open: boolean) => void
  isClickModalOpen: boolean
  setClickModalOpen: (open: boolean) => void
  isSmartChordsOpen: boolean
  setSmartChordsOpen: (open: boolean) => void
  isAudioStudioOpen: boolean
  audioStudioTab: 'record' | 'upload' | 'library'
  openAudioStudio: (tab?: 'record' | 'upload' | 'library') => void
  closeAudioStudio: () => void

  // Live stage controls
  liveTheme: 'dark' | 'light'
  setLiveTheme: (theme: 'dark' | 'light') => void
  liveAutoScroll: boolean
  setLiveAutoScroll: (enabled: boolean) => void
  liveScrollSpeed: number
  setLiveScrollSpeed: (speed: number) => void
}

let transitionSeq = 0

/** A program and its board share one id; without a program, the board is that of the song. */
export const selectActiveBoardId = (
  s: Pick<WorkspaceState, 'currentProgramId' | 'currentSongId'>
) => s.currentProgramId || s.currentSongId || 'default'

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      isRestored: false,
      markRestored: () => set({ isRestored: true }),

      studioTransition: null,
      playStudioTransition: (onMidpoint) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          onMidpoint()
          return
        }
        transitionSeq += 1
        set({ studioTransition: { id: transitionSeq, onMidpoint } })
      },
      clearStudioTransition: (id) =>
        set((state) => (state.studioTransition?.id === id ? { studioTransition: null } : state)),

      isAuthModalOpen: false,
      authModalInitialTab: 'accounts',
      openAuthModal: (tab = 'accounts') =>
        set({ isAuthModalOpen: true, authModalInitialTab: tab }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),

      mode: 'EDIT',
      setMode: (mode) => {
        if (get().mode === mode) return
        set({
          mode,
          isSongPreviewOpen: mode === 'LIVE' ? false : get().isSongPreviewOpen,
          isSoundPaletteOpen: mode === 'LIVE' ? false : get().isSoundPaletteOpen,
          isAiStudioOpen: mode === 'LIVE' ? false : get().isAiStudioOpen,
          liveAutoScroll: mode === 'EDIT' ? false : get().liveAutoScroll,
        })
      },

      isRightPanelOpen: false,
      setRightPanelOpen: (isOpen) => set({ isRightPanelOpen: isOpen }),
      toggleRightPanel: () => set((state) => ({ isRightPanelOpen: !state.isRightPanelOpen })),

      autosaveStatus: 'saved',
      setAutosaveStatus: (status) => set({ autosaveStatus: status }),

      currentSongId: null,
      setCurrentSongId: (id) => set({ currentSongId: id }),

      currentProgramId: null,
      setCurrentProgramId: (id) => set({ currentProgramId: id, isSongPreviewOpen: false }),

      isSongPreviewOpen: false,
      setSongPreviewOpen: (isOpen) => set({ isSongPreviewOpen: isOpen }),

      isAiStudioOpen: false,
      setAiStudioOpen: (open) => set({ isAiStudioOpen: open }),

      isSoundPaletteOpen: false,
      setSoundPaletteOpen: (open) => set({ isSoundPaletteOpen: open }),

      isClickModalOpen: false,
      setClickModalOpen: (open) => set({ isClickModalOpen: open }),

      isSmartChordsOpen: false,
      setSmartChordsOpen: (open) => set({ isSmartChordsOpen: open }),

      isAudioStudioOpen: false,
      audioStudioTab: 'record',
      openAudioStudio: (tab = 'record') => set({ isAudioStudioOpen: true, audioStudioTab: tab }),
      closeAudioStudio: () => set({ isAudioStudioOpen: false }),

      liveTheme: 'dark',
      setLiveTheme: (liveTheme) => set({ liveTheme }),
      liveAutoScroll: false,
      setLiveAutoScroll: (liveAutoScroll) => set({ liveAutoScroll }),
      liveScrollSpeed: 1,
      setLiveScrollSpeed: (liveScrollSpeed) => set({ liveScrollSpeed }),
    }),
    {
      name: WORKSPACE_STORAGE_KEY,
      version: 1,
      storage: createSafeStorage(),
      // The server knows nothing of the session; restoring happens in an effect after hydration
      skipHydration: true,
      partialize: (state) => ({
        currentSongId: state.currentSongId,
        currentProgramId: state.currentProgramId,
        liveTheme: state.liveTheme,
      }),
    }
  )
)
