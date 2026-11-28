'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Stage, Layer, Text, Rect, Line, Group, Transformer, Ellipse, Arrow } from 'react-konva'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { parseChord, formatChord } from '@/lib/chordEngine'
import Konva from 'konva'
import InlineTextEditor from './InlineTextEditor'
import { FloatingFormatMenu } from '@/components/ui-custom/FloatingFormatMenu'
import { cn } from '@/lib/utils'
import { MousePointerClick, Music, X } from 'lucide-react'

const DARK_INK_SET = new Set(['#1c1c1c', '#1e293b', '#2f312e', '#4a4a48', '#000000', '#000', '#111827', '#0f172a', '#374151'])
const LIGHT_INK_SET = new Set(['#ffffff', '#fff', '#f8fafc', '#f1f5f9', '#f1f2eb', '#faf9f6', '#e2e8f0'])

function resolveAdaptiveColor(rawColor: string | undefined, isDark: boolean, fallbackLight = '#2F312E', fallbackDark = '#F1F2EB'): string {
  const c = (rawColor || '').toLowerCase()
  if (!c) return isDark ? fallbackDark : fallbackLight
  if (isDark && DARK_INK_SET.has(c)) return fallbackDark
  if (!isDark && LIGHT_INK_SET.has(c)) return fallbackLight
  return rawColor!
}

interface CanvasBoardProps {
  songId?: string
  isDarkSurface?: boolean
}

