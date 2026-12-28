'use client'

import React, { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { subscribeToStorage } from '@/lib/safeStorage'
import { FeedbackHost, showToast } from '@/components/ui/feedback'
import { useIsMobile } from '@/hooks/use-mobile'
import { WorkspaceLeftPanel } from './WorkspaceLeftPanel'
import { SongPreviewDrawer } from './SongPreviewDrawer'
import { WelcomeGate } from './WelcomeGate'
import { StudioHub } from '@/components/hub/StudioHub'
import { AuthModal } from '@/components/auth/AuthModal'
import { MobileStudioShell } from '@/components/mobile/MobileStudioShell'
import { StudioTransitionOverlay } from './StudioTransitionOverlay'
import { cn } from '@/lib/utils'
import { LayoutGrid, Smartphone } from 'lucide-react'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

/** Reads back the last session and drops anything in it that no longer exists. */
async function restoreWorkspace() {
  await useWorkspaceStore.persist.rehydrate()
  const state = useWorkspaceStore.getState()
  const { folders, songs, boards } = useLibraryStore.getState()
  const setlists = folders.flatMap((f) => f.setlists || [])

  if (state.currentBoardId && !boards.some((b) => b.id === state.currentBoardId)) {
    state.setCurrentBoardId(null)
  }
  if (state.currentSetlistId && !setlists.some((sl) => sl.id === state.currentSetlistId)) {
    state.setCurrentSetlistId(null)
  }
  if (state.currentSongId && !songs.some((s) => s.id === state.currentSongId)) {
    state.setCurrentSongId(songs[0]?.id ?? null)
  }
  const { currentBoardId, currentSetlistId } = useWorkspaceStore.getState()
  if (!currentBoardId && !currentSetlistId) {
    state.setCurrentSetlistId(setlists[0]?.id ?? null)
    if (state.currentView === 'canvas') useWorkspaceStore.setState({ currentView: 'hub' })
  }
  if (state.currentView !== 'landing' && !useAuthStore.getState().currentAccount) {
    state.openLanding()
  }
  state.markRestored()
}

export function WorkspaceLayoutContent({ children }: { children: React.ReactNode }) {
  const isSharedView = usePathname().replace(/\/$/, '') === '/s'
  const {
    isRestored,
    currentView,
    openHub,
    isAuthModalOpen,
    authModalInitialTab,
    closeAuthModal,
    mode,
    isLeftPanelOpen,
    setLeftPanelOpen,
    setRightPanelOpen,
    forceDesktopCanvas,
    setForceDesktopCanvas,
  } = useWorkspaceStore()
  const { hydrateSession } = useAuthStore()
  const isMobile = useIsMobile()

  useEffect(() => {
    void restoreWorkspace()
    return subscribeToStorage((status) => {
      const { autosaveStatus, setAutosaveStatus } = useWorkspaceStore.getState()
      if (status === autosaveStatus) return
      setAutosaveStatus(status)
      if (status === 'error') {
        showToast(
          'Ultimele modificări nu s-au salvat: spațiul browserului este plin sau blocat. Exportă tabla în PDF și șterge table vechi.',
          { tone: 'error' }
        )
      }
    })
  }, [])

  // The inline script in the root layout hides the landing page until this point
  useEffect(() => {
    if (isRestored) document.documentElement.removeAttribute('data-restoring')
  }, [isRestored])

  useEffect(() => {
    hydrateSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftPanelOpen(false)
      setRightPanelOpen(false)
    }
  }, [setLeftPanelOpen, setRightPanelOpen])

  const showLeftPanel = mode === 'EDIT'
  const useMobileShell = currentView === 'canvas' && isMobile && !forceDesktopCanvas

  if (isSharedView) {
    return (
      <>
        {children}
        <FeedbackHost />
      </>
    )
  }

  return (
    <>
      {children}
      {currentView === 'landing' && <WelcomeGate />}
      {currentView === 'hub' && <StudioHub />}

      {useMobileShell ? (
        <div className="sl-studio-reveal flex flex-1 w-full h-full">
          <MobileStudioShell onSwitchToCanvas={() => setForceDesktopCanvas(true)} />
        </div>
      ) : (
        currentView === 'canvas' && (
          <main className="sl-studio-reveal flex flex-1 w-full overflow-hidden relative">
            {showLeftPanel && <WorkspaceLeftPanel isOpen={isLeftPanelOpen} />}
            <div className="flex-1 w-full h-full relative overflow-hidden">
              <SongPreviewDrawer />
              <CanvasWrapper />

              {mode === 'EDIT' && (
                <button
                  type="button"
                  onClick={() => openHub('boards')}
                  aria-label="Înapoi la Studio Hub"
                  className={cn(
                    'fixed bottom-24 lg:bottom-4 left-4 z-40 h-10 px-4 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[13px] font-bold shadow-lg inline-flex items-center gap-2 transition-[left,background-color] duration-300',
                    isLeftPanelOpen && 'lg:left-[292px]'
                  )}
                >
                  <LayoutGrid aria-hidden="true" className="w-4 h-4 text-[#8BA5BE]" />
                  Hub
                </button>
              )}
            </div>

            {isMobile && forceDesktopCanvas && (
              <button
                type="button"
                onClick={() => setForceDesktopCanvas(false)}
                className="fixed bottom-24 lg:bottom-4 left-28 z-50 h-9 px-3.5 rounded-full bg-[#1F1F1D] text-[#FAF9F6] text-xs font-bold shadow-lg border border-white/15 flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#8BA5BE]" />
                Mod Simplu
              </button>
            )}
          </main>
        )
      )}

      {/* Global Auth / Account Switcher Modal */}
      <AuthModal
        open={isAuthModalOpen}
        onOpenChange={(open) => {
          if (!open) closeAuthModal()
        }}
        initialTab={authModalInitialTab}
        onAuthenticated={() => {
          openHub('boards')
        }}
      />

      {/* Cinematic Console Gatefold Transition Overlay */}
      <StudioTransitionOverlay />

      <FeedbackHost />
    </>
  )
}
