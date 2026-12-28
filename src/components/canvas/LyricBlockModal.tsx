'use client'

import React, { useState } from 'react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { X, FileText, Sparkles, Layers, AlignLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

export function LyricBlockModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [text, setText] = useState('')
  const [splitBySection, setSplitBySection] = useState(true)
  const { addLayers, layers, stagePosition, stageScale, setCurrentTool } = useCanvasStore()
  const { currentSongId, currentSetlistId, currentBoardId } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  if (!isOpen) return null

  const blocks = text
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean)

  const handleImport = () => {
    if (!text.trim()) return

    let currentY = -stagePosition.y / stageScale + 80
    const startX = -stagePosition.x / stageScale + 120

    if (splitBySection && blocks.length > 1) {
      const newLayers = blocks.map((block, index) => {
        const yPos = currentY
        const lines = block.split('\n').length
        currentY += lines * 30 + 48
        return {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${index}`,
          song_id: activeBoardId,
          type: 'TEXT' as const,
          content: {
            text: block,
            fontSize: 18,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            lineHeight: 1.6,
          },
          x: startX,
          y: yPos,
          rotation: 0,
          z_index: layers.length + index + 1,
          is_locked: false,
        }
      })
      addLayers(newLayers)
    } else {
      addLayers([
        {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          song_id: activeBoardId,
          type: 'TEXT',
          content: {
            text: text.trim(),
            fontSize: 18,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            lineHeight: 1.6,
          },
          x: startX,
          y: currentY,
          rotation: 0,
          z_index: layers.length + 1,
          is_locked: false,
        },
      ])
    }

    setCurrentTool('pointer')
    setText('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1C1D1A]/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FAF9F6] w-full max-w-2xl rounded-3xl shadow-apple-card overflow-hidden flex flex-col border border-[#DFDDD5] animate-dock-pop"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DFDDD5]/80 bg-[#F5F4F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E3E7E2] text-[#4A4944] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#1A1A18]">Importă Versuri pe Tablă</h2>
              <p className="text-xs text-[#6C6961]">
                Toate blocurile vor rămâne complet editabile direct pe tablă (dublu-click).
              </p>
            </div>
          </div>
          <button
                aria-label="Închide"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#ECE9E2] text-[#6C6961] hover:text-[#1A1A18] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSplitBySection(true)}
              className={cn(
                'flex items-center gap-3 p-3 rounded-2xl border text-left transition-all',
                splitBySection
                  ? 'border-[#3E463D] bg-[#EDF0EC] text-[#1A1A18] ring-1 ring-[#3E463D]/20'
                  : 'border-[#DFDDD5] bg-white hover:bg-[#F5F4F0] text-[#6C6961]'
              )}
            >
              <Layers className={cn('w-5 h-5 flex-shrink-0', splitBySection ? 'text-[#4A4944]' : 'text-[#6C6961]')} />
              <div>
                <p className="text-xs font-bold">Împarte pe secțiuni</p>
                <p className="text-[12px] opacity-75">Fiecare strofă devine un bloc mutabil</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSplitBySection(false)}
              className={cn(
                'flex items-center gap-3 p-3 rounded-2xl border text-left transition-all',
                !splitBySection
                  ? 'border-[#3E463D] bg-[#EDF0EC] text-[#1A1A18] ring-1 ring-[#3E463D]/20'
                  : 'border-[#DFDDD5] bg-white hover:bg-[#F5F4F0] text-[#6C6961]'
              )}
            >
              <AlignLeft className={cn('w-5 h-5 flex-shrink-0', !splitBySection ? 'text-[#4A4944]' : 'text-[#6C6961]')} />
              <div>
                <p className="text-xs font-bold">Un singur bloc complet</p>
                <p className="text-[12px] opacity-75">Păstrează toate versurile împreună</p>
              </div>
            </button>
          </div>

          <textarea aria-label="Versurile blocului"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full h-64 p-4 rounded-2xl border border-[#DFDDD5] bg-[#F5F4F0]/70 focus:bg-white focus:border-[#354659] focus:ring-4 focus:ring-[#8BA5BE]/20 outline-none transition-all resize-none font-sans text-sm leading-relaxed text-[#1A1A18] placeholder:text-[#6C6961]"
            placeholder={'[Verse 1]\nTu ești Domn al creației...\n\n[Chorus]\nNumele Tău e mare...'}
          />

          <div className="flex items-center justify-between text-xs text-[#6C6961]">
            <span>Lasă un rând liber între strofe pentru împărțire automată.</span>
            {blocks.length > 0 && (
              <span className="font-bold text-[#4A4944]">
                {splitBySection ? `${blocks.length} blocuri detectate` : '1 bloc complet'}
              </span>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-[#ECE9E2]/70 border-t border-[#DFDDD5] flex justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl font-semibold text-sm text-[#6C6961] hover:bg-[#E2DFD7] transition-colors"
          >
            Anulează
          </button>
          <button
            onClick={handleImport}
            disabled={!text.trim()}
            className="px-6 py-2.5 rounded-2xl font-bold text-sm text-white bg-[#1F1F1D] hover:bg-[#354659] disabled:opacity-40 shadow-glow-accent transition-all active:scale-95 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Adaugă pe tablă
          </button>
        </div>
      </div>
    </div>
  )
}
