'use client'

import React, { useState } from 'react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { X, FileText } from 'lucide-react'

export function LyricBlockModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [text, setText] = useState('')
  const { addLayer, layers, stagePosition, stageScale } = useCanvasStore()
  const { currentSongId, currentSetlistId, currentBoardId } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  if (!isOpen) return null

  const handleImport = () => {
    if (!text.trim()) return

    const blocks = text.split(/\n\n+/)
    let currentY = (-stagePosition.y / stageScale) + 100
    const startX = (-stagePosition.x / stageScale) + 100

    blocks.forEach((block, index) => {
      addLayer({
        id: Math.random().toString(36).substring(2, 9) + index,
        song_id: activeBoardId,
        type: 'TEXT',
        content: { text: block.trim(), fontSize: 24, fill: '#1c1c1c', fontFamily: 'Inter' },
        x: startX,
        y: currentY,
        rotation: 0,
        z_index: layers.length + index,
        is_locked: false,
      })
      // Approximate height of block: line height * number of lines + margin
      const lines = block.trim().split('\n').length
      currentY += (lines * 28) + 40
    })

    setText('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-accent" />
            Import Lyrics
          </h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 flex-1">
          <p className="text-sm text-slate-500 mb-3">
            Paste your song lyrics below. Leave a blank line between sections (verses, chorus) to automatically split them into separate text blocks on the canvas.
          </p>
          <textarea 
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full h-64 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:border-brand-accent focus:ring-2 focus:ring-brand-accent/20 transition-all resize-none font-mono text-sm"
            placeholder="Verse 1&#10;Line 1&#10;Line 2&#10;&#10;Chorus&#10;Line 1&#10;Line 2"
          />
        </div>

        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
          <button onClick={onClose} className="px-6 py-2.5 rounded-full font-semibold text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors">
            Anulează
          </button>
          <button onClick={handleImport} className="px-6 py-2.5 rounded-full font-semibold text-white bg-brand-accent hover:bg-brand-accent/90 shadow-glow-accent transition-all active:scale-95">
            Importă pe tablă
          </button>
        </div>
      </div>
    </div>
  )
}
