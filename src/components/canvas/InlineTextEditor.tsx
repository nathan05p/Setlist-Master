import React, { useEffect, useRef } from 'react'

interface InlineTextEditorProps {
  x: number
  y: number
  width: number
  height: number
  text: string
  fontSize: number
  fontFamily?: string
  color: string
  stageScale: number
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
  fontFamily = 'Inter',
  color,
  stageScale,
  onChange,
  onBlur,
}: InlineTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus()
      // Put cursor at the end
      textareaRef.current.setSelectionRange(text.length, text.length)
    }
  }, [text.length])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value)
    
    // Auto-resize vertically (basic implementation)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // If Shift+Enter, allow newline. If just Enter, blur/save.
    // However, since it's a textarea, let's allow regular enter for newlines 
    // and let users click outside to blur, OR we can make Ctrl+Enter blur.
    // For now, let's blur on Escape.
    if (e.key === 'Escape') {
      onBlur()
    }
  }

  return (
    <textarea
      ref={textareaRef}
      value={text}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={onBlur}
      style={{
        position: 'absolute',
        top: `${y}px`,
        left: `${x}px`,
        width: `${Math.max(width * stageScale, 50)}px`,
        height: `${Math.max(height * stageScale, fontSize * stageScale + 10)}px`,
        fontSize: `${fontSize * stageScale}px`,
        fontFamily: fontFamily,
        color: color,
        border: '1px dashed #000',
        padding: '0px',
        margin: '0px',
        overflow: 'hidden',
        background: 'transparent',
        outline: 'none',
        resize: 'none',
        lineHeight: 1,
        whiteSpace: 'pre-wrap',
        transformOrigin: 'top left',
        zIndex: 1000,
      }}
    />
  )
}
