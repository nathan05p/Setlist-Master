'use client'

import React from 'react'
import { Bold, Italic, Palette } from 'lucide-react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { cn } from '@/lib/utils'

export function FloatingFormatMenu() {
  const { layers, selectedLayerIds, updateLayer, stagePosition, stageScale } = useCanvasStore()
  
  if (selectedLayerIds.length !== 1) return null
  
  const layer = layers.find(l => l.id === selectedLayerIds[0])
  if (!layer || (layer.type !== 'TEXT' && layer.type !== 'CHORD')) return null

  // Calculate position just above the selected layer
  const x = layer.x * stageScale + stagePosition.x
  const y = layer.y * stageScale + stagePosition.y - 45

  const handleUpdate = (updates: Record<string, unknown>) => {
    updateLayer(layer.id, { content: { ...layer.content, ...updates } })
  }

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
      <div className="flex items-center gap-1.5 px-3 py-2 bg-white/95 backdrop-blur-xl border border-slate-200/60 rounded-xl shadow-xl animate-in fade-in slide-in-from-top-4 duration-300">
        <div className="flex items-center gap-1">
        <select 
          className="h-7 text-xs bg-sidebar border-sidebar-border outline-none focus:ring-0 cursor-pointer font-medium px-1 rounded text-foreground"
          value={layer.content.fontFamily || 'Inter'}
          onChange={(e) => handleUpdate({ fontFamily: e.target.value })}
        >
          <option value="Inter">Inter</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Courier New">Courier New</option>
          <option value="Times New Roman">Times</option>
          <option value="monospace">Monospace</option>
          <option value="serif">Serif</option>
          <option value="sans-serif">Sans-Serif</option>
        </select>
        
        <div className="w-px h-4 bg-sidebar-border mx-1" />
        
        <input 
          type="number" 
          className="w-12 h-7 text-xs text-center bg-sidebar border border-sidebar-border rounded outline-none focus:ring-0 text-foreground"
          value={layer.content.fontSize || 16}
          onChange={(e) => handleUpdate({ fontSize: Number(e.target.value) })}
        />
        
        <div className="w-px h-4 bg-sidebar-border mx-1" />
        
        <button 
          onClick={() => handleUpdate({ fontStyle: layer.content.fontStyle === 'bold' ? 'normal' : 'bold' })}
          className={cn("p-1.5 rounded transition-colors", layer.content.fontStyle === 'bold' ? "bg-sidebar-border" : "hover:bg-sidebar-border")}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button 
          onClick={() => handleUpdate({ fontStyle: layer.content.fontStyle === 'italic' ? 'normal' : 'italic' })}
          className={cn("p-1.5 rounded transition-colors", layer.content.fontStyle === 'italic' ? "bg-sidebar-border" : "hover:bg-sidebar-border")}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        
        <div className="w-px h-4 bg-sidebar-border mx-1" />
        
        <label className="p-1.5 rounded hover:bg-sidebar-border cursor-pointer flex items-center relative">
          <Palette className="w-3.5 h-3.5" style={{ color: layer.content.fill || '#000' }} />
          <input 
            type="color" 
            className="absolute opacity-0 w-full h-full cursor-pointer"
            value={layer.content.fill || '#000'}
            onChange={(e) => handleUpdate({ fill: e.target.value })}
          />
        </label>
      </div>
      </div>
    </div>
  )
}
