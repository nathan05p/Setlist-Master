'use client'

import React, { useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { cn } from '@/lib/utils'
import { RightPanelChords } from './RightPanelChords'
import {
  Sliders,
  Layers,
  Type,
  Music,
  StickyNote,
  Pencil,
  Square,
  Lock,
  Unlock,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Volume2,
} from 'lucide-react'

export function FormatSidebar() {
  const { mode, isRightPanelOpen, currentBoardId, currentSetlistId, currentSongId } = useWorkspaceStore()
  const {
    layers: allLayers,
    selectedLayerIds,
    selectLayers,
    updateLayer,
    removeLayer,
    duplicateLayers,
    reorderLayer,
    setCurrentTool,
  } = useCanvasStore()

  const [activeTab, setActiveTab] = useState<'organize' | 'straturi'>('organize')

  if (mode === 'LIVE' || !isRightPanelOpen) return null

  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'
  const boardLayers = allLayers.filter((l) => l.song_id === activeBoardId)

  const getLayerMeta = (layer: any) => {
    switch (layer.type) {
      case 'TEXT':
        return {
          icon: <Type className="w-3.5 h-3.5" />,
          badge: 'bg-[#DDE7DD] text-[#566246]',
          label: (layer.content?.text || 'Text').split('\n')[0].slice(0, 28),
        }
      case 'CHORD':
        return {
          icon: <Music className="w-3.5 h-3.5" />,
          badge: 'bg-[#E6F3F7] text-[#2E8FA8]',
          label: `Acord ${layer.content?.chord || ''}`,
        }
      case 'NOTE':
        return {
          icon: <StickyNote className="w-3.5 h-3.5" />,
          badge: 'bg-[#FEF6CE] text-[#9B7A07]',
          label: (layer.content?.text || 'Notiță').split('\n')[0].slice(0, 26),
        }
      case 'DRAWING':
        return {
          icon: <Pencil className="w-3.5 h-3.5" />,
          badge: 'bg-[#FDECE8] text-[#E85A3C]',
          label: layer.content?.isHighlighter ? 'Marker' : 'Desen',
        }
      case 'SHAPE':
        return {
          icon: <Square className="w-3.5 h-3.5" />,
          badge: 'bg-[#E2E3DA] text-[#4A4A48]',
          label: `Formă (${layer.content?.shapeType || 'rect'})`,
        }
      case 'AUDIO':
        return {
          icon: <Volume2 className="w-3.5 h-3.5" />,
          badge: 'bg-[#FDECE8] text-[#E85A3C]',
          label: layer.content?.name || 'Obiect Audio',
        }
      default:
        return {
          icon: <Layers className="w-3.5 h-3.5" />,
          badge: 'bg-[#ECECE4] text-[#4A4A48]',
          label: 'Element',
        }
    }
  }

  return (
    <aside className="w-[272px] bg-[#ECECE4] border-l border-[#D8DAD3] flex-shrink-0 h-full flex flex-col text-[#2F312E] select-none transition-all duration-200">
      {/* Segmented Tab Switcher */}
      <div className="p-3 border-b border-[#D8DAD3] flex-shrink-0">
        <div className="grid grid-cols-2 bg-[#E0E1D8] p-1 rounded-2xl gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('organize')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-200',
              activeTab === 'organize'
                ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                : 'text-[#747A74] hover:text-[#2F312E]'
            )}
          >
            <Sliders className="w-3.5 h-3.5 text-[#E85A3C]" />
            <span>Organize</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('straturi')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-200',
              activeTab === 'straturi'
                ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                : 'text-[#747A74] hover:text-[#2F312E]'
            )}
          >
            <Layers className="w-3.5 h-3.5 text-[#566246]" />
            <span>Straturi</span>
            {boardLayers.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#DDE7DD] text-[#566246] text-[10px] font-extrabold">
                {boardLayers.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 flex-1 overflow-y-auto">
        {activeTab === 'organize' ? (
          <RightPanelChords />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#566246]">
                Elemente pe Tablă ({boardLayers.length})
              </span>
            </div>

            {boardLayers.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#D8DAD3] text-center space-y-2">
                <Layers className="w-7 h-7 text-[#A4A8A0] mx-auto" />
                <p className="text-xs font-bold text-[#2F312E]">Niciun strat încă</p>
                <p className="text-[11px] text-[#747A74] leading-relaxed">
                  Adaugă versuri, acorduri sau notițe pe tablă, iar aici le poți organiza, bloca sau reordona.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {[...boardLayers].reverse().map((layer) => {
                  const meta = getLayerMeta(layer)
                  const isSelected = selectedLayerIds.includes(layer.id)
                  return (
                    <div
                      key={layer.id}
                      onClick={() => {
                        setCurrentTool('pointer')
                        selectLayers([layer.id])
                      }}
                      className={cn(
                        'group flex items-center justify-between gap-2 p-2 rounded-xl border transition-all cursor-pointer',
                        isSelected
                          ? 'bg-[#FFF3F0] border-[#E85A3C] shadow-xs'
                          : 'bg-[#FAF9F6] border-[#D8DAD3] hover:border-[#A4C2A5] hover:bg-white'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0',
                            meta.badge
                          )}
                        >
                          {meta.icon}
                        </span>
                        <span className="text-xs font-semibold text-[#2F312E] truncate">
                          {meta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            reorderLayer(layer.id, 'up')
                          }}
                          className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-[#ECECE4] text-[#747A74] hover:text-[#2F312E] transition-all"
                          title="Ridică stratul"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            reorderLayer(layer.id, 'down')
                          }}
                          className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-[#ECECE4] text-[#747A74] hover:text-[#2F312E] transition-all"
                          title="Coboară stratul"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            duplicateLayers([layer.id])
                          }}
                          className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-[#ECECE4] text-[#747A74] hover:text-[#2F312E] transition-all"
                          title="Duplică"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            updateLayer(layer.id, { is_locked: !layer.is_locked })
                          }}
                          className={cn(
                            'p-1 rounded-lg transition-all',
                            layer.is_locked
                              ? 'text-[#9B7A07] bg-[#FEF6CE] opacity-100'
                              : 'opacity-0 group-hover:opacity-100 hover:bg-[#ECECE4] text-[#747A74]'
                          )}
                          title={layer.is_locked ? 'Deblochează' : 'Blochează'}
                        >
                          {layer.is_locked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeLayer(layer.id)
                          }}
                          className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-[#FDECE8] text-[#878E88] hover:text-[#E85A3C] transition-all"
                          title="Șterge"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
