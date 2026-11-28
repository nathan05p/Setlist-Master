'use client'

import React, { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { Square, Pencil, MousePointer2, Music, Type as TypeIcon } from 'lucide-react'
import { FormatSidebar } from '@/components/ui/format-sidebar'
import { FloatingFormatMenu } from '@/components/ui-custom/FloatingFormatMenu'
import { cn } from '@/lib/utils'
import { StickyNote as StickyNoteIcon, Eraser, Group as GroupIcon, Ungroup } from 'lucide-react'

// Dynamically import CanvasBoard
const CanvasBoard = dynamic(() => import('./CanvasBoard'), {
  ssr: false,
})

import { SmartDock } from './SmartDock'

export default function CanvasWrapper() {
  const { mode, setMode, currentSongId } = useWorkspaceStore()
  const { folders } = useLibraryStore()
  const layers = useCanvasStore(state => state.layers)
  const backgroundStyle = useCanvasStore(state => state.backgroundStyle)
  
  // Find current setlist if in LIVE mode
  const currentSetlist = folders.flatMap(f => f.setlists).find(sl => sl?.songIds?.includes(currentSongId || ''))

  const wrapperRef = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (mode === 'LIVE') return
      e.preventDefault()

      const { stageScale, stagePosition, setStageConfig } = useCanvasStore.getState()
      
      if (e.ctrlKey || e.metaKey) {
        const scaleBy = 1.05
        const oldScale = stageScale
        const newScale = e.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy
        
        const rect = wrapperRef.current?.getBoundingClientRect()
        if (rect) {
          const mouseX = e.clientX - rect.left
          const mouseY = e.clientY - rect.top
          const mousePointTo = {
            x: (mouseX - stagePosition.x) / oldScale,
            y: (mouseY - stagePosition.y) / oldScale,
          }
          setStageConfig({
            scale: newScale,
            position: {
              x: mouseX - mousePointTo.x * newScale,
              y: mouseY - mousePointTo.y * newScale,
            }
          })
        }
      } else {
        setStageConfig({
          position: {
            x: stagePosition.x - e.deltaX,
            y: stagePosition.y - e.deltaY,
          }
        })
      }
    }

    const wrapper = wrapperRef.current
    if (wrapper) {
      wrapper.addEventListener('wheel', handleWheel, { passive: false })
      return () => wrapper.removeEventListener('wheel', handleWheel)
    }
  }, [mode])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode === 'LIVE') {
        setMode('EDIT')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode, setMode])

  useEffect(() => {
    const { setAutosaveStatus } = useWorkspaceStore.getState()
    setAutosaveStatus('saving')
    const t = setTimeout(() => setAutosaveStatus('saved'), 800)
    return () => clearTimeout(t)
  }, [layers])

  const getBgClass = () => {
    switch (backgroundStyle) {
      case 'dot-grid': return 'bg-[#0B0C10]'
      case 'blueprint': return 'bg-[#1e3a8a]'
      case 'minimal': return 'bg-white'
      case 'dark': default: return 'bg-background'
    }
  }

  return (
    <div className="flex h-full w-full">
      {mode === 'LIVE' && currentSetlist ? (
        <div id="exportable-board-area" className={cn("flex-1 relative overflow-hidden", getBgClass())} ref={wrapperRef}>
          <div className="absolute inset-0 z-10 pointer-events-auto">
            <CanvasBoard />
          </div>
          
          <button 
            onClick={() => setMode('EDIT')}
            className="fixed top-8 right-8 z-50 bg-white/90 hover:bg-brand-accent text-slate-800 hover:text-white border border-slate-200 px-6 py-3.5 rounded-full font-bold shadow-pill hover:scale-105 transition-all flex items-center gap-3 backdrop-blur-md active:scale-95 group"
          >
            Ieși din Live 
            <span className="text-slate-500 group-hover:text-white/80 text-xs ml-1 bg-slate-100 group-hover:bg-black/20 px-2 py-1 rounded-md border border-slate-200 group-hover:border-transparent transition-colors">ESC</span>
          </button>
        </div>
      ) : (
        <div id="exportable-board-area" className={cn("flex-1 relative overflow-hidden", getBgClass())} ref={wrapperRef}>
          
          {/* Custom Background Overlays */}
          {backgroundStyle === 'dot-grid' && (
            <>
              <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #ffffff20 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
              <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.05) 0%, transparent 70%)' }} />
            </>
          )}

          {/* Layer 1: Transparent canvas for drawing annotations and text on top */}
          <div className="absolute inset-0 pointer-events-auto">
            <CanvasBoard />
          </div>
          
          {/* Layer 2: Toolbar (pointer events active) */}
          <SmartDock />

          <FloatingFormatMenu />
        </div>
      )}
      <FormatSidebar />
    </div>
  )
}
