'use client'

import React, { useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { cn } from '@/lib/utils'
import { RightPanelChords } from './RightPanelChords'

export function FormatSidebar() {
  const { mode, isRightPanelOpen } = useWorkspaceStore()
  const { canvasFormat, setCanvasFormat, selectedLayerIds, layers, updateLayer } = useCanvasStore()
  const [activeTab, setActiveTab] = useState('organize')
  
  if (mode === 'LIVE' || !isRightPanelOpen) return null

  return (
    <div className="w-[220px] bg-sidebar border-l border-sidebar-border flex-shrink-0 h-full flex flex-col text-sidebar-foreground transition-all duration-200">
      {/* Tabs */}
      <div className="flex items-center border-b border-sidebar-border text-xs font-medium flex-shrink-0">
        {['Organize', 'Straturi'].map(tab => {
          const id = tab.toLowerCase()
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                "flex-1 py-3 text-center border-b-2 transition-colors",
                activeTab === id 
                  ? 'border-brand-accent text-brand-accent font-bold' 
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-background/50'
              )}
            >
              {tab}
            </button>
          )
        })}
      </div>
      
      <div className="p-5 flex-1 overflow-y-auto space-y-7">


        {activeTab === 'organize' && (
          <RightPanelChords />
        )}

        {activeTab === 'straturi' && (
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Adnotări pe canvas</label>
            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">Folosiți bara de instrumente din stânga-jos pentru a adăuga text, acorduri sau notițe deasupra versurilor.</p>
          </div>
        )}
      </div>
    </div>
  )
}
