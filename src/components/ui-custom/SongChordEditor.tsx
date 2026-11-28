'use client'

import React, { useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { AlignLeft, Bold, Italic, Type } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SongChordEditor({ songId }: { songId?: string }) {
  const { currentSongId, mode } = useWorkspaceStore()
  const activeSongId = songId || currentSongId
  const song = useLibraryStore(state => state.songs.find(s => s.id === activeSongId))
  const updateSong = useLibraryStore(state => state.updateSong)
  const { canvasFormat, stagePosition, stageScale } = useCanvasStore()
  const [isFastEdit, setIsFastEdit] = useState(false)

  // Local state for basic text formatting
  const [isBold, setIsBold] = useState(false)
  const [isItalic, setIsItalic] = useState(false)
  const [fontColor, setFontColor] = useState('#111827')
  const [fontFamily, setFontFamily] = useState('Inter')

  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [song?.lyrics, canvasFormat])

  if (!song) {
    return (
      <div className="w-full h-full bg-transparent flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-sidebar/50 flex items-center justify-center mx-auto border border-sidebar-border">
            <AlignLeft className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-foreground opacity-90 text-base font-medium">Selectează o piesă din stânga</p>
          <p className="text-muted-foreground text-sm">pentru a edita versurile și acordurile</p>
        </div>
      </div>
    )
  }

  const handleLyricsChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    updateSong(song.id, { lyrics: e.target.value })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Cmd+K or Ctrl+K to add a chord at cursor
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault()
      if (!textareaRef.current) return
      
      const { getCaretCoordinates } = require('@/lib/textareaCaret')
      const pos = textareaRef.current.selectionStart
      const coords = getCaretCoordinates(textareaRef.current, pos)
      
      const canvasStore = useCanvasStore.getState()
      const newId = Date.now().toString()
      
      // Calculate absolute position based on scroll and textarea padding
      // Textarea has padding p-8 (32px).
      const x = coords.left - textareaRef.current.scrollLeft
      const y = coords.top - textareaRef.current.scrollTop - 24 // place above text
      
      canvasStore.addLayer({
        id: newId,
        song_id: activeSongId || 'default',
        type: 'CHORD',
        content: { chord: 'C', display_format: 'letters' }, // default placeholder
        x,
        y,
        rotation: 0,
        z_index: canvasStore.layers.length,
        is_locked: false
      })
      
      // Set it as editing immediately
      canvasStore.setCurrentTool('pointer')
      canvasStore.selectLayers([newId])
    }
  }

  return (
    <div className="w-full h-full bg-transparent flex flex-col pointer-events-none">
      {/* Taskbar Editare (Restored and Improved) - Fixed position at top */}
      <div 
        className={cn(
          "relative flex-shrink-0 flex items-center gap-3 px-8 border-b border-sidebar-border bg-sidebar/80 backdrop-blur-md z-50 pointer-events-auto shadow-md transition-all duration-300 overflow-hidden",
          mode === 'LIVE' && !isFastEdit ? "h-0 py-0 opacity-0 border-transparent" : "h-14 py-3 opacity-100"
        )}
      >
        <div 
          className="flex items-center gap-1 bg-background border border-sidebar-border hover:border-foreground rounded-md px-3 py-1.5 text-sm text-foreground opacity-90 cursor-pointer transition-colors select-none" 
          onClick={() => setFontFamily(fontFamily === 'Inter' ? 'monospace' : 'Inter')}
        >
          {fontFamily === 'Inter' ? 'Inter' : 'Mono'} <span className="ml-1 text-muted-foreground text-xs">▾</span>
        </div>
        <div className="w-px h-5 bg-sidebar-border" />
        <div className="flex items-center gap-1">
          <button 
            onClick={() => setIsBold(!isBold)} 
            className={cn("w-8 h-8 flex items-center justify-center rounded transition-colors font-bold text-sm", isBold ? "bg-blue-900/30 text-blue-400 border border-blue-800" : "hover:bg-background text-muted-foreground hover:text-foreground border border-transparent")}
          >
            B
          </button>
          <button 
            onClick={() => setIsItalic(!isItalic)} 
            className={cn("w-8 h-8 flex items-center justify-center rounded transition-colors italic text-sm", isItalic ? "bg-blue-900/30 text-blue-400 border border-blue-800" : "hover:bg-background text-muted-foreground hover:text-foreground border border-transparent")}
          >
            I
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-background text-muted-foreground hover:text-foreground transition-colors border border-transparent">
            <Type className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="w-px h-5 bg-sidebar-border" />
        <div className="flex items-center gap-2">
          {['#111827', '#2563eb', '#059669', '#dc2626', '#d97706', '#7c3aed'].map(c => (
            <button 
              key={c} 
              onClick={() => setFontColor(c)}
              style={{ background: c }} 
              className={cn("w-5 h-5 rounded-full border-2 transition-all duration-200", fontColor === c ? "border-white scale-110 shadow-[0_0_8px_rgba(255,255,255,0.3)]" : "border-transparent opacity-80 hover:opacity-100 hover:scale-110")} 
            />
          ))}
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden pointer-events-none">
        {/* Container that handles the zoom/pan transformation */}
        <div 
          className="absolute inset-0 origin-top-left pointer-events-auto"
          style={{ transform: `translate(${stagePosition.x}px, ${stagePosition.y}px) scale(${stageScale})` }}
          onDragOver={(e) => {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={(e) => {
            e.preventDefault()
            const chordString = e.dataTransfer.getData('text/plain')
            if (chordString) {
              const rect = e.currentTarget.getBoundingClientRect()
              const canvasStore = useCanvasStore.getState()
              const { stagePosition, stageScale } = canvasStore
              
              const logicalX = (e.clientX - rect.left) / stageScale
              const logicalY = (e.clientY - rect.top) / stageScale

              canvasStore.addLayer({
                id: Date.now().toString(),
                song_id: activeSongId || 'default',
                type: 'CHORD',
                content: { chord: chordString, display_format: 'letters' },
                x: logicalX,
                y: logicalY,
                rotation: 0,
                z_index: canvasStore.layers.length,
                is_locked: false
              })
              
              canvasStore.setCurrentTool('pointer')
            }
          }}
        >
          <div className="w-full flex justify-center mt-10">
            <div className="w-full max-w-3xl relative group">
              {mode === 'LIVE' && (
                <button 
                  onClick={() => setIsFastEdit(!isFastEdit)}
                  className="absolute -top-12 right-0 px-4 py-1.5 bg-background hover:bg-sidebar-border text-foreground font-medium rounded-full text-xs transition-colors z-50 border border-sidebar-border shadow-sm flex items-center gap-2"
                >
                  {isFastEdit ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      Termină Editare
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      Edit Fast
                    </>
                  )}
                </button>
              )}
              <textarea
            ref={textareaRef}
            readOnly={mode === 'LIVE' && !isFastEdit}
            onKeyDown={handleKeyDown}
            value={song.lyrics || ''}
            onChange={handleLyricsChange}
            placeholder={"Scrie sau dă paste la versurile piesei aici...\n\n[Vers 1]\nTu ești Domn...\n\n[Refren]\nBiruitor eu voi umbla..."}
            className="w-full bg-transparent resize-none outline-none placeholder:text-muted-foreground p-8 pb-20 overflow-hidden"
            spellCheck={false}
            style={{ 
              fontFamily: fontFamily === 'monospace' ? "'JetBrains Mono', 'Fira Code', monospace" : "'Inter', sans-serif",
              fontSize: '17px',
              fontWeight: isBold ? 'bold' : 'normal',
              fontStyle: isItalic ? 'italic' : 'normal',
              color: fontColor,
              caretColor: '#60a5fa',
              textAlign: canvasFormat.textAlign || 'left',
              lineHeight: canvasFormat.lineSpacing || 1.8,
            }}
          />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