export default function CanvasBoard({ songId, isDarkSurface }: CanvasBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<any>(null)
  const trRef = useRef<any>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null)
  const [isSpacePressed, setIsSpacePressed] = useState(false)
  const [isStageDragging, setIsStageDragging] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [screenCursor, setScreenCursor] = useState({ x: 0, y: 0 })

  const isDrawing = useRef(false)
  const currentLineId = useRef<string | null>(null)

  const {
    layers: allLayers,
    stageScale,
    stagePosition,
    setStageConfig,
    selectLayers,
    currentTool,
    setCurrentTool,
    updateLayer,
    pushHistory,
    removeLayers,
    duplicateLayers,
    addLayer,
    addLayers,
    selectedLayerIds,
    recentlyAddedIds,
    clearRecentlyAdded,
    pencilSize,
    pencilColor,
    activeChordStamp,
    gridSnap,
    backgroundStyle,
    boardKey,
    boardTranspose,
    boardDisplayFormat,
    placingLyrics,
    setPlacingLyrics,
    placingChords,
    setPlacingChords,
    undo,
    redo,
    resetView,
  } = useCanvasStore()

  const { currentSongId, currentSetlistId, currentBoardId, mode, liveTheme } = useWorkspaceStore()
  const songs = useLibraryStore((state) => state.songs)

  const activeBoardId = songId || currentBoardId || currentSetlistId || currentSongId || 'default'
  const layers = allLayers.filter((l) => l.song_id === activeBoardId)

  const isDarkCanvas =
    isDarkSurface !== undefined
      ? isDarkSurface
      : mode === 'LIVE'
      ? liveTheme === 'dark'
      : backgroundStyle === 'dark' || backgroundStyle === 'blueprint'

  // View/Pan mode: active when LIVE, Hand tool selected, or holding Space
  const isViewPanMode = mode === 'LIVE' || currentTool === 'hand' || isSpacePressed

  // Resize observer so stage resizes smoothly when sidebars open/close
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateSize = () => {
      setSize({
        width: el.offsetWidth,
        height: el.offsetHeight,
      })
    }
    updateSize()

    const ro = new ResizeObserver(updateSize)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Smooth Konva spring-in animation for newly added layers
  useEffect(() => {
    if (recentlyAddedIds.length === 0 || !stageRef.current) return

    const timer = requestAnimationFrame(() => {
      recentlyAddedIds.forEach((id) => {
        const node = stageRef.current?.findOne(`#layer-${id}`)
        if (node) {
          node.opacity(0)
          node.scaleX(0.92)
          node.scaleY(0.92)
          node.to({
            opacity: 1,
            scaleX: 1,
            scaleY: 1,
            duration: 0.24,
            easing: Konva.Easings.EaseOut,
          })
        }
      })
      clearRecentlyAdded(recentlyAddedIds)
    })

    return () => cancelAnimationFrame(timer)
  }, [recentlyAddedIds, clearRecentlyAdded, layers.length])

  // Sync Konva Transformer with selected layers
  useEffect(() => {
    if (!trRef.current || !stageRef.current) return
    if (isViewPanMode || editingLayerId) {
      trRef.current.nodes([])
      trRef.current.getLayer()?.batchDraw()
      return
    }
    const nodes = selectedLayerIds
      .map((id) => stageRef.current.findOne(`#layer-${id}`))
      .filter(Boolean)
    trRef.current.nodes(nodes)
    trRef.current.getLayer()?.batchDraw()
  }, [selectedLayerIds, layers, isViewPanMode, editingLayerId])

  // Comprehensive, safe Keyboard Shortcuts (never hijacks typing in inputs/textareas!)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!target || !(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingLayerId || isTypingTarget(e.target)) return

      // Spacebar temporary hand/pan mode
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        setIsSpacePressed(true)
        return
      }

      if (e.key === 'Escape') {
        if (placingLyrics) setPlacingLyrics(null)
        if (placingChords) setPlacingChords(null)
        selectLayers([])
        return
      }

      // Undo / Redo / Duplicate / Reset View
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault()
          undo()
          return
        }
        if ((k === 'z' && e.shiftKey) || k === 'y') {
          e.preventDefault()
          redo()
          return
        }
        if (k === 'd' && selectedLayerIds.length > 0) {
          e.preventDefault()
          duplicateLayers(selectedLayerIds)
          return
        }
        if (k === '0') {
          e.preventDefault()
          resetView()
          return
        }
        return
      }

      if (mode === 'LIVE') return

      // Single-letter tool shortcuts
      const keyLower = e.key.toLowerCase()
      if (keyLower === 'v') {
        setCurrentTool('pointer')
        return
      }
      if (keyLower === 'h') {
        setCurrentTool('hand')
        return
      }
      if (keyLower === 'p') {
        setCurrentTool('pencil')
        return
      }
      if (keyLower === 'm') {
        setCurrentTool('highlighter')
        return
      }
      if (keyLower === 'e') {
        setCurrentTool('eraser')
        return
      }
      if (keyLower === 'c') {
        setCurrentTool('chord-stamp')
        return
      }

      // Delete selected layers
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerIds.length > 0) {
        e.preventDefault()
        removeLayers(selectedLayerIds)
        return
      }

      // Arrow keys nudge
      if (e.key.startsWith('Arrow') && selectedLayerIds.length > 0) {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        let dx = 0
        let dy = 0
        if (e.key === 'ArrowUp') dy = -step
        if (e.key === 'ArrowDown') dy = step
        if (e.key === 'ArrowLeft') dx = -step
        if (e.key === 'ArrowRight') dx = step

        selectedLayerIds.forEach((id) => {
          const layer = layers.find((l) => l.id === id)
          if (layer && !layer.is_locked) {
            updateLayer(layer.id, { x: layer.x + dx, y: layer.y + dy })
          }
        })
        return
      }

      // Tab navigation between chords
      if (e.key === 'Tab') {
        const chordLayers = layers
          .filter((l) => l.type === 'CHORD')
          .sort((a, b) => (Math.abs(a.y - b.y) < 20 ? a.x - b.x : a.y - b.y))
        if (chordLayers.length === 0) return
        e.preventDefault()
        const currentIndex = chordLayers.findIndex((l) => l.id === selectedLayerIds[0])
        const nextIndex =
          currentIndex === -1
            ? 0
            : e.shiftKey
            ? (currentIndex - 1 + chordLayers.length) % chordLayers.length
            : (currentIndex + 1) % chordLayers.length
        selectLayers([chordLayers[nextIndex].id])
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [
    editingLayerId,
    mode,
    placingLyrics,
    placingChords,
    selectedLayerIds,
    layers,
    setPlacingLyrics,
    setPlacingChords,
    selectLayers,
    undo,
    redo,
    duplicateLayers,
    resetView,
    setCurrentTool,
    removeLayers,
    updateLayer,
  ])

  // Single, unified, silky-smooth Wheel handler (Pan & Ctrl+Zoom)
  const handleWheel = useCallback(
    (e: any) => {
      e.evt.preventDefault()
      const stage = e.target.getStage()
      if (!stage) return

      const pointer = stage.getPointerPosition()
      if (!pointer) return

      const oldScale = stageScale

      if (e.evt.ctrlKey || e.evt.metaKey) {
        const scaleBy = 1.07
        const direction = e.evt.deltaY < 0 ? 1 : -1
        const newScale = Math.min(3, Math.max(0.25, direction > 0 ? oldScale * scaleBy : oldScale / scaleBy))

        const mousePointTo = {
          x: (pointer.x - stagePosition.x) / oldScale,
          y: (pointer.y - stagePosition.y) / oldScale,
        }

        setStageConfig({
          scale: newScale,
          position: {
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale,
          },
        })
      } else {
        setStageConfig({
          position: {
            x: stagePosition.x - e.evt.deltaX,
            y: stagePosition.y - e.evt.deltaY,
          },
        })
      }
    },
    [stageScale, stagePosition, setStageConfig]
  )

  const checkDeselect = (e: any) => {
    const clickedOnEmpty = e.target === e.target.getStage()
    if (clickedOnEmpty) {
      selectLayers([])
      if (editingLayerId) setEditingLayerId(null)
    }
  }

  const handleSelectLayer = (layer: any, e?: any) => {
    if (isViewPanMode || currentTool !== 'pointer') return
    if (e) e.cancelBubble = true

    if (e?.evt?.shiftKey) {
      const exists = selectedLayerIds.includes(layer.id)
      selectLayers(
        exists ? selectedLayerIds.filter((id) => id !== layer.id) : [...selectedLayerIds, layer.id]
      )
      return
    }

    if (layer.groupId) {
      const grouped = layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id)
      selectLayers(grouped)
    } else {
      selectLayers([layer.id])
    }
  }

  const handleDragMove = (e: any, layer: any) => {
    const node = e.target
    let nextX = node.x()
    let nextY = node.y()

    if (gridSnap) {
      nextX = Math.round(nextX / 20) * 20
      nextY = Math.round(nextY / 20) * 20
      node.x(nextX)
      node.y(nextY)
    }

    const dx = nextX - layer.x
    const dy = nextY - layer.y

    const idsToMove = layer.groupId
      ? layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id)
      : selectedLayerIds.includes(layer.id)
      ? selectedLayerIds
      : []

    idsToMove.forEach((id) => {
      if (id === layer.id) return
      const otherNode = stageRef.current?.findOne('#layer-' + id)
      const originalLayer = layers.find((l) => l.id === id)
      if (otherNode && originalLayer) {
        otherNode.x(originalLayer.x + dx)
        otherNode.y(originalLayer.y + dy)
      }
    })
  }

  const handleDragEnd = (e: any, layer: any) => {
    const node = e.target
    let finalX = node.x()
    let finalY = node.y()

    if (gridSnap) {
      finalX = Math.round(finalX / 20) * 20
      finalY = Math.round(finalY / 20) * 20
      node.x(finalX)
      node.y(finalY)
    }

    const dx = finalX - layer.x
    const dy = finalY - layer.y

    const idsToMove = layer.groupId
      ? layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id)
      : selectedLayerIds.includes(layer.id)
      ? selectedLayerIds
      : [layer.id]

    if (idsToMove.length > 1 && idsToMove.includes(layer.id)) {
      pushHistory()
      idsToMove.forEach((id) => {
        const l = layers.find((ll) => ll.id === id)
        if (l) {
          updateLayer(id, { x: l.x + dx, y: l.y + dy }, true)
        }
      })
    } else {
      updateLayer(layer.id, { x: finalX, y: finalY })
    }
  }

  const handleMouseDown = (e: any) => {
    if (isViewPanMode) return
    checkDeselect(e)

    const stage = e.target.getStage()
    if (!stage) return
    const point = stage.getPointerPosition()
    if (!point) return

    const absoluteX = (point.x - stagePosition.x) / stageScale
    const absoluteY = (point.y - stagePosition.y) / stageScale
    const snapX = gridSnap ? Math.round(absoluteX / 20) * 20 : absoluteX
    const snapY = gridSnap ? Math.round(absoluteY / 20) * 20 : absoluteY

    // Placing Lyrics mode
    if (placingLyrics) {
      const blocks = placingLyrics.splitSections
        ? placingLyrics.text
            .split(/\n\n+/)
            .map((b) => b.trim())
            .filter(Boolean)
        : [placingLyrics.text]

      let curY = snapY
      const newLayers = blocks.map((block, idx) => {
        const yPos = curY
        const lineCount = block.split('\n').length
        curY += lineCount * 28 + 44
        return {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${idx}`,
          song_id: activeBoardId,
          type: 'TEXT' as const,
          content: {
            text: block,
            fontSize: 18,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            lineHeight: 1.6,
          },
          x: snapX,
          y: yPos,
          rotation: 0,
          z_index: layers.length + idx + 1,
          is_locked: false,
        }
      })
      addLayers(newLayers)
      setPlacingLyrics(null)
      return
    }

    // Placing Chord Progression mode
    if (placingChords) {
      const groupId = Math.random().toString(36).substring(2, 9)
      const newChords = placingChords.map((chord, index) => ({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${index}`,
        song_id: activeBoardId,
        type: 'CHORD' as const,
        rotation: 0,
        z_index: layers.length + index + 10,
        x: snapX + index * 78,
        y: snapY,
        is_locked: false,
        groupId,
        content: {
          chord,
          fontSize: 22,
          fill: '#2E8FA8',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      }))
      addLayers(newChords)
      setPlacingChords(null)
      return
    }

    // Drawing / Shapes
    if (
      currentTool === 'pencil' ||
      currentTool === 'eraser' ||
      currentTool === 'highlighter' ||
      currentTool.startsWith('shape-')
    ) {
      isDrawing.current = true
      const newLayerId = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
      currentLineId.current = newLayerId

      if (currentTool.startsWith('shape-')) {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'SHAPE',
          content: {
            shapeType: currentTool.replace('shape-', ''),
            stroke: pencilColor,
            strokeWidth: Math.max(2, pencilSize),
            fill: 'transparent',
          },
          x: snapX,
          y: snapY,
          width: 0,
          height: 0,
          rotation: 0,
          z_index: layers.length + 1,
          is_locked: false,
        })
      } else {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'DRAWING',
          content: {
            points: [0, 0],
            stroke: currentTool === 'highlighter' ? pencilColor + '66' : pencilColor,
            strokeWidth: currentTool === 'highlighter' ? pencilSize * 4 : pencilSize,
            isEraser: currentTool === 'eraser',
            isHighlighter: currentTool === 'highlighter',
          },
          x: absoluteX,
          y: absoluteY,
          rotation: 0,
          z_index: layers.length + 1,
          is_locked: false,
        })
      }
      return
    }

    // Chord Stamp
    if (currentTool === 'chord-stamp') {
      addLayer({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        song_id: activeBoardId,
        type: 'CHORD',
        rotation: 0,
        z_index: layers.length + 10,
        x: snapX,
        y: snapY,
        is_locked: false,
        content: {
          chord: activeChordStamp || 'C',
          fontSize: 22,
          fill: '#2E8FA8',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      })
    }
  }

  const handleMouseMove = (e: any) => {
    const stage = e.target.getStage()
    if (!stage) return
    const point = stage.getPointerPosition()
    if (!point) return

    if (placingLyrics || placingChords) {
      setScreenCursor({ x: point.x, y: point.y })
    }

    if (!isDrawing.current || !currentLineId.current) return

    const absoluteX = (point.x - stagePosition.x) / stageScale
    const absoluteY = (point.y - stagePosition.y) / stageScale

    const lineLayer = allLayers.find((l) => l.id === currentLineId.current)
    if (!lineLayer) return

    if (lineLayer.type === 'DRAWING') {
      const relX = absoluteX - lineLayer.x
      const relY = absoluteY - lineLayer.y
      const newPoints = [...lineLayer.content.points, relX, relY]
      updateLayer(
        currentLineId.current,
        { content: { ...lineLayer.content, points: newPoints } },
        true
      )
    } else if (lineLayer.type === 'SHAPE') {
      const newWidth = absoluteX - lineLayer.x
      const newHeight = absoluteY - lineLayer.y
      updateLayer(
        currentLineId.current,
        {
          width: gridSnap ? Math.round(newWidth / 20) * 20 : newWidth,
          height: gridSnap ? Math.round(newHeight / 20) * 20 : newHeight,
        },
        true
      )
    }
  }

  const handleMouseUp = () => {
    if (isDrawing.current) {
      isDrawing.current = false
      currentLineId.current = null
    }
  }

  // Inline Editor positioning — smartly sized for multiline lyrics, chords, and notes
  const editingLayer = editingLayerId ? layers.find((l) => l.id === editingLayerId) : null
  const editorRect = { x: 0, y: 0, width: 260, height: 48 }
  if (editingLayer) {
    editorRect.x = editingLayer.x * stageScale + stagePosition.x
    editorRect.y = editingLayer.y * stageScale + stagePosition.y
    if (editingLayer.type === 'NOTE') {
      editorRect.width = (editingLayer.width || 180) * stageScale
      editorRect.height = (editingLayer.height || 160) * stageScale
    } else if (editingLayer.type === 'CHORD') {
      editorRect.width = 110
      editorRect.height = (editingLayer.content.fontSize || 22) * stageScale * 1.6
    } else {
      const rawText = editingLayer.content.text || ''
      const textLines = rawText.split('\n')
      const maxLineLen = Math.max(24, ...textLines.map((ln: string) => ln.length))
      const fs = (editingLayer.content.fontSize || 18) * stageScale
      editorRect.width = Math.min(Math.max(maxLineLen * fs * 0.62 + 32, 300), size.width * 0.65 || 600)
      editorRect.height = Math.min(Math.max(textLines.length * fs * 1.6 + 24, 60), size.height * 0.62 || 420)
    }
  }

  // Active musical context for reactive chord transposing & display format
  const activeSong = songs.find((s) => s.id === currentSongId)
  const effectiveKey = activeSong?.original_key || boardKey || 'C'
  const effectiveTranspose = activeSong ? activeSong.transpose_steps || 0 : boardTranspose || 0
  const effectiveFormat = activeSong?.display_format || boardDisplayFormat || 'letters'

  // Cursor style
  const getCursorStyle = () => {
    if (placingLyrics || placingChords) return 'crosshair'
    if (isViewPanMode) return isStageDragging ? 'grabbing' : 'grab'
    if (currentTool === 'pencil' || currentTool === 'highlighter') return 'crosshair'
    if (currentTool === 'eraser') return 'cell'
    if (currentTool.startsWith('shape-') || currentTool === 'chord-stamp') return 'crosshair'
    return 'default'
  }

  return (
    <div
      className={cn(
        'w-full h-full overflow-hidden relative bg-transparent transition-all',
        isDragOver && 'ring-4 ring-inset ring-blue-500/40'
      )}
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        if (!isDragOver) setIsDragOver(true)
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsDragOver(false)
        if (mode === 'LIVE') return

        const stage = stageRef.current
        if (!stage) return
        const stageBox = stage.container().getBoundingClientRect()
        const rawPos = {
          x: (e.clientX - stageBox.left - stagePosition.x) / stageScale,
          y: (e.clientY - stageBox.top - stagePosition.y) / stageScale,
        }
        const pos = {
          x: gridSnap ? Math.round(rawPos.x / 20) * 20 : rawPos.x,
          y: gridSnap ? Math.round(rawPos.y / 20) * 20 : rawPos.y,
        }

        // Handle Song Drop — splits cleanly into editable section blocks!
        const droppedSongId = e.dataTransfer.getData('application/vnd.setlistmaster.song')
        if (droppedSongId) {
          const song = useLibraryStore.getState().songs.find((s) => s.id === droppedSongId)
          if (song) {
            const rawLyrics = (song.lyrics || '').trim()
            const blocks = rawLyrics
              ? rawLyrics
                  .split(/\n\n+/)
                  .map((b) => b.trim())
                  .filter(Boolean)
              : []

            const newLayers: any[] = [
              {
                id: `${Date.now()}-title`,
                song_id: activeBoardId,
                type: 'TEXT',
                content: {
                  text: `${song.title}${song.original_key ? `  (${song.original_key})` : ''}`,
                  fontSize: 24,
                  fill: '#1e293b',
                  fontFamily: 'Plus Jakarta Sans',
                  fontStyle: 'bold',
                },
                x: pos.x,
                y: pos.y,
                rotation: 0,
                z_index: layers.length + 1,
                is_locked: false,
              },
            ]

            let curY = pos.y + 46
            blocks.forEach((block, idx) => {
              const lines = block.split('\n').length
              newLayers.push({
                id: `${Date.now()}-sec-${idx}`,
                song_id: activeBoardId,
                type: 'TEXT',
                content: {
                  text: block,
                  fontSize: 17,
                  fill: '#1e293b',
                  fontFamily: 'Plus Jakarta Sans',
                  lineHeight: 1.6,
                },
                x: pos.x,
                y: curY,
                rotation: 0,
                z_index: layers.length + idx + 2,
                is_locked: false,
              })
              curY += lines * 28 + 38
            })

            addLayers(newLayers)
            setCurrentTool('pointer')
          }
          return
        }

        // Handle Cue / Section / Chord Drop from Right Panel
        const dropType = e.dataTransfer.getData('application/vnd.setlistmaster.kind')
        const chordString = e.dataTransfer.getData('text/plain')
        if (chordString) {
          if (dropType === 'cue' || dropType === 'section') {
            addLayer({
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              song_id: activeBoardId,
              type: 'TEXT',
              content: {
                text: chordString,
                fontSize: dropType === 'section' ? 16 : 15,
                fill: dropType === 'section' ? '#7c3aed' : '#0f766e',
                fontFamily: 'Plus Jakarta Sans',
                fontStyle: 'bold',
              },
              x: pos.x,
              y: pos.y,
              rotation: 0,
              z_index: layers.length + 1,
              is_locked: false,
            })
          } else {
            addLayer({
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              song_id: activeBoardId,
              type: 'CHORD',
              content: {
                chord: chordString,
                fontSize: 22,
                fill: '#2563eb',
                fontFamily: 'JetBrains Mono',
                fontStyle: 'bold',
              },
              x: pos.x,
              y: pos.y,
              rotation: 0,
              z_index: layers.length + 10,
              is_locked: false,
            })
          }
          setCurrentTool('pointer')
        }
      }}
    >
      {/* Floating Format Menu (Edit mode only) */}
      {mode === 'EDIT' && !isViewPanMode && (
        <FloatingFormatMenu onRequestEdit={(id) => setEditingLayerId(id)} />
      )}

      {/* Sleek Floating Placement Banner & Compact Cursor Badge (Replaces ugly cursor wall of text!) */}
      {(placingLyrics || placingChords) && (
        <>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-auto animate-dock-pop">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#2F312E]/95 text-[#FAF9F6] shadow-2xl border border-[#3B3E36] backdrop-blur-xl">
              <div className="w-7 h-7 rounded-xl bg-[#E85A3C]/20 text-[#F55D3E] flex items-center justify-center">
                {placingChords ? <Music className="w-4 h-4" /> : <MousePointerClick className="w-4 h-4" />}
              </div>
              <div className="text-xs">
                <p className="font-bold">
                  {placingLyrics
                    ? `Plasează versurile: "${placingLyrics.title}"`
                    : `Plasează progresia: ${placingChords?.join('  •  ')}`}
                </p>
                <p className="text-[11px] text-[#D8DAD3]">
                  Dă click oriunde pe tablă pentru a plasa curat
                </p>
              </div>
              <button
                onClick={() => {
                  setPlacingLyrics(null)
                  setPlacingChords(null)
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF9F6] transition-colors"
                title="Anulează (ESC)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {screenCursor.x > 0 && screenCursor.y > 0 && (
            <div
              className="pointer-events-none absolute z-40 px-3 py-1.5 rounded-xl bg-[#E85A3C]/95 text-white text-xs font-bold shadow-lg border border-[#F55D3E]/50 backdrop-blur-md transition-transform duration-75"
              style={{
                left: `${screenCursor.x + 16}px`,
                top: `${screenCursor.y + 16}px`,
              }}
            >
              {placingLyrics
                ? `♪ ${placingLyrics.title}`
                : placingChords?.join('  ')}
            </div>
          )}
        </>
      )}

      {/* Subtle View/Pan Mode Indicator */}
      {mode === 'EDIT' && isViewPanMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-dock-pop">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#566246]/95 text-[#F1F2EB] text-xs font-bold shadow-lg backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-[#F7CB15] animate-pulse" />
            Mod Vizualizare — Mută tabla liber fără a atinge elementele
          </div>
        </div>
      )}

      <Stage
        style={{ cursor: getCursorStyle() }}
        ref={stageRef}
        width={size.width}
        height={size.height}
        scaleX={stageScale}
        scaleY={stageScale}
        x={stagePosition.x}
        y={stagePosition.y}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchMove={handleMouseMove}
        onTouchEnd={handleMouseUp}
        draggable={isViewPanMode || (currentTool === 'pointer' && !placingLyrics && !placingChords)}
        onDragStart={(e) => {
          if (e.target === e.target.getStage()) {
            setIsStageDragging(true)
          }
        }}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) {
            setIsStageDragging(false)
            setStageConfig({
              position: { x: e.target.x(), y: e.target.y() },
            })
          }
        }}
      >
        <Layer>
          {layers.map((layer) => {
            const canInteract = !isViewPanMode && currentTool === 'pointer'
            const isDraggable = canInteract && !layer.is_locked

            if (layer.type === 'TEXT') {
              const resolvedFill = resolveAdaptiveColor(layer.content.fill, isDarkCanvas)
              return (
                <Text
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  text={layer.id === editingLayerId ? '' : layer.content.text || ''}
                  fontSize={layer.content.fontSize || 18}
                  lineHeight={layer.content.lineHeight || 1.6}
                  fill={resolvedFill}
                  fontFamily={layer.content.fontFamily || 'Plus Jakarta Sans'}
                  fontStyle={layer.content.fontStyle || 'normal'}
                  listening={!isViewPanMode}
                  draggable={isDraggable}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (canInteract && !layer.is_locked) {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                />
              )
            }

            if (layer.type === 'CHORD') {
              let displayStr = layer.content.chord || ''
              if (displayStr) {
                const parsed = parseChord(displayStr)
                if (parsed) {
                  const songMatch = songs.find((s) => s.id === layer.song_id)
                  const tSteps = songMatch ? songMatch.transpose_steps || 0 : effectiveTranspose
                  const tKey = songMatch?.original_key || effectiveKey
                  const fmt = layer.content.display_format || (songMatch?.display_format || effectiveFormat)
                  displayStr = formatChord(parsed, tSteps, tKey, fmt)
                }
              }

              const chordFill =
                isDarkCanvas && (layer.content.fill === '#2563eb' || layer.content.fill === '#2E8FA8' || !layer.content.fill)
                  ? '#76BED0'
                  : resolveAdaptiveColor(layer.content.fill || '#2E8FA8', isDarkCanvas, '#2E8FA8', '#76BED0')
              const fs = layer.content.fontSize || 22
              const pillWidth = Math.max(displayStr.length * fs * 0.68 + 16, 36)
              const pillHeight = fs * 1.45

              return (
                <Group
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  listening={!isViewPanMode}
                  draggable={isDraggable}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (canInteract && !layer.is_locked) {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                >
                  {layer.id !== editingLayerId && (
                    <>
                      <Rect
                        x={-8}
                        y={-4}
                        width={pillWidth}
                        height={pillHeight}
                        cornerRadius={10}
                        fill={isDarkCanvas ? 'rgba(118, 190, 208, 0.16)' : 'rgba(118, 190, 208, 0.2)'}
                        stroke={
                          selectedLayerIds.includes(layer.id)
                            ? '#E85A3C'
                            : isDarkCanvas
                            ? 'rgba(118, 190, 208, 0.35)'
                            : 'rgba(46, 143, 168, 0.28)'
                        }
                        strokeWidth={selectedLayerIds.includes(layer.id) ? 1.8 : 1}
                      />
                      <Text
                        text={displayStr}
                        fontSize={fs}
                        fill={chordFill}
                        fontFamily={layer.content.fontFamily || 'JetBrains Mono'}
                        fontStyle={layer.content.fontStyle || 'bold'}
                      />
                    </>
                  )}
                </Group>
              )
            }

            if (layer.type === 'SHAPE') {
              const { shapeType, stroke, strokeWidth, fill } = layer.content
              const w = layer.width || 0
              const h = layer.height || 0
              const resolvedStroke = resolveAdaptiveColor(stroke, isDarkCanvas, '#1e293b', '#e2e8f0')

              const shapeProps: any = {
                stroke: resolvedStroke,
                strokeWidth: strokeWidth || 2.5,
                fill: fill || 'transparent',
                cornerRadius: shapeType === 'rect' ? 12 : undefined,
              }

              let ShapeComponent: any = null
              if (shapeType === 'rect') {
                ShapeComponent = Rect
                shapeProps.width = w
                shapeProps.height = h
              } else if (shapeType === 'ellipse') {
                ShapeComponent = Ellipse
                shapeProps.radiusX = Math.abs(w / 2)
                shapeProps.radiusY = Math.abs(h / 2)
                shapeProps.offsetX = -w / 2
                shapeProps.offsetY = -h / 2
              } else if (shapeType === 'arrow') {
                ShapeComponent = Arrow
                shapeProps.points = [0, 0, w, h]
                shapeProps.pointerLength = 14
                shapeProps.pointerWidth = 14
                shapeProps.fill = resolvedStroke
              }

              if (!ShapeComponent) return null

              return (
                <ShapeComponent
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  listening={!isViewPanMode}
                  draggable={isDraggable}
                  onDragMove={(e: any) => handleDragMove(e, layer)}
                  onDragEnd={(e: any) => handleDragEnd(e, layer)}
                  onClick={(e: any) => handleSelectLayer(layer, e)}
                  onTap={(e: any) => handleSelectLayer(layer, e)}
                  {...shapeProps}
                />
              )
            }

            if (layer.type === 'DRAWING') {
              const resolvedStroke = layer.content.isHighlighter
                ? layer.content.stroke
                : resolveAdaptiveColor(layer.content.stroke, isDarkCanvas, '#1e293b', '#f1f5f9')
              return (
                <Line
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x || 0}
                  y={layer.y || 0}
                  points={layer.content.points || []}
                  stroke={resolvedStroke}
                  strokeWidth={layer.content.strokeWidth || 4}
                  tension={0.45}
                  lineCap="round"
                  lineJoin="round"
                  globalCompositeOperation={layer.content.isEraser ? 'destination-out' : 'source-over'}
                  listening={!isViewPanMode}
                  draggable={isDraggable}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                />
              )
            }

            if (layer.type === 'NOTE') {
              const noteW = layer.width || 180
              const noteH = layer.height || 160
              return (
                <Group
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  listening={!isViewPanMode}
                  draggable={isDraggable}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (canInteract && !layer.is_locked) {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                >
                  <Rect
                    width={noteW}
                    height={noteH}
                    fill={layer.content.fill || '#FEF08A'}
                    shadowColor={isDarkCanvas ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.12)'}
                    shadowBlur={18}
                    shadowOffsetY={6}
                    cornerRadius={14}
                    stroke={selectedLayerIds.includes(layer.id) ? '#2563eb' : 'rgba(0,0,0,0.06)'}
                    strokeWidth={selectedLayerIds.includes(layer.id) ? 2 : 1}
                  />
                  <Text
                    text={layer.id === editingLayerId ? '' : layer.content.text || ''}
                    width={noteW - 24}
                    height={noteH - 24}
                    x={12}
                    y={12}
                    fontSize={14}
                    lineHeight={1.5}
                    fontFamily="Plus Jakarta Sans"
                    fontStyle="500"
                    fill="#1f2937"
                    align="center"
                    verticalAlign="middle"
                  />
                </Group>
              )
            }

            return null
          })}

          <Transformer
            ref={trRef}
            borderStroke="#E85A3C"
            borderStrokeWidth={1.5}
            anchorStroke="#E85A3C"
            anchorFill="#FAF9F6"
            anchorSize={8}
            anchorCornerRadius={4}
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 30 || newBox.height < 30) return oldBox
              return newBox
            }}
            onTransformEnd={() => {
              const nodes = trRef.current?.nodes() || []
              nodes.forEach((node: any) => {
                const id = node.id().replace('layer-', '')
                const layer = allLayers.find((l) => l.id === id)
                if (layer) {
                  const scaleX = node.scaleX()
                  const scaleY = node.scaleY()

                  if (layer.type === 'TEXT' || layer.type === 'CHORD') {
                    const newFontSize = Math.max(
                      10,
                      Math.round((layer.content.fontSize || 18) * ((scaleX + scaleY) / 2))
                    )
                    updateLayer(id, {
                      x: node.x(),
                      y: node.y(),
                      rotation: node.rotation(),
                      content: { ...layer.content, fontSize: newFontSize },
                    })
                  } else {
                    updateLayer(id, {
                      x: node.x(),
                      y: node.y(),
                      rotation: node.rotation(),
                      width: (layer.width || 180) * scaleX,
                      height: (layer.height || 160) * scaleY,
                    })
                  }
                  node.scaleX(1)
                  node.scaleY(1)
                }
              })
            }}
          />
        </Layer>
      </Stage>

      {/* Smooth Inline Text Editor Overlay */}
      {editingLayer &&
        (editingLayer.type === 'TEXT' || editingLayer.type === 'NOTE' || editingLayer.type === 'CHORD') && (
          <InlineTextEditor
            x={editorRect.x}
            y={editorRect.y}
            width={editorRect.width}
            height={editorRect.height}
            text={
              editingLayer.type === 'CHORD'
                ? editingLayer.content.chord || ''
                : editingLayer.content.text || ''
            }
            fontSize={
              editingLayer.content.fontSize ||
              (editingLayer.type === 'NOTE' ? 14 : editingLayer.type === 'CHORD' ? 22 : 18)
            }
            fontFamily={editingLayer.content.fontFamily || 'Plus Jakarta Sans'}
            fontStyle={editingLayer.content.fontStyle || 'normal'}
            lineHeight={editingLayer.content.lineHeight || 1.6}
            color={resolveAdaptiveColor(
              editingLayer.content.fill,
              isDarkCanvas,
              editingLayer.type === 'CHORD' ? '#2563eb' : '#1e293b',
              editingLayer.type === 'CHORD' ? '#60a5fa' : '#f1f5f9'
            )}
            stageScale={stageScale}
            isNote={editingLayer.type === 'NOTE'}
            isChord={editingLayer.type === 'CHORD'}
            isDarkCanvas={isDarkCanvas}
            onChange={(newText) => {
              if (editingLayer.type === 'CHORD') {
                updateLayer(
                  editingLayer.id,
                  { content: { ...editingLayer.content, chord: newText } },
                  true
                )
              } else {
                updateLayer(
                  editingLayer.id,
                  { content: { ...editingLayer.content, text: newText } },
                  true
                )
              }
            }}
            onBlur={() => {
              pushHistory()
              setEditingLayerId(null)
            }}
          />
        )}
    </div>
  )
}
