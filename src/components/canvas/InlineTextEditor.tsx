'use client'

import React, { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface InlineTextEditorProps {
  x: number
  y: number
  width: number
  height: number
  text: string
  fontSize: number
  fontFamily?: string
  fontStyle?: string
  lineHeight?: number
  color: string
  stageScale: number
  isNote?: boolean
  isChord?: boolean
  isDarkCanvas?: boolean
  onChange: (newText: string) => void
  onBlur: () => void
}

export default function InlineTextEditor({
  x,
  y,
  width,
  height,
  text,
  fontSize,
  fontFamily = 'Plus Jakarta Sans',
  fontStyle = 'normal',
  lineHeight = 1.5,
  color,
  stageScale,
  isNote = false,
  isChord = false,
  isDarkCanvas = false,
  onChange,
  onBlur,
}: InlineTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Focus once on mount only — never jump cursor on subsequent keystrokes!
  useEffect(() => {
    const el = textareaRef.current
    if (el) {
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
      autoSize(el)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const autoSize = (el: HTMLTextAreaElement) => {
    if (isNote) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight + 8, fontSize * stageScale * lineHeight + 16)}px`
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value)
    autoSize(e.target)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      e.preventDefault()
      onBlur()
    } else if (e.key === 'Enter' && (isChord || e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      onBlur()
    }
  }

  const scaledFontSize = Math.max(16, fontSize * stageScale)

  return (
    <div
      style={{
        position: 'absolute',
        top: `${Math.max(8, y - (isNote ? 0 : 8))}px`,
        left: `${Math.max(8, x - (isNote ? 0 : 10))}px`,
        zIndex: 60,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <textarea
                data-own-focus
                aria-label="Textul elementului"
        ref={textareaRef}
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={onBlur}
        spellCheck={false}
        style={{
          width: `${Math.max(width, isChord ? 90 : 280)}px`,
          minHeight: `${Math.max(height, scaledFontSize * lineHeight + 18)}px`,
          maxWidth: '72vw',
          maxHeight: '68vh',
          fontSize: `${scaledFontSize}px`,
          fontFamily,
          fontWeight: fontStyle.includes('bold') || isChord ? 700 : 500,
          fontStyle: fontStyle.includes('italic') ? 'italic' : 'normal',
          color: isNote ? '#1f2937' : color,
          lineHeight,
        }}
        className={cn(
          'block rounded-2xl outline-none resize-both transition-shadow shadow-xl',
          isNote
            ? 'bg-transparent border-2 border-[#354659] p-3 text-center overflow-y-auto'
            : isDarkCanvas
            ? 'bg-[#262823]/96 border-2 border-[#8BA5BE] px-3 py-2 backdrop-blur-xl overflow-y-auto'
            : 'bg-[#FAF9F6]/96 border-2 border-[#354659] px-3 py-2 backdrop-blur-xl overflow-y-auto'
        )}
      />
      <div className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#1F1F1D]/95 text-[#FAF9F6] text-[11px] font-semibold shadow-md backdrop-blur-md">
        <span className="hidden sm:inline">{isChord ? 'Enter' : 'Ctrl+Enter'} sau Esc pentru salvare</span>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onBlur()
          }}
          className="px-2 py-0.5 rounded-full bg-[#FAF9F6] text-[#1F1F1D] font-bold active:scale-95"
        >
          Salvează
        </button>
      </div>
    </div>
  )
}
