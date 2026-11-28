'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { WorkspaceLeftPanel } from './WorkspaceLeftPanel'
import { SongPreviewDrawer } from './SongPreviewDrawer'

// Always load CanvasWrapper as the main editor — no routing needed
const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

export function WorkspaceLayoutContent({ children: _children }: { children: React.ReactNode }) {
  const { mode, isLeftPanelOpen } = useWorkspaceStore()
  
  const showLeftPanel = mode === 'EDIT' && isLeftPanelOpen

  return (
    <main className="flex flex-1 w-full overflow-hidden relative">
      <WorkspaceLeftPanel isOpen={showLeftPanel} />
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <SongPreviewDrawer />
        <CanvasWrapper />
      </div>
    </main>
  )
}
