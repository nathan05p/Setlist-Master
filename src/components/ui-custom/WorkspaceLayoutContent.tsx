'use client'

import React, { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useIsMobile } from '@/hooks/use-mobile'
import { WorkspaceLeftPanel } from './WorkspaceLeftPanel'
import { SongPreviewDrawer } from './SongPreviewDrawer'
import { WelcomeGate } from './WelcomeGate'
import { StudioHub } from '@/components/hub/StudioHub'
import { AuthModal } from '@/components/auth/AuthModal'
import { MobileStudioShell } from '@/components/mobile/MobileStudioShell'
import { StudioTransitionOverlay } from './StudioTransitionOverlay'
import { YouTubePlayerPanel } from '@/components/youtube/YouTubePlayerPanel'
import { LayoutGrid, Smartphone } from 'lucide-react'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

export function WorkspaceLayoutContent({}: { children: React.ReactNode }) {
  const {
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
  const { currentAccount, hydrateSession } = useAuthStore()
  const isMobile = useIsMobile()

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

  return (
    <>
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

              {/* Quick Return to Studio Hub Pill — shifts smoothly when left drawer opens */}
              <button
                type="button"
                onClick={() => openHub('boards')}
                title="Înapoi la Studio Hub"
                className={
                  isLeftPanelOpen
                    ? 'fixed bottom-4 left-4 lg:left-[292px] z-40 h-9 px-3.5 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[11.5px] font-bold shadow-lg border border-white/15 inline-flex items-center gap-1.5 transition-all duration-300'
                    : 'fixed bottom-4 left-4 z-40 h-9 px-3.5 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[11.5px] font-bold shadow-lg border border-white/15 inline-flex items-center gap-1.5 transition-all duration-300'
                }
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#8BA5BE]" />
                <span>Hub</span>
              </button>
            </div>

            {isMobile && forceDesktopCanvas && (
              <button
                type="button"
                onClick={() => setForceDesktopCanvas(false)}
                className="fixed bottom-4 left-24 z-50 h-9 px-3.5 rounded-full bg-[#1F1F1D] text-[#FAF9F6] text-xs font-bold shadow-lg border border-white/15 flex items-center gap-1.5"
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

      {/* Global YouTube Search & Inline Tablet Player (persists across Edit/Live/Hub/Mobile) */}
      {currentView !== 'landing' && <YouTubePlayerPanel />}

      {/* Cinematic Console Gatefold Transition Overlay */}
      <StudioTransitionOverlay />

      {/* Keep reference clear if unused */}
      <span className="hidden" data-user={currentAccount?.id || 'guest'} />
    </>
  )
}
