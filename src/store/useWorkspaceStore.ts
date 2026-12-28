import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import { WORKSPACE_STORAGE_KEY } from '@/lib/storageKeys'

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error'
export type AppView = 'landing' | 'hub' | 'canvas'
export type HubTab =
  | 'boards'
  | 'documents'
  | 'audio'
  | 'scores'
  | 'lyrics'
  | 'messages'
  | 'daw'

export interface StudioTransitionRequest {
  id: number
  target: 'hub' | 'canvas'
  label: string
  sublabel: string
  accent: 'slate' | 'brass'
  onMidpoint: () => void
}

interface WorkspaceState {
  /** False until the last session has been read back, so the landing page never flashes first */
  isRestored: boolean
  markRestored: () => void

  currentView: AppView
  hubTab: HubTab
  setHubTab: (tab: HubTab) => void
  openHub: (tab?: HubTab) => void
  openCanvas: () => void
  openLanding: () => void

  studioTransition: StudioTransitionRequest | null
  clearStudioTransition: (id: number) => void

  // Kept for backward compatibility across existing components
  hasEnteredStudio: boolean
  enterStudio: () => void
  showWelcome: () => void

  isAuthModalOpen: boolean
  authModalInitialTab: 'accounts' | 'signin' | 'signup'
  openAuthModal: (tab?: 'accounts' | 'signin' | 'signup') => void
  closeAuthModal: () => void

  forceDesktopCanvas: boolean
  setForceDesktopCanvas: (force: boolean) => void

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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

/** Every board (free board, setlist or song) is addressed by one id shared with its canvas layers. */
export const selectActiveBoardId = (
  s: Pick<WorkspaceState, 'currentBoardId' | 'currentSetlistId' | 'currentSongId'>
) => s.currentBoardId || s.currentSetlistId || s.currentSongId || 'default'

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      isRestored: false,
      markRestored: () => set({ isRestored: true }),

      currentView: 'landing',
      hubTab: 'boards',
      studioTransition: null,
      clearStudioTransition: (id) =>
        set((state) => (state.studioTransition?.id === id ? { studioTransition: null } : state)),

      setHubTab: (hubTab) => set({ hubTab }),
      openHub: (tab) => {
        const commit = () =>
          set((state) => ({
            currentView: 'hub',
            hasEnteredStudio: true,
            hubTab: tab || state.hubTab,
          }))

        if (get().currentView === 'landing' && !prefersReducedMotion()) {
          transitionSeq += 1
          set({
            studioTransition: {
              id: transitionSeq,
              target: 'hub',
              label: 'Studio Hub',
              sublabel: '48kHz · WORKSPACE PREGĂTIT',
              accent: 'slate',
              onMidpoint: commit,
            },
          })
          return
        }
        commit()
      },
      openCanvas: () => {
        const commit = () =>
          set({
            currentView: 'canvas',
            hasEnteredStudio: true,
          })

        if (get().currentView !== 'canvas' && !prefersReducedMotion()) {
          const isLive = get().mode === 'LIVE'
          transitionSeq += 1
          set({
            studioTransition: {
              id: transitionSeq,
              target: 'canvas',
              label: isLive ? 'Mod Live · Scenă' : 'Studio Canvas',
              sublabel: isLive
                ? 'CONTRAST RIDICAT · GATA DE CÂNTAT'
                : 'TABLĂ INTERACTIVĂ · SYNC LIVE',
              accent: isLive ? 'brass' : 'slate',
              onMidpoint: commit,
            },
          })
          return
        }
        commit()
      },
      openLanding: () =>
        set({
          currentView: 'landing',
          hasEnteredStudio: false,
          studioTransition: null,
        }),

      hasEnteredStudio: false,
      enterStudio: () => get().openCanvas(),
      showWelcome: () => get().openHub('boards'),

      isAuthModalOpen: false,
      authModalInitialTab: 'accounts',
      openAuthModal: (tab = 'accounts') =>
        set({ isAuthModalOpen: true, authModalInitialTab: tab }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),

      forceDesktopCanvas: false,
      setForceDesktopCanvas: (forceDesktopCanvas) => set({ forceDesktopCanvas }),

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

      isLeftPanelOpen: false,
      setLeftPanelOpen: (isOpen) => set({ isLeftPanelOpen: isOpen }),
      toggleLeftPanel: () => set((state) => ({ isLeftPanelOpen: !state.isLeftPanelOpen })),

      isRightPanelOpen: false,
      setRightPanelOpen: (isOpen) => set({ isRightPanelOpen: isOpen }),
      toggleRightPanel: () => set((state) => ({ isRightPanelOpen: !state.isRightPanelOpen })),

      autosaveStatus: 'saved',
      setAutosaveStatus: (status) => set({ autosaveStatus: status }),

      currentSongId: '1',
      setCurrentSongId: (id) => set({ currentSongId: id }),

      currentSetlistId: 'sl1',
      setCurrentSetlistId: (id) =>
        set({
          currentSetlistId: id,
          currentBoardId: id ? null : get().currentBoardId,
        }),

      isSongPreviewOpen: false,
      setSongPreviewOpen: (isOpen) => set({ isSongPreviewOpen: isOpen }),

      currentBoardId: null,
      setCurrentBoardId: (id) =>
        set({
          currentBoardId: id,
          currentSetlistId: id ? null : get().currentSetlistId,
          isSongPreviewOpen: false,
        }),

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
      // The server always renders the landing page; restoring happens in an effect after hydration
      skipHydration: true,
      partialize: (state) => ({
        currentView: state.currentView,
        hasEnteredStudio: state.hasEnteredStudio,
        hubTab: state.hubTab,
        mode: state.mode,
        currentSongId: state.currentSongId,
        currentSetlistId: state.currentSetlistId,
        currentBoardId: state.currentBoardId,
        forceDesktopCanvas: state.forceDesktopCanvas,
        liveTheme: state.liveTheme,
      }),
    }
  )
)
