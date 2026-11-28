'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Stage, Layer, Text, Rect, Line, Group, Transformer, Ellipse, Arrow } from 'react-konva'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { parseChord, formatChord } from '@/lib/chordEngine'
import Konva from 'konva'
import InlineTextEditor from './InlineTextEditor'

export default function CanvasBoard({ songId }: { songId?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<any>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null)
  // Drawing state
  const isDrawing = useRef(false)
  const currentLineId = useRef<string | null>(null)
  const trRef = useRef<any>(null)

  const {
    layers: allLayers,
    stageScale,
    stagePosition,
    setStageConfig,
    selectLayers,
    currentTool,
    updateLayer,
    removeLayer,
    addLayer,
    selectedLayerIds,
    pencilSize,
    pencilColor,
    gridSnap
  } = useCanvasStore()

  const { currentSongId, currentSetlistId, currentBoardId, mode } = useWorkspaceStore()
  const activeBoardId = songId || currentBoardId || currentSetlistId || currentSongId || 'default'
  
  // Show all layers for the active board
  const layers = allLayers.filter(l => l.song_id === activeBoardId)
  
  const placingLyrics = useCanvasStore(state => state.placingLyrics)
  const setPlacingLyrics = useCanvasStore(state => state.setPlacingLyrics)
  const placingChords = useCanvasStore(state => state.placingChords)
  const setPlacingChords = useCanvasStore(state => state.setPlacingChords)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setSize({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        })
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingLayerId) return
      if (selectedLayerIds.length > 0 && (e.key === 'Delete' || e.key === 'Backspace')) {
        selectedLayerIds.forEach(id => removeLayer(id))
        selectLayers([])
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedLayerIds, editingLayerId, removeLayer, selectLayers])

  const handleWheel = (e: any) => {
    if (mode === 'LIVE') return // Let browser scroll handle Live mode naturally
    
    e.evt.preventDefault()

    const scaleBy = 1.05
    const stage = e.target.getStage()
    if (!stage) return

    const oldScale = stage.scaleX()
    const mousePointTo = {
      x: stage.getPointerPosition()!.x / oldScale - stage.x() / oldScale,
      y: stage.getPointerPosition()!.y / oldScale - stage.y() / oldScale,
    }

    if (e.evt.ctrlKey || e.evt.metaKey) {
      const newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy

      setStageConfig({
        scale: newScale,
        position: {
          x: -(mousePointTo.x - stage.getPointerPosition()!.x / newScale) * newScale,
          y: -(mousePointTo.y - stage.getPointerPosition()!.y / newScale) * newScale,
        },
      })
    } else {
      setStageConfig({
        position: {
          x: stage.x() - e.evt.deltaX,
          y: stage.y() - e.evt.deltaY,
        }
      })
    }
  }

  const checkDeselect = (e: any) => {
    const clickedOnEmpty = e.target === e.target.getStage()
    if (clickedOnEmpty) {
      selectLayers([])
      if (editingLayerId) {
        setEditingLayerId(null)
      }
    }
  }

  const handleSelectLayer = (layer: any, e?: any) => {
    if (currentTool !== 'pointer') return
    if (e) e.cancelBubble = true
    
    // Auto-select grouped layers
    if (layer.groupId) {
      const groupedLayers = layers.filter(l => l.groupId === layer.groupId).map(l => l.id)
      selectLayers(groupedLayers)
    } else {
      selectLayers([layer.id])
    }
  }

  const handleDragMove = (e: any, layer: any) => {
    const node = e.target
    let dx = node.x() - layer.x;
    let dy = node.y() - layer.y;

    if (gridSnap) {
      dx = Math.round((layer.x + dx) / 20) * 20 - layer.x;
      dy = Math.round((layer.y + dy) / 20) * 20 - layer.y;
    }

    
    const idsToMove = layer.groupId 
      ? layers.filter(l => l.groupId === layer.groupId).map(l => l.id)
      : selectedLayerIds.includes(layer.id) ? selectedLayerIds : []
      
    idsToMove.forEach(id => {
      if (id === layer.id) return
      const otherNode = stageRef.current?.findOne('#layer-' + id)
      const originalLayer = layers.find(l => l.id === id)
      if (otherNode && originalLayer) {
        otherNode.x(originalLayer.x + dx)
        otherNode.y(originalLayer.y + dy)
      }
    })
  }

  const handleDragEnd = (e: any, layer: any) => {
    const node = e.target
    let dx = node.x() - layer.x;
    let dy = node.y() - layer.y;

    if (gridSnap) {
      dx = Math.round((layer.x + dx) / 20) * 20 - layer.x;
      dy = Math.round((layer.y + dy) / 20) * 20 - layer.y;
    }

    
    const idsToMove = layer.groupId 
      ? layers.filter(l => l.groupId === layer.groupId).map(l => l.id)
      : selectedLayerIds.includes(layer.id) ? selectedLayerIds : [layer.id]
      
    if (idsToMove.length > 1 && idsToMove.includes(layer.id)) {
      idsToMove.forEach(id => {
        const l = layers.find(ll => ll.id === id)
        if (l) {
          updateLayer(id, { x: l.x + dx, y: l.y + dy })
        }
      })
    } else {
      updateLayer(layer.id, { x: node.x(), y: node.y() })
    }
  }

  useEffect(() => {
    if (trRef.current && stageRef.current) {
      const nodes = selectedLayerIds
        .map(id => stageRef.current.findOne('#layer-' + id))
        .filter(Boolean)
      trRef.current.nodes(nodes)
      trRef.current.getLayer().batchDraw()
    }
  }, [selectedLayerIds, layers])

  const handleMouseDown = (e: any) => {
    checkDeselect(e)

    if (placingLyrics) {
      const stage = e.target.getStage()
      if (!stage) return

      const point = stage.getPointerPosition()!
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale

      addLayer({
        id: Math.random().toString(36).substring(2, 9),
        song_id: activeBoardId,
        type: 'TEXT',
        content: { text: placingLyrics.text, fontSize: 16, fill: '#1c1c1c', fontFamily: 'Inter' },
        x: absoluteX,
        y: absoluteY,
        rotation: 0,
        z_index: layers.length,
        is_locked: false,
      })
      setPlacingLyrics(null)
      return
    }

    if (placingChords) {
      const stage = e.target.getStage()
      if (!stage) return

      const point = stage.getPointerPosition()!
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale

      const groupId = Math.random().toString(36).substring(2, 9)
      
      placingChords.forEach((chord, index) => {
        const layerId = Date.now().toString() + index
        addLayer({
          id: layerId,
          song_id: activeBoardId,
          type: 'CHORD',
          rotation: 0,
          z_index: 10,
          x: absoluteX + index * 80, 
          y: absoluteY,
          is_locked: false,
          groupId,
          content: {
            chord: chord,
            display_format: 'letters',
            fontSize: 24,
            fill: '#3b82f6',
            fontFamily: 'Inter',
          }
        })
      })

      setPlacingChords(null)
      return
    }

    
    if (currentTool === 'pencil' || currentTool === 'eraser' || currentTool === 'highlighter' || currentTool.startsWith('shape-')) {
      isDrawing.current = true
      const stage = e.target.getStage()
      if (!stage) return

      const point = stage.getPointerPosition()!
      const newLayerId = Math.random().toString(36).substring(2, 9)
      currentLineId.current = newLayerId
      
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale

      const snapX = gridSnap ? Math.round(absoluteX / 20) * 20 : absoluteX
      const snapY = gridSnap ? Math.round(absoluteY / 20) * 20 : absoluteY

      if (currentTool.startsWith('shape-')) {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'SHAPE',
          content: { 
            shapeType: currentTool.replace('shape-', ''),
            stroke: pencilColor,
            strokeWidth: pencilSize,
            fill: 'transparent'
          },
          x: snapX,
          y: snapY,
          width: 0,
          height: 0,
          rotation: 0,
          z_index: layers.length,
          is_locked: false,
        })
      } else {
        addLayer({
          id: newLayerId,
          song_id: activeBoardId,
          type: 'DRAWING',
          content: { 
            points: [absoluteX, absoluteY], 
            stroke: currentTool === 'highlighter' ? pencilColor + '66' : pencilColor, // 66 is ~40% opacity hex
            strokeWidth: currentTool === 'highlighter' ? pencilSize * 3 : pencilSize,
            isEraser: currentTool === 'eraser',
            isHighlighter: currentTool === 'highlighter'
          },
          x: absoluteX, // Drawing shouldn't snap strictly to grid at start otherwise it jumps
          y: absoluteY,
          rotation: 0,
          z_index: layers.length,
          is_locked: false,
        })
      }
    } else if (currentTool === 'chord-stamp') {
      const stage = e.target.getStage()
      if (!stage) return
      const point = stage.getPointerPosition()!
      const absoluteX = (point.x - stagePosition.x) / stageScale
      const absoluteY = (point.y - stagePosition.y) / stageScale
      const snapX = gridSnap ? Math.round(absoluteX / 20) * 20 : absoluteX
      const snapY = gridSnap ? Math.round(absoluteY / 20) * 20 : absoluteY

      addLayer({
        id: Math.random().toString(36).substring(2, 9),
        song_id: activeBoardId,
        type: 'CHORD',
        rotation: 0,
        z_index: layers.length,
        x: snapX,
        y: snapY,
        is_locked: false,
        content: {
          chord: 'C',
          display_format: 'letters',
          fontSize: 24,
          fill: '#3b82f6',
          fontFamily: 'Inter',
        }
      })
    } else if (currentTool === 'text') {
       // if clicking on empty stage with text tool, we could spawn text, but for now we have the button
    }
  }

  const handleMouseMove = (e: any) => {
    const stage = e.target.getStage()
    if (!stage) return

    const point = stage.getPointerPosition()!
    const absoluteX = (point.x - stagePosition.x) / stageScale
    const absoluteY = (point.y - stagePosition.y) / stageScale
    
    if (placingLyrics || placingChords) {
      setMousePos({ x: absoluteX, y: absoluteY })
    }

    
    if (!isDrawing.current || !currentLineId.current) return

    const lineLayer = layers.find(l => l.id === currentLineId.current)
    if (!lineLayer) return

    if (lineLayer.type === 'DRAWING') {
      const newPoints = [...lineLayer.content.points, absoluteX, absoluteY]
      updateLayer(currentLineId.current, {
        content: { ...lineLayer.content, points: newPoints }
      })
    } else if (lineLayer.type === 'SHAPE') {
      const newWidth = absoluteX - lineLayer.x
      const newHeight = absoluteY - lineLayer.y
      updateLayer(currentLineId.current, {
        width: gridSnap ? Math.round(newWidth / 20) * 20 : newWidth,
        height: gridSnap ? Math.round(newHeight / 20) * 20 : newHeight
      })
    }
  }

  const handleMouseUp = () => {
    isDrawing.current = false
    currentLineId.current = null
  }

  // Find the layer we are currently editing
  const editingLayer = editingLayerId ? layers.find(l => l.id === editingLayerId) : null

  // Calculate position of the text editor over the canvas
  const editorStyle = { x: 0, y: 0, width: 0, height: 0 }
  if (editingLayer) {
    editorStyle.x = editingLayer.x * stageScale + stagePosition.x
    editorStyle.y = editingLayer.y * stageScale + stagePosition.y
    if (editingLayer.type === 'NOTE') {
      editorStyle.width = (editingLayer.width || 150) * stageScale
      editorStyle.height = (editingLayer.height || 150) * stageScale
    } else {
      editorStyle.width = (editingLayer.content.text?.length || 10) * (editingLayer.content.fontSize || 24) * 0.6
      editorStyle.height = (editingLayer.content.fontSize || 24) * 1.5
    }
  }

  // Keyboard navigation for layers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if editing text
      if (editingLayerId || document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') {
        return
      }

      const selectedLayers = layers.filter(l => selectedLayerIds.includes(l.id))
      
      // Delete selected layers (handled by useCanvasStore already maybe? let's add it here for safety if not)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        selectedLayerIds.forEach(id => removeLayer(id))
        return
      }

      // If no layers selected, nothing to do for arrow/tab
      if (selectedLayers.length === 0) return

      // Micro-adjustments (Arrow keys)
      if (e.key.startsWith('Arrow')) {
        e.preventDefault() // prevent scrolling
        const step = e.shiftKey ? 10 : 1 // 1px normal, 10px with shift
        
        selectedLayers.forEach(layer => {
          let dx = 0, dy = 0
          if (e.key === 'ArrowUp') dy = -step
          if (e.key === 'ArrowDown') dy = step
          if (e.key === 'ArrowLeft') dx = -step
          if (e.key === 'ArrowRight') dx = step
          
          updateLayer(layer.id, {
            x: layer.x + dx,
            y: layer.y + dy
          })
        })
        return
      }

      // Tab navigation between chords
      if (e.key === 'Tab') {
        e.preventDefault()
        
        // Find all CHORD layers sorted by Y, then X
        const chordLayers = layers
          .filter(l => l.type === 'CHORD' && l.song_id === activeBoardId)
          .sort((a, b) => {
            // Group by lines (approximate Y within 20px)
            if (Math.abs(a.y - b.y) < 20) {
              return a.x - b.x // Left to right
            }
            return a.y - b.y // Top to bottom
          })

        if (chordLayers.length === 0) return

        const currentId = selectedLayerIds[0]
        const currentIndex = chordLayers.findIndex(l => l.id === currentId)
        
        let nextIndex = 0
        if (currentIndex !== -1) {
          if (e.shiftKey) {
            nextIndex = (currentIndex - 1 + chordLayers.length) % chordLayers.length
          } else {
            nextIndex = (currentIndex + 1) % chordLayers.length
          }
        }
        
        selectLayers([chordLayers[nextIndex].id])
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [layers, selectedLayerIds, editingLayerId, removeLayer, selectLayers, updateLayer, activeBoardId])

  return (
    <div 
        className="w-full h-full overflow-hidden relative bg-transparent" 
        ref={containerRef}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }}
        onDrop={(e) => {
          e.preventDefault()
          
          const stage = stageRef.current
          if (!stage) return
          const stageBox = stage.container().getBoundingClientRect()
          const pos = {
            x: (e.clientX - stageBox.left - stagePosition.x) / stageScale,
            y: (e.clientY - stageBox.top - stagePosition.y) / stageScale
          }

          // Handle Song Drop
          const droppedSongId = e.dataTransfer.getData('application/vnd.setlistmaster.song')
          if (droppedSongId && currentTool === 'pointer') {
            const { useLibraryStore } = require('@/store/useLibraryStore')
            const song = useLibraryStore.getState().songs.find((s: any) => s.id === droppedSongId)
            if (song) {
              const contentText = `${song.title}\n\n${song.lyrics || ''}`
              addLayer({
                id: Date.now().toString(),
                song_id: activeBoardId,
                type: 'TEXT',
                content: { text: contentText, fontSize: 16, fill: '#1c1c1c', fontFamily: 'Inter' },
                x: pos.x,
                y: pos.y,
                rotation: 0,
                z_index: layers.length,
                is_locked: false
              })
            }
            return
          }

          // Handle Chord Drop
          const chordString = e.dataTransfer.getData('text/plain')
          if (chordString && currentTool === 'pointer') {
            addLayer({
              id: Date.now().toString(),
              song_id: activeBoardId,
              type: 'CHORD',
              content: { chord: chordString, display_format: 'letters' },
              x: pos.x,
              y: pos.y,
              rotation: 0,
              z_index: layers.length,
              is_locked: false
            })
          }
        }}
      >
      <Stage
        style={{
          cursor: currentTool === 'pencil' 
            ? `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%23${pencilColor.replace('#', '')}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>') 2 22, crosshair`
            : currentTool === 'eraser'
            ? `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%23ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>') 5 20, cell`
            : undefined
        }}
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
        draggable={mode !== 'LIVE' && currentTool === 'pointer'}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) {
            setStageConfig({
              position: { x: e.target.x(), y: e.target.y() },
            })
          }
        }}
      >
        <Layer>
          {/* Example static content for now */}
          <Text text="Test Canvas. Scroll to Pan, Ctrl+Scroll to Zoom." x={50} y={50} fontSize={24} fill="gray" />
          
          {layers.map((layer) => {
            if (layer.type === 'TEXT') {
              return (
                <Text
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  text={layer.id === editingLayerId ? '' : layer.content.text || ''}
                  fontSize={layer.content.fontSize || 24}
                  fill={layer.content.fill || '#000000'}
                  fontFamily={layer.content.fontFamily || 'Inter'}
                  draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (currentTool === 'pointer') {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                />
              )
            } else if (layer.type === 'CHORD') {
              // Parse and format the chord using chordEngine and song settings
              let displayStr = layer.content.chord || ''
              if (displayStr) {
                const parsed = parseChord(displayStr)
                if (parsed) {
                  const song = useLibraryStore.getState().songs.find(s => s.id === (layer.song_id || currentSongId))
                  const transpose_steps = song?.transpose_steps || 0
                  const targetKey = song?.original_key || 'C'
                  const display_format = layer.content.display_format || song?.display_format || 'letters'
                  
                  displayStr = formatChord(parsed, transpose_steps, targetKey, display_format)
                }
              }

              return (
                <Group key={layer.id} id={`layer-${layer.id}`} x={layer.x} y={layer.y} rotation={layer.rotation || 0} draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}>
                  <Text
                    text={layer.id === editingLayerId ? '' : displayStr}
                  fontSize={layer.content.fontSize || 20}
                  fill={layer.content.fill || '#3b82f6'}
                  fontFamily={layer.content.fontFamily || 'Inter'}
                  fontStyle={layer.content.fontStyle || 'bold'}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (currentTool === 'pointer') {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                />
              </Group>
            )
          
            } else if (layer.type === 'SHAPE') {
              const { shapeType, stroke, strokeWidth, fill } = layer.content
              const w = layer.width || 0
              const h = layer.height || 0
              
              let ShapeComponent = null
              let shapeProps: any = {
                stroke: stroke || '#000000',
                strokeWidth: strokeWidth || 2,
                fill: fill || 'transparent'
              }

              if (shapeType === 'rect') {
                ShapeComponent = Rect
                shapeProps.width = w
                shapeProps.height = h
              } else if (shapeType === 'ellipse') {
                ShapeComponent = Ellipse
                shapeProps.radiusX = Math.abs(w / 2)
                shapeProps.radiusY = Math.abs(h / 2)
                // Konva ellipse x,y is center, so we shift it
                shapeProps.offsetX = -w / 2
                shapeProps.offsetY = -h / 2
              } else if (shapeType === 'arrow') {
                ShapeComponent = Arrow
                shapeProps.points = [0, 0, w, h]
                shapeProps.pointerLength = 15
                shapeProps.pointerWidth = 15
              }

              if (!ShapeComponent) return null

              return (
                <ShapeComponent
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e: any) => handleDragMove(e, layer)}
                  onDragEnd={(e: any) => handleDragEnd(e, layer)}
                  onClick={(e: any) => handleSelectLayer(layer, e)}
                  onTap={(e: any) => handleSelectLayer(layer, e)}
                  {...shapeProps}
                />
              )
            } else if (layer.type === 'DRAWING') {
              return (
                <Line
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  points={layer.content.points || []}
                  stroke={layer.content.stroke || '#000000'}
                  strokeWidth={layer.content.strokeWidth || 5}
                  tension={0.5}
                  lineCap="round"
                  lineJoin="round"
                  globalCompositeOperation={layer.content.isEraser ? 'destination-out' : 'source-over'}
                  draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                />
              )
            } else if (layer.type === 'NOTE') {
              return (
                <Group
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  x={layer.x}
                  y={layer.y}
                  rotation={layer.rotation || 0}
                  draggable={!layer.is_locked && currentTool === 'pointer'}
                  onDragMove={(e) => handleDragMove(e, layer)}
                  onDragEnd={(e) => handleDragEnd(e, layer)}
                  onClick={(e) => handleSelectLayer(layer, e)}
                  onTap={(e) => handleSelectLayer(layer, e)}
                  onDblClick={(e) => {
                    if (currentTool === 'pointer') {
                      e.cancelBubble = true
                      setEditingLayerId(layer.id)
                    }
                  }}
                >
                  <Rect
                    width={layer.width || 150}
                    height={layer.height || 150}
                    fill={layer.content.fill || '#FEF08A'}
                    shadowColor="rgba(0,0,0,0.1)"
                    shadowBlur={10}
                    shadowOffsetY={4}
                    cornerRadius={2}
                    stroke={selectedLayerIds.includes(layer.id) ? '#3b82f6' : undefined}
                    strokeWidth={selectedLayerIds.includes(layer.id) ? 2 : 0}
                  />
                  <Text
                    text={layer.id === editingLayerId ? '' : layer.content.text || ''}
                    width={(layer.width || 150) - 20}
                    height={(layer.height || 150) - 20}
                    x={10}
                    y={10}
                    fontSize={14}
                    fontFamily="Inter"
                    fill="#374151"
                    align="center"
                    verticalAlign="middle"
                  />
                  {selectedLayerIds.includes(layer.id) && (
                    <Group 
                      x={(layer.width || 150) - 15} y={-10} 
                      onClick={(e) => {
                        e.cancelBubble = true
                        removeLayer(layer.id)
                      }}
                      onTap={(e) => {
                        e.cancelBubble = true
                        removeLayer(layer.id)
                      }}
                    >
                      <Rect width={24} height={24} fill="#ef4444" cornerRadius={12} />
                      <Text text="✕" x={7.5} y={5} fill="white" fontSize={14} fontStyle="bold" />
                    </Group>
                  )}
                </Group>
              )
            }
            return null
          })}

          {placingLyrics && (
            <Group x={mousePos.x} y={mousePos.y} opacity={0.5}>
              <Text 
                text={placingLyrics.text} 
                fontSize={16} 
                fill="#1c1c1c" 
                fontFamily="Inter" 
              />
              <Rect 
                width={200} 
                height={50} 
                stroke="#3b82f6" 
                strokeWidth={2} 
                dash={[5, 5]} 
              />
            </Group>
          )}

          {placingChords && (
            <Group x={mousePos.x} y={mousePos.y} opacity={0.6}>
              {placingChords.map((chord, i) => (
                <Text 
                  key={i}
                  text={chord} 
                  x={i * 80}
                  fontSize={24} 
                  fill="#3b82f6" 
                  fontFamily="Inter" 
                  fontStyle="bold"
                />
              ))}
            </Group>
          )}
          
          <Transformer 
            ref={trRef} 
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 30 || newBox.height < 30) return oldBox
              return newBox
            }}
            onTransformEnd={(e) => {
              const nodes = trRef.current.nodes()
              nodes.forEach((node: any) => {
                const id = node.id().replace('layer-', '')
                const layer = allLayers.find(l => l.id === id)
                if (layer) {
                  // For NOTE layers we apply the scale to width/height to make resizing work seamlessly
                  // For Text, we could do the same if we implemented dynamic width text. 
                  const scaleX = node.scaleX()
                  const scaleY = node.scaleY()
                  
                  updateLayer(id, {
                    x: node.x(),
                    y: node.y(),
                    rotation: node.rotation(),
                    width: (layer.width || 150) * scaleX,
                    height: (layer.height || 150) * scaleY,
                  })
                  
                  // Reset scale of the node so the shape can use width/height props
                  node.scaleX(1)
                  node.scaleY(1)
                }
              })
            }}
          />
        </Layer>
      </Stage>
      
      {/* HTML Overlay for Text Editing */}
      {editingLayer && (editingLayer.type === 'TEXT' || editingLayer.type === 'NOTE' || editingLayer.type === 'CHORD') && (
        <InlineTextEditor
          x={editorStyle.x}
          y={editorStyle.y}
          width={editorStyle.width}
          height={editorStyle.height}
          text={editingLayer.type === 'CHORD' ? (editingLayer.content.chord || '') : (editingLayer.content.text || '')}
          fontSize={editingLayer.content.fontSize || 14}
          fontFamily={editingLayer.content.fontFamily || 'Inter'}
          color={editingLayer.content.fill || (editingLayer.type === 'NOTE' ? '#374151' : '#000000')}
          stageScale={stageScale}
          onChange={(newText) => {
            if (editingLayer.type === 'CHORD') {
              updateLayer(editingLayer.id, {
                content: { ...editingLayer.content, chord: newText },
              })
            } else {
              updateLayer(editingLayer.id, {
                content: { ...editingLayer.content, text: newText },
              })
            }
          }}
          onBlur={() => setEditingLayerId(null)}
        />
      )}
    </div>
  )
}
