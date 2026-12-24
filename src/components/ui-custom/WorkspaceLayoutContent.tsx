'use client'

import React, { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { WorkspaceLeftPanel } from './WorkspaceLeftPanel'
import { SongPreviewDrawer } from './SongPreviewDrawer'
import { WelcomeGate } from './WelcomeGate'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

export function WorkspaceLayoutContent({ children: _children }: { children: React.ReactNode }) {
  const { hasEnteredStudio, mode, isLeftPanelOpen, setLeftPanelOpen, setRightPanelOpen } = useWorkspaceStore()

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftPanelOpen(false)
      setRightPanelOpen(false)
    }
  }, [setLeftPanelOpen, setRightPanelOpen])

  const showLeftPanel = mode === 'EDIT' && isLeftPanelOpen

  return (
    <>
      <WelcomeGate />
      {hasEnteredStudio && (
        <main className="flex flex-1 w-full overflow-hidden relative">
          <WorkspaceLeftPanel isOpen={showLeftPanel} />
          <div className="flex-1 w-full h-full relative overflow-hidden">
            <SongPreviewDrawer />
            <CanvasWrapper />
          </div>
        </main>
      )}
    </>
  )
}
