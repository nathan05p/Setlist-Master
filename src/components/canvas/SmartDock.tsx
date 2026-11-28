'use client'

import React, { useState } from 'react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { 
  MousePointer2, Type, Pencil, Eraser, 
  StickyNote, Square, Circle, ArrowUpRight, 
  Music, GripHorizontal, Settings2, Undo2, Redo2,
  Grid, Moon, Highlighter
} from 'lucide-react'
import { cn } from '@/lib/utils'

import { LyricBlockModal } from './LyricBlockModal'

export function SmartDock() {
  const { 
    currentTool, setCurrentTool, 
    pencilSize, setPencilSize, 
    pencilColor, setPencilColor,
    undo, redo, past, future,
    gridSnap, setGridSnap,
    backgroundStyle, setBackgroundStyle,
    addLayer, layers, stagePosition, stageScale
  } = useCanvasStore()
  
  const { currentSongId, currentSetlistId, currentBoardId } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const [activeMenu, setActiveMenu] = useState<'drawing' | 'shapes' | 'notes' | 'settings' | null>(null)
  const [isLyricModalOpen, setIsLyricModalOpen] = useState(false)

  const handleAddSticky = (color: string) => {
    const centerX = -stagePosition.x / stageScale + 100
    const centerY = -stagePosition.y / stageScale + 100
    const rotation = (Math.random() * 4) - 2 
    
    addLayer({
      id: Math.random().toString(36).substring(2, 9),
      song_id: activeBoardId,
      type: 'NOTE',
      content: { text: '', fill: color },
      x: centerX,
      y: centerY,
      rotation,
      z_index: layers.length + 1,
      is_locked: false,
    })
    setCurrentTool('pointer')
    setActiveMenu(null)
  }

  const handleAddText = () => {
    const centerX = -stagePosition.x / stageScale + 100
    const centerY = -stagePosition.y / stageScale + 100
    addLayer({
      id: Math.random().toString(36).substring(2, 9),
      song_id: activeBoardId,
      type: 'TEXT',
      content: { text: 'Text', fontSize: 24, fill: '#1c1c1c', fontFamily: 'Inter' },
      x: centerX,
      y: centerY,
      rotation: 0,
      z_index: layers.length + 1,
      is_locked: false,
    })
    setCurrentTool('pointer')
  }

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
      {/* Popovers */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4">
        {activeMenu === 'drawing' && (
          <div className="p-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-in slide-in-from-bottom-2 flex items-center gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Size</label>
              <input 
                type="range" min="1" max="20" value={pencilSize} 
                onChange={(e) => setPencilSize(Number(e.target.value))}
                className="w-32 accent-brand-accent"
              />
            </div>
            <div className="w-px h-8 bg-border/50" />
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Color</label>
              <div className="flex gap-1.5">
                {['#ffffff', '#ef4444', '#3b82f6', '#22c55e', '#eab308'].map(c => (
                  <button key={c} onClick={() => setPencilColor(c)} className={cn("w-6 h-6 rounded-full border-2", pencilColor === c ? "border-brand-accent scale-110" : "border-transparent")} style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
            <div className="w-px h-8 bg-border/50" />
            <div className="flex gap-1">
              <ToolBtn active={currentTool === 'pencil'} onClick={() => setCurrentTool('pencil')} icon={<Pencil />} label="Pen" />
              <ToolBtn active={currentTool === 'highlighter'} onClick={() => setCurrentTool('highlighter')} icon={<Highlighter />} label="Highlight" />
              <ToolBtn active={currentTool === 'eraser'} onClick={() => setCurrentTool('eraser')} icon={<Eraser />} label="Eraser" />
            </div>
          </div>
        )}

        {activeMenu === 'shapes' && (
          <div className="p-2 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-in slide-in-from-bottom-2 flex gap-1">
            <ToolBtn active={currentTool === 'shape-rect'} onClick={() => setCurrentTool('shape-rect')} icon={<Square />} label="Rect" />
            <ToolBtn active={currentTool === 'shape-ellipse'} onClick={() => setCurrentTool('shape-ellipse')} icon={<Circle />} label="Ellipse" />
            <ToolBtn active={currentTool === 'shape-arrow'} onClick={() => setCurrentTool('shape-arrow')} icon={<ArrowUpRight />} label="Arrow" />
          </div>
        )}

        {activeMenu === 'notes' && (
          <div className="p-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-in slide-in-from-bottom-2 flex gap-3">
            {[
              { c: '#FEF08A', n: 'Yellow' },
              { c: '#FBCFE8', n: 'Pink' },
              { c: '#BFDBFE', n: 'Blue' },
              { c: '#BBF7D0', n: 'Green' }
            ].map(color => (
              <button 
                key={color.c} 
                onClick={() => handleAddSticky(color.c)}
                className="w-10 h-10 rounded-md shadow-sm hover:scale-110 transition-transform flex items-center justify-center border border-black/5"
                style={{ backgroundColor: color.c }}
              />
            ))}
          </div>
        )}

        {activeMenu === 'settings' && (
          <div className="p-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-in slide-in-from-bottom-2 flex items-center gap-4">
            <button 
              onClick={() => setGridSnap(!gridSnap)}
              className={cn("flex flex-col items-center gap-1 p-2 rounded-xl transition-colors", gridSnap ? "text-brand-accent bg-brand-accent/10" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <Grid className="w-5 h-5" />
              <span className="text-[10px] font-bold">Snap</span>
            </button>
            <div className="w-px h-8 bg-border/50" />
            <div className="flex gap-1">
              <ToolBtn active={backgroundStyle === 'dark'} onClick={() => setBackgroundStyle('dark')} icon={<Moon />} label="Dark" />
              <ToolBtn active={backgroundStyle === 'dot-grid'} onClick={() => setBackgroundStyle('dot-grid')} icon={<GripHorizontal />} label="Dots" />
            </div>
          </div>
        )}
      </div>

      {/* Main Dock */}
      <div className="flex items-center p-2 bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 rounded-full shadow-2xl">
        
        {/* History */}
        <div className="flex gap-1 pr-2 border-r border-slate-200 dark:border-slate-800">
          <ToolBtn onClick={undo} disabled={past.length === 0} icon={<Undo2 />} label="Undo" />
          <ToolBtn onClick={redo} disabled={future.length === 0} icon={<Redo2 />} label="Redo" />
        </div>

        {/* Tools */}
        <div className="flex gap-1 px-2">
          <ToolBtn 
            active={currentTool === 'pointer'} 
            onClick={() => { setCurrentTool('pointer'); setActiveMenu(null); }} 
            icon={<MousePointer2 />} label="Select" 
          />
          <ToolBtn 
            active={currentTool === 'text'} 
            onClick={() => { handleAddText(); setActiveMenu(null); }} 
            icon={<Type />} label="Text" 
          />
          <ToolBtn 
            active={['pencil', 'highlighter', 'eraser'].includes(currentTool)} 
            onClick={() => {
              if (!['pencil', 'highlighter', 'eraser'].includes(currentTool)) {
                setCurrentTool('pencil');
              }
              setActiveMenu(activeMenu === 'drawing' ? null : 'drawing');
            }} 
            icon={<Pencil />} label="Draw" 
          />
          <ToolBtn 
            active={currentTool.startsWith('shape-')} 
            onClick={() => setActiveMenu(activeMenu === 'shapes' ? null : 'shapes')} 
            icon={<Square />} label="Shapes" 
          />
          <ToolBtn 
            active={activeMenu === 'notes'} 
            onClick={() => setActiveMenu(activeMenu === 'notes' ? null : 'notes')} 
            icon={<StickyNote />} label="Sticky" 
          />
          <ToolBtn 
            active={currentTool === 'chord-stamp'} 
            onClick={() => { setCurrentTool('chord-stamp'); setActiveMenu(null); }} 
            icon={<Music />} label="Stamp" 
          />
        </div>

        {/* Settings & Extras */}
        <div className="flex gap-1 pl-2 border-l border-slate-200 dark:border-slate-800">
          <ToolBtn 
            onClick={() => setIsLyricModalOpen(true)} 
            icon={<Type />} label="Import" 
          />
          <ToolBtn 
            active={activeMenu === 'settings'} 
            onClick={() => setActiveMenu(activeMenu === 'settings' ? null : 'settings')} 
            icon={<Settings2 />} label="Settings" 
          />
        </div>

      </div>

      <LyricBlockModal isOpen={isLyricModalOpen} onClose={() => setIsLyricModalOpen(false)} />
    </div>
  )
}

function ToolBtn({ active, onClick, icon, label, disabled }: any) {
  return (
    <button 
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group relative p-3 rounded-full transition-all duration-300",
        disabled ? "opacity-30 cursor-not-allowed" : "active:scale-95",
        active 
          ? "bg-brand-accent text-white shadow-glow-accent scale-105" 
          : !disabled && "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
      )}
    >
      {React.cloneElement(icon, { className: "w-5 h-5" })}
      <span className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
        {label}
      </span>
    </button>
  )
}
