import React from 'react'
import { cn } from "@/lib/utils"

export interface StickyNoteProps {
  color?: 'yellow' | 'green' | 'blue' | 'red' | 'purple'
  text?: string
  className?: string
  rotation?: number
}

const colorMap = {
  yellow: 'bg-[#FEF08A] text-yellow-900',
  green: 'bg-[#bbf7d0] text-green-900',
  blue: 'bg-[#bfdbfe] text-blue-900',
  red: 'bg-[#fecaca] text-red-900',
  purple: 'bg-[#e9d5ff] text-purple-900',
}

export function StickyNote({ color = 'yellow', text = '', className, rotation = 0 }: StickyNoteProps) {
  return (
    <div 
      className={cn(
        "w-48 p-4 rounded-panel shadow-sm border border-black/5 font-medium text-sm leading-relaxed",
        colorMap[color],
        className
      )}
      style={{
        transform: `rotate(${rotation}deg)`,
        transition: 'transform 150ms ease-out, box-shadow 150ms ease-out'
      }}
    >
      {text || 'Nota nouă...'}
    </div>
  )
}
