import React from 'react'
import { cn } from "@/lib/utils"

export interface FloatingToolbarProps {
  children: React.ReactNode
  className?: string
  position?: 'bottom-center' | 'bottom-left' | 'absolute'
  style?: React.CSSProperties
}

export function FloatingToolbar({ children, className, position = 'absolute', style }: FloatingToolbarProps) {
  const positionClasses = {
    'bottom-center': 'absolute bottom-6 left-1/2 -translate-x-1/2',
    'bottom-left': 'absolute bottom-6 left-6',
    'absolute': 'absolute',
  }

  return (
    <div 
      className={cn(
        "bg-sidebar border border-sidebar-border shadow-lg rounded-[12px] p-1.5 flex items-center gap-1 z-50 text-foreground",
        positionClasses[position],
        className
      )}
      style={style}
    >
      {children}
    </div>
  )
}
