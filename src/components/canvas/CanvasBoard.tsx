'use client'

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Group, Layer, Rect, Stage, Text, Transformer } from 'react-konva'
import { isKeyboardFocused, isTypingTarget } from '@/lib/keyboard'
import { useCanvasStore, DraggingSongPreview } from '@/store/useCanvasStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useBoardProgram } from '@/hooks/use-board-program'
import { createChordLabeler, getBoardSongs, type LabelContext } from '@/lib/boardSongs'
import { editChord } from '@/lib/boardChords'
import { fitBounds, getLayersBounds } from '@/lib/boardGeometry'
import { pageOf, pagesOf } from '@/lib/boardPages'
import { cancelStageMotion, moveStageTo } from '@/lib/stageMotion'
import { boardCursor, type BoardCursor } from './boardCursor'
import { BoardLayerNode, resolveAdaptiveColor } from './BoardLayerNode'
import type { CanvasLayer } from '@/types/canvas'
import {
  buildBoardSongDropLayers,
  buildStructuredSetlistLayers,
  computeNextToExistingOrigin,
  estimateSetlistPreviewCards,
  type SetlistLayoutDirection,
  type SetlistSongLayoutItem,
} from '@/lib/smartChords'
import { fetchMissingChart } from '@/data/fetchMissingChart'
import { chartSections } from '@/domain/chart'
import Konva from 'konva'
import InlineTextEditor from './InlineTextEditor'
import { FloatingFormatMenu } from '@/components/ui-custom/FloatingFormatMenu'
import { cn } from '@/lib/utils'
import {
  ArrowDown,
  ArrowRight,
  Frame,
  LayoutGrid,
  ListMusic,
  Loader2,
  MousePointerClick,
  Music,
  Sparkles,
  X,
} from 'lucide-react'

/** How long the board takes to turn into pages, and the most things that glide on the way */
const SWITCH_MS = 460
const MOST_GLIDING = 1500

interface CanvasBoardProps {
  isDarkSurface?: boolean
  /** Shows these layers instead of the open board's own, without editing (Live mode, shared links) */
  presentation?: { layers: CanvasLayer[]; labels: LabelContext }
}

export default function CanvasBoard({ isDarkSurface, presentation }: CanvasBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<any>(null)
  const trRef = useRef<any>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null)
  // Half a chord cannot be moved to another key and back, so the typed text is kept as it is
  const [chordDraft, setChordDraft] = useState<string | null>(null)
  const [isSpacePressed, setIsSpacePressed] = useState(false)
  const [isStageDragging, setIsStageDragging] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [dragOverPos, setDragOverPos] = useState<{ x: number; y: number } | null>(null)
  const [dropRipple, setDropRipple] = useState<{ id: number; x: number; y: number; title?: string } | null>(null)
  const [isFetchingDropLyrics, setIsFetchingDropLyrics] = useState(false)
  const [screenCursor, setScreenCursor] = useState({ x: 0, y: 0 })
  const [isTouchDevice, setIsTouchDevice] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(pointer: coarse)')
    const sync = () => setIsTouchDevice(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  const isDrawing = useRef(false)
  const editSnapshotRef = useRef<CanvasLayer[] | null>(null)
  const currentLineId = useRef<string | null>(null)
  const lastPinchDist = useRef<number | null>(null)
  const lastPinchCenter = useRef<{ x: number; y: number } | null>(null)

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
    placingLyrics,
    setPlacingLyrics,
    placingChords,
    setPlacingChords,
    placingSetlist,
    setPlacingSetlist,
    updatePlacingSetlist,
    draggingSong,
    setDraggingSong,
    updateLayers,
    undo,
    redo,
    resetView,
  } = useCanvasStore()

  const { currentSongId, liveTheme } = useWorkspaceStore()
  const activeBoardId = useWorkspaceStore(selectActiveBoardId)
  const mode = presentation ? 'LIVE' : 'EDIT'
  const librarySongs = useLibraryStore((state) => state.songs)
  const { labelContext, addChords } = useBoardProgram()
  const labels = presentation?.labels ?? labelContext
  const songs = presentation?.labels.songs ?? librarySongs

  const layers = useMemo(
    () => presentation?.layers ?? allLayers.filter((l) => l.song_id === activeBoardId),
    [presentation?.layers, allLayers, activeBoardId]
  )

  const pages = useMemo(() => pagesOf(layers), [layers])
  const isPages = pages.length > 0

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

  // Remember the board as it was when inline editing started
  useEffect(() => {
    editSnapshotRef.current = editingLayerId
      ? useCanvasStore.getState().layers.filter((l) => l.song_id === activeBoardId)
      : null
    setChordDraft(null)
  }, [editingLayerId, activeBoardId])

  // A selection only makes sense on the board it was made on; Delete must never reach another one
  useEffect(() => {
    selectLayers([])
    setEditingLayerId(null)
  }, [activeBoardId, selectLayers])

  // Opening a board shows its content instead of wherever the previous board was scrolled to
  const framedBoardRef = useRef<string | null>(null)
  // Songs laid just before, from the program: they are all shown, not only the first
  const isArriving = useRef(recentlyAddedIds.length > 0)
  useEffect(() => {
    const view = `${activeBoardId} ${isPages ? 'pages' : 'free'}`
    if (mode !== 'EDIT' || size.width === 0 || framedBoardRef.current === view) return
    const isSwitch = !!framedBoardRef.current?.startsWith(`${activeBoardId} `)
    framedBoardRef.current = view
    const songsOnBoard = getBoardSongs(layers, songs)
    const isArrival = isArriving.current
    isArriving.current = false
    const current = songsOnBoard.find((s) => s.songId === currentSongId)
    if (isPages) {
      const page = current && !isArrival ? pageOf(pages, current.bounds) : pages[0]
      const isNarrow = size.width < 640
      const side = isNarrow ? 10 : 48
      // A whole page is too small to read on a phone, so its empty right side may stay out of view
      const ink = getLayersBounds(layers.filter((l) => l.type === 'TEXT' && l.x < page.width))
      const width = isNarrow && ink ? Math.min(page.width, Math.max(page.width * 0.58, ink.x + ink.width + 24)) : page.width
      moveStageTo(
        fitBounds({ ...page, width }, {
          viewport: size,
          inset: { top: isNarrow ? 76 : 96, right: side, bottom: 96, left: side },
          readingScale: 1,
        }),
        isSwitch ? SWITCH_MS : 0
      )
      return
    }
    const all = isArrival ? getLayersBounds(layers) : null
    const target = all ?? (current ?? songsOnBoard[0])?.bounds ?? getLayersBounds(layers)
    if (!target) {
      resetView()
      return
    }
    moveStageTo(
      fitBounds(target, {
        viewport: size,
        inset: { top: 112, right: 48, bottom: 96, left: 48 },
        minScale: all ? 0.42 : 0.5,
        readingScale: all && all.width > all.height ? undefined : 1,
      }),
      isSwitch ? SWITCH_MS : 0
    )
  }, [mode, size, activeBoardId, layers, songs, currentSongId, resetView, isPages, pages])

  // Between the free board and the pages everything glides to its new place
  const shownRef = useRef({ boardId: activeBoardId, isPages, layers })
  useLayoutEffect(() => {
    const before = shownRef.current
    shownRef.current = { boardId: activeBoardId, isPages, layers }
    const stage = stageRef.current
    if (!stage || before.boardId !== activeBoardId || before.isPages === isPages) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const from = new Map(before.layers.map((l) => [l.id, l]))
    layers.slice(0, MOST_GLIDING).forEach((l) => {
      const old = from.get(l.id)
      const node = stage.findOne(`#layer-${l.id}`)
      if (!old || !node || (old.x === l.x && old.y === l.y)) return
      node.position({ x: old.x, y: old.y })
      node.to({ x: l.x, y: l.y, duration: SWITCH_MS / 1000, easing: Konva.Easings.EaseInOut })
    })
    const sheets = stage.findOne('#pages')
    sheets?.opacity(0)
    sheets?.to({ opacity: 1, duration: SWITCH_MS / 1000 })
  }, [activeBoardId, isPages, layers])

  // Smooth staggered Konva spring-drop animation for newly added layers
  const animTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => {
    return () => {
      animTimeoutsRef.current.forEach(clearTimeout)
      animTimeoutsRef.current = []
    }
  }, [])

  useEffect(() => {
    if (recentlyAddedIds.length === 0 || !stageRef.current) return

    const idsSnapshot = [...recentlyAddedIds]

    requestAnimationFrame(() => {
      const stage = stageRef.current
      if (!stage) return
      // Another run may have started them already
      const waiting = new Set(useCanvasStore.getState().recentlyAddedIds)
      const fresh = idsSnapshot.filter((id) => waiting.has(id))
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        clearRecentlyAdded(fresh)
        return
      }
      const groups = new Map<string, number>()
      const groupOf = new Map(useCanvasStore.getState().layers.map((l) => [l.id, l.groupId ?? '']))

      // For large batches (e.g. structured setlists), animate smoothly without risking stuck opacity
      const isLargeBatch = idsSnapshot.length > 18

      fresh.forEach((id, idx) => {
        const node = stage.findOne(`#layer-${id}`)
        if (!node || !node.getLayer()) return

        const targetY = node.y()
        if (isLargeBatch) {
          // One song after another, in the order they were laid
          const group = groupOf.get(id) ?? ''
          if (group && !groups.has(group)) groups.set(group, groups.size)
          node.opacity(0.05)
          node.y(targetY - 14)
          const t = setTimeout(() => {
            if (!node.getLayer()) return
            node.to({ y: targetY, opacity: 1, duration: 0.32, easing: Konva.Easings.EaseOut })
          }, Math.min((groups.get(group) ?? 0) * 110, 900))
          animTimeoutsRef.current.push(t)
          return
        }

        node.opacity(0)
        node.scaleX(0.94)
        node.scaleY(0.94)
        node.y(targetY - 14)

        const delayMs = idsSnapshot.length > 1 ? Math.min(idx * 20, 180) : 0
        const t = setTimeout(() => {
          if (!node.getLayer()) return
          node.to({
            y: targetY,
            opacity: 1,
            scaleX: 1,
            scaleY: 1,
            duration: 0.3,
            easing: Konva.Easings.BackEaseOut,
          })
        }, delayMs)
        animTimeoutsRef.current.push(t)
      })

      stage.batchDraw()
      clearRecentlyAdded(fresh)
    })
  }, [recentlyAddedIds, clearRecentlyAdded])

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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingLayerId || isTypingTarget(e.target)) return

      // Spacebar temporary hand/pan mode
      if (e.code === 'Space') {
        if (isKeyboardFocused(e.target)) return
        e.preventDefault()
        if (e.repeat) return
        setIsSpacePressed(true)
        return
      }

      if (e.key === 'Escape') {
        if (placingLyrics) setPlacingLyrics(null)
        if (placingChords) setPlacingChords(null)
        if (placingSetlist) setPlacingSetlist(null)
        selectLayers([])
        return
      }

      // Undo / Redo / Duplicate / Reset View
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault()
          if (mode === 'EDIT') undo(activeBoardId)
          return
        }
        if ((k === 'z' && e.shiftKey) || k === 'y') {
          e.preventDefault()
          if (mode === 'EDIT') redo(activeBoardId)
          return
        }
        if (k === 'a' && mode === 'EDIT' && !isKeyboardFocused(e.target)) {
          e.preventDefault()
          selectLayers(
            layers.filter((l) => l.song_id === activeBoardId && !l.is_locked).map((l) => l.id)
          )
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

        updateLayers(
          layers
            .filter((l) => selectedLayerIds.includes(l.id) && !l.is_locked)
            .map((l) => ({ id: l.id, attrs: { x: l.x + dx, y: l.y + dy } }))
        )
        return
      }

      // With a chord selected, Tab walks through the chords; otherwise it moves focus as usual
      if (
        e.key === 'Tab' &&
        !isKeyboardFocused(e.target) &&
        layers.some((l) => l.id === selectedLayerIds[0] && l.type === 'CHORD')
      ) {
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
    placingSetlist,
    selectedLayerIds,
    layers,
    setPlacingLyrics,
    setPlacingChords,
    setPlacingSetlist,
    selectLayers,
    undo,
    redo,
    duplicateLayers,
    resetView,
    setCurrentTool,
    removeLayers,
    updateLayers,
    activeBoardId,
  ])

  // Single, unified, silky-smooth Wheel handler (Pan & Ctrl+Zoom)
  const handleWheel = useCallback(
    (e: any) => {
      e.evt.preventDefault()
      const stage = e.target.getStage()
      if (!stage) return

      const pointer = stage.getPointerPosition()
      if (!pointer) return

      cancelStageMotion()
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
      updateLayers(
        layers
          .filter((l) => idsToMove.includes(l.id))
          .map((l) => ({ id: l.id, attrs: { x: l.x + dx, y: l.y + dy } }))
      )
    } else {
      updateLayer(layer.id, { x: finalX, y: finalY })
    }
  }

  const draggedSections = chartSections(draggingSong?.chordChart ?? '').filter((s) => s.name)

  const commitSetlistAt = useCallback(
    async (originX: number, originY: number, autoFrameView = false) => {
      const payload = useCanvasStore.getState().placingSetlist
      if (!payload || payload.songs.length === 0) return

      // Clear placement mode immediately so double-clicks cannot duplicate the batch
      setPlacingSetlist(null)

      // Songs without a chart may have one in Planning Center
      let songsToPlace: SetlistSongLayoutItem[] = payload.songs
      if (payload.songs.some((s) => !s.chordChart && s.librarySongId && s.pcoSongId)) {
        setIsFetchingDropLyrics(true)
        try {
          songsToPlace = await Promise.all(
            payload.songs.map(async (song) =>
              song.chordChart || !song.librarySongId || !song.pcoSongId
                ? song
                : { ...song, chordChart: await fetchMissingChart(song.librarySongId, song.pcoSongId) }
            )
          )
        } finally {
          setIsFetchingDropLyrics(false)
        }
      }

      const currentLayersOnBoard = useCanvasStore
        .getState()
        .layers.filter((l) => l.song_id === activeBoardId)

      const { layers: created, bounds } = buildStructuredSetlistLayers({
        songs: songsToPlace,
        boardId: activeBoardId,
        startX: Math.round(originX),
        startY: Math.round(originY),
        direction: payload.direction,
        startZ: currentLayersOnBoard.length + 1,
        includeFrames: payload.includeFrames,
        includeConnectors: payload.includeConnectors,
        setlistTitle: payload.setlistName,
      })

      if (created.length > 0) {
        addLayers(created)
        setCurrentTool('pointer')

        // Trigger crisp landing feedback
        const screenX = originX * stageScale + stagePosition.x
        const screenY = originY * stageScale + stagePosition.y
        setDropRipple({
          id: Date.now(),
          x: Math.max(120, Math.min(size.width - 120, screenX + 80)),
          y: Math.max(90, Math.min(size.height - 90, screenY + 40)),
          title: `${payload.setlistName} (${songsToPlace.length} piese)`,
        })
        setTimeout(() => setDropRipple(null), 900)

        // Smoothly pan/zoom so the newly placed setlist starts cleanly in view
        if (autoFrameView && size.width > 0 && size.height > 0) {
          const padX = 72
          const padY = 92
          const fitScale = Math.min(
            1,
            Math.max(
              0.42,
              Math.min(
                (size.width - padX * 2) / Math.max(520, bounds.width),
                (size.height - padY * 2) / Math.max(420, bounds.height)
              )
            )
          )
          const nextScale = payload.direction === 'vertical' ? Math.min(0.9, stageScale) : fitScale
          setStageConfig({
            scale: nextScale,
            position: {
              x: Math.round(padX - bounds.x * nextScale),
              y: Math.round(padY - bounds.y * nextScale),
            },
          })
        }
      }
    },
    [
      activeBoardId,
      addLayers,
      setCurrentTool,
      setPlacingSetlist,
      setStageConfig,
      size.height,
      size.width,
      stagePosition.x,
      stagePosition.y,
      stageScale,
    ]
  )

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

    // Placing Full Structured Setlist mode (user chooses exact canvas origin!)
    if (placingSetlist) {
      void commitSetlistAt(snapX, snapY, false)
      return
    }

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
          fill: '#354659',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      }))
      addChords(newChords)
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
      addChords([{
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
          fill: '#354659',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      }])
    }
  }

  const handleMouseMove = (e: any) => {
    const stage = e.target.getStage()
    if (!stage) return
    const point = stage.getPointerPosition()
    if (!point) return

    if (placingLyrics || placingChords || placingSetlist) {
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

  // Two-finger pinch-to-zoom & pan for iPad / Android tablets
  const handleTouchStart = (e: any) => {
    const touches = e.evt?.touches
    if (touches && touches.length >= 2) {
      const stage = e.target.getStage()
      if (stage && stage.isDragging()) stage.stopDrag()
      if (isDrawing.current) {
        isDrawing.current = false
        currentLineId.current = null
      }
      const p1 = touches[0]
      const p2 = touches[1]
      lastPinchDist.current = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY)
      const rect = containerRef.current?.getBoundingClientRect()
      lastPinchCenter.current = {
        x: (p1.clientX + p2.clientX) / 2 - (rect?.left || 0),
        y: (p1.clientY + p2.clientY) / 2 - (rect?.top || 0),
      }
      return
    }
    handleMouseDown(e)
  }

  const handleTouchMove = (e: any) => {
    const touches = e.evt?.touches
    if (touches && touches.length >= 2) {
      e.evt.preventDefault()
      const stage = e.target.getStage()
      if (!stage) return
      if (stage.isDragging()) stage.stopDrag()
      const p1 = touches[0]
      const p2 = touches[1]
      const dist = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY)
      const rect = containerRef.current?.getBoundingClientRect()
      const center = {
        x: (p1.clientX + p2.clientX) / 2 - (rect?.left || 0),
        y: (p1.clientY + p2.clientY) / 2 - (rect?.top || 0),
      }

      if (lastPinchDist.current && lastPinchCenter.current && lastPinchDist.current > 0) {
        const oldScale = stageScale
        const newScale = Math.min(3, Math.max(0.25, oldScale * (dist / lastPinchDist.current)))
        const pointTo = {
          x: (lastPinchCenter.current.x - stagePosition.x) / oldScale,
          y: (lastPinchCenter.current.y - stagePosition.y) / oldScale,
        }
        setStageConfig({
          scale: newScale,
          position: {
            x: center.x - pointTo.x * newScale,
            y: center.y - pointTo.y * newScale,
          },
        })
      }

      lastPinchDist.current = dist
      lastPinchCenter.current = center
      return
    }
    handleMouseMove(e)
  }

  const handleTouchEnd = (e: any) => {
    const touches = e.evt?.touches
    if (!touches || touches.length < 2) {
      lastPinchDist.current = null
      lastPinchCenter.current = null
    }
    handleMouseUp()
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

  // Each chord follows the key and notation of the song it belongs to on the board
  const labelOf = useMemo(() => createChordLabeler(layers, labels), [layers, labels])

  /** In letters, whatever notation the board shows, because that is what is typed */
  const shownChord = (layer: CanvasLayer) =>
    labelOf({ ...layer, content: { ...layer.content, display_format: 'letters' } })

  // Cursor style
  const getCursorStyle = (): BoardCursor => {
    if (placingLyrics || placingChords || placingSetlist) return 'crosshair'
    if (isViewPanMode) return isStageDragging ? 'grabbing' : 'grab'
    if (currentTool === 'pencil' || currentTool === 'highlighter') return 'crosshair'
    if (currentTool === 'eraser') return 'cell'
    if (currentTool.startsWith('shape-') || currentTool === 'chord-stamp') return 'crosshair'
    return 'default'
  }

  return (
    <div
      className={cn(
        'w-full h-full overflow-hidden relative bg-transparent touch-none transition-all duration-200',
        isDragOver &&
          (isDarkCanvas
            ? 'ring-2 ring-inset ring-white/20 bg-white/[0.02]'
            : 'ring-2 ring-inset ring-[#1F1F1D]/18 bg-[#1F1F1D]/[0.015]')
      )}
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        if (!isDragOver) setIsDragOver(true)
        const rect = containerRef.current?.getBoundingClientRect()
        if (rect) {
          setDragOverPos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          })
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return
        setIsDragOver(false)
        setDragOverPos(null)
      }}
      onDrop={async (e) => {
        e.preventDefault()
        setIsDragOver(false)
        setDragOverPos(null)
        const activeDragMeta = useCanvasStore.getState().draggingSong
        setDraggingSong(null)

        if (mode === 'LIVE') return

        const stage = stageRef.current
        if (!stage) return
        const stageBox = stage.container().getBoundingClientRect()
        const screenX = e.clientX - stageBox.left
        const screenY = e.clientY - stageBox.top
        const rawPos = {
          x: (screenX - stagePosition.x) / stageScale,
          y: (screenY - stagePosition.y) / stageScale,
        }
        const pos = {
          x: gridSnap ? Math.round(rawPos.x / 20) * 20 : rawPos.x,
          y: gridSnap ? Math.round(rawPos.y / 20) * 20 : rawPos.y,
        }

        const triggerDropRipple = (title?: string) => {
          const rid = Date.now()
          setDropRipple({ id: rid, x: screenX, y: screenY, title })
          setTimeout(() => {
            setDropRipple((prev) => (prev?.id === rid ? null : prev))
          }, 620)
        }

        // 1. Handle Song Drop from Smart Setlist Order widget (with lyrics + structure!)
        const boardSongRaw = e.dataTransfer.getData('application/vnd.setlistmaster.board-song')
        if (boardSongRaw || activeDragMeta?.source === 'setlist') {
          let payload: DraggingSongPreview | null = activeDragMeta
          if (boardSongRaw) {
            try {
              payload = JSON.parse(boardSongRaw)
            } catch {
              // ignore parse failure, fall back to activeDragMeta
            }
          }
          if (payload) {
            triggerDropRipple(payload.title)
            let chordChart = payload.chordChart
            if (!chordChart && payload.librarySongId && payload.pcoSongId) {
              setIsFetchingDropLyrics(true)
              chordChart = await fetchMissingChart(payload.librarySongId, payload.pcoSongId)
              setIsFetchingDropLyrics(false)
            }

            const newLayers = buildBoardSongDropLayers(
              {
                title: payload.title,
                songKey: payload.songKey,
                bpm: payload.bpm,
                meter: payload.meter,
                chordChart,
                librarySongId: payload.librarySongId,
                itemId: payload.itemId,
              },
              activeBoardId,
              pos.x,
              pos.y,
              layers.length + 1
            )
            addLayers(newLayers)
            if (payload.boardId && payload.itemId) {
              useBoardSetlistStore.getState().setActiveItem(payload.boardId, payload.itemId)
              // Fetching the lyrics takes a while; another program may be open by now
              const workspace = useWorkspaceStore.getState()
              if (selectActiveBoardId(workspace) === payload.boardId) {
                const dropped = songs.find((s) => s.id === payload.librarySongId)
                workspace.setCurrentSongId(dropped?.id ?? null)
              }
            }
            setCurrentTool('pointer')
          }
          return
        }

        // 2. Handle Song Drop from Left Library Panel — includes lyrics & structure!
        const droppedSongId = e.dataTransfer.getData('application/vnd.setlistmaster.song')
        if (droppedSongId) {
          const song = useLibraryStore.getState().songs.find((s) => s.id === droppedSongId)
          if (song) {
            triggerDropRipple(song.title)
            const newLayers = buildBoardSongDropLayers(
              {
                title: song.title,
                songKey: song.original_key,
                bpm: song.tempo,
                meter: song.time_signature,
                chordChart: song.chart,
                librarySongId: song.id,
              },
              activeBoardId,
              pos.x,
              pos.y,
              layers.length + 1
            )
            addLayers(newLayers)
            setCurrentTool('pointer')
          }
          return
        }

        // 3. Handle Cue / Section / Chord Drop from Right Panel
        const dropType = e.dataTransfer.getData('application/vnd.setlistmaster.kind')
        const chordString = e.dataTransfer.getData('text/plain')
        if (chordString) {
          triggerDropRipple()
          if (dropType === 'cue' || dropType === 'section') {
            addLayer({
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              song_id: activeBoardId,
              type: 'TEXT',
              content: {
                text: chordString,
                fontSize: dropType === 'section' ? 16 : 15,
                fill: dropType === 'section' ? '#4A5248' : '#354659',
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
            addChords([{
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              song_id: activeBoardId,
              type: 'CHORD',
              content: {
                chord: chordString,
                fontSize: 22,
                fill: '#354659',
                fontFamily: 'JetBrains Mono',
                fontStyle: 'bold',
              },
              x: pos.x,
              y: pos.y,
              rotation: 0,
              z_index: layers.length + 10,
              is_locked: false,
            }])
          }
          setCurrentTool('pointer')
        }
      }}
    >
      {/* Live Floating Ghost Preview while dragging a song over the board */}
      {isDragOver && dragOverPos && draggingSong && (
        <div
          className="pointer-events-none absolute z-40 animate-drop-ghost"
          style={{
            left: `${dragOverPos.x}px`,
            top: `${dragOverPos.y}px`,
          }}
        >
          <div
            className={cn(
              'w-64 rounded-2xl border border-dashed p-3 backdrop-blur-xl shadow-2xl',
              isDarkCanvas
                ? 'bg-[#1C1C1A]/92 border-white/30 text-[#F2F1EC]'
                : 'bg-[#FDFCFA]/94 border-[#1F1F1D]/35 text-[#1A1A18]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold truncate">♪ {draggingSong.title}</span>
              {draggingSong.songKey && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded text-[11px] font-mono font-bold shrink-0',
                    isDarkCanvas
                      ? 'bg-[#22272D] text-[#9BB4CC]'
                      : 'bg-[#EFF1F4] text-[#354659]'
                  )}
                >
                  {draggingSong.songKey}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {draggedSections.length > 0 ? (
                draggedSections.slice(0, 4).map((sec, i) => (
                  <span
                    key={i}
                    className={cn(
                      'px-1.5 py-0.5 rounded text-[11px] font-semibold',
                      isDarkCanvas ? 'bg-white/10 text-[#C8C5BA]' : 'bg-[#EFECE6] text-[#5C5A54]'
                    )}
                  >
                    {sec.name}
                  </span>
                ))
              ) : (
                <span className="text-[11px] opacity-80">
                  {draggingSong.chordChart
                    ? 'Versuri & structură pregătite'
                    : draggingSong.pcoSongId
                    ? 'Se importă versurile & structura din PCO'
                    : 'Plasează piesa pe tablă'}
                </span>
              )}
            </div>
            <div className="mt-2 pt-1.5 border-t border-current/10 text-[11px] font-semibold opacity-80">
              Lasă aici pentru drop pe tablă
            </div>
          </div>
        </div>
      )}

      {/* Drop Landing Ripple Ring */}
      {dropRipple && (
        <div
          key={dropRipple.id}
          className="pointer-events-none absolute z-40"
          style={{ left: `${dropRipple.x}px`, top: `${dropRipple.y}px` }}
        >
          <div
            className={cn(
              'w-20 h-20 rounded-full border-2 animate-drop-ripple',
              isDarkCanvas ? 'border-white/50 bg-white/10' : 'border-[#1F1F1D]/40 bg-[#1F1F1D]/5'
            )}
          />
        </div>
      )}

      {/* PCO Lyrics Fetch Indicator on Drop */}
      {isFetchingDropLyrics && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50 animate-dock-pop">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#1F1F1D] text-[#FAF9F6] text-xs font-bold shadow-lg">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Se preiau versurile și structura din PCO...
          </div>
        </div>
      )}
      {/* Floating Format Menu (Edit mode only) */}
      {mode === 'EDIT' && !isViewPanMode && (
        <FloatingFormatMenu onRequestEdit={(id) => setEditingLayerId(id)} />
      )}

      {/* Sleek Floating Placement Banner & Compact Cursor Badge (Replaces ugly cursor wall of text!) */}
      {(placingLyrics || placingChords) && (
        <>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-auto animate-dock-pop">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#1F1F1D]/95 text-[#FAF9F6] shadow-2xl border border-white/10 backdrop-blur-xl">
              <div className="w-7 h-7 rounded-xl bg-white/10 text-[#FAF9F6] flex items-center justify-center">
                {placingChords ? <Music className="w-4 h-4" /> : <MousePointerClick className="w-4 h-4" />}
              </div>
              <div className="text-xs">
                <p className="font-bold">
                  {placingLyrics
                    ? `Plasează versurile: "${placingLyrics.title}"`
                    : `Plasează progresia: ${placingChords?.join('  •  ')}`}
                </p>
                <p className="text-[12px] text-[#C8C5BA]">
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
              className="pointer-events-none absolute z-40 px-3 py-1.5 rounded-xl bg-[#1F1F1D]/95 text-[#FAF9F6] text-xs font-bold shadow-lg border border-white/15 backdrop-blur-md transition-transform duration-75"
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

      {/* Interactive Structured Setlist Placement Mode (Control Bar + Scaled Geometric Blueprint Preview) */}
      {placingSetlist &&
        (() => {
          const preview = estimateSetlistPreviewCards(
            placingSetlist.songs,
            placingSetlist.direction
          )
          const previewScale = Math.max(0.22, Math.min(0.68, stageScale * 0.42))
          const dirOptions: {
            id: SetlistLayoutDirection
            label: string
            icon: React.ComponentType<{ className?: string }>
          }[] = [
            { id: 'horizontal', label: 'Stânga → Dreapta', icon: ArrowRight },
            { id: 'vertical', label: 'Una sub alta', icon: ArrowDown },
            { id: 'grid', label: 'Două coloane', icon: LayoutGrid },
          ]

          return (
            <>
              <div
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-auto animate-dock-pop max-w-[calc(100%-24px)]"
              >
                <div className="rounded-2xl bg-[#1F1F1D]/95 text-[#FAF9F6] shadow-2xl border border-white/15 backdrop-blur-xl px-3.5 py-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-xl bg-[#354659] text-[#FAF9F6] flex items-center justify-center shrink-0">
                        <ListMusic className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-extrabold truncate">
                            Așază programul pe tablă
                          </p>
                          <span className="px-1.5 py-0.5 rounded-md bg-white/10 font-mono text-[11px] font-bold text-[#D9CCA8] shrink-0">
                            {placingSetlist.songs.length}{' '}
                            {placingSetlist.songs.length === 1 ? 'piesă' : 'piese'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#C8C5BA] truncate">
                          {placingSetlist.setlistName} — dă click oriunde pe tablă pentru a alege poziția
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPlacingSetlist(null)}
                      className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF9F6] transition-colors shrink-0"
                      title="Anulează (ESC)"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Layout Direction + Options + Smart Snap Next-to-Existing */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                    <div className="inline-flex items-center p-0.5 rounded-xl bg-white/[0.07] border border-white/10">
                      {dirOptions.map((opt) => {
                        const Icon = opt.icon
                        const active = placingSetlist.direction === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePlacingSetlist({ direction: opt.id })}
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-bold transition-all',
                              active
                                ? 'bg-[#FAF9F6] text-[#1F1F1D] shadow-sm'
                                : 'text-[#C8C5BA] hover:text-white'
                            )}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{opt.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updatePlacingSetlist({ includeFrames: !placingSetlist.includeFrames })
                      }
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-bold border transition-colors',
                        placingSetlist.includeFrames
                          ? 'bg-[#D9CCA8]/20 border-[#D9CCA8]/45 text-[#D9CCA8]'
                          : 'bg-white/[0.04] border-white/10 text-[#A5A29A] hover:text-white'
                      )}
                      title="Afișează cadre geometrice curate în jurul fiecărei piese"
                    >
                      <Frame className="w-3 h-3" />
                      <span>Cadre</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updatePlacingSetlist({
                          includeConnectors: !placingSetlist.includeConnectors,
                        })
                      }
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-bold border transition-colors',
                        placingSetlist.includeConnectors
                          ? 'bg-[#8BA5BE]/20 border-[#8BA5BE]/45 text-[#8BA5BE]'
                          : 'bg-white/[0.04] border-white/10 text-[#A5A29A] hover:text-white'
                      )}
                      title="Conectează piesele în ordine cu săgeți discrete"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span>Săgeți</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fallbackX = Math.round((120 - stagePosition.x) / stageScale)
                        const fallbackY = Math.round((110 - stagePosition.y) / stageScale)
                        const origin = computeNextToExistingOrigin(
                          layers,
                          placingSetlist.direction,
                          fallbackX,
                          fallbackY
                        )
                        void commitSetlistAt(origin.x, origin.y, true)
                      }}
                      className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D9CCA8] hover:bg-[#FAF9F6] text-[#141413] text-[12px] font-extrabold transition-colors"
                      title="Plasează automat lângă elementele deja existente pe tablă fără suprapunere"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {layers.length > 0
                          ? 'Plasează lângă cele existente'
                          : 'Plasează centrat pe tablă'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Geometric Blueprint Ghost Preview following cursor */}
              {screenCursor.x > 0 && screenCursor.y > 0 && (
                <div
                  className="pointer-events-none absolute z-40"
                  style={{
                    left: `${screenCursor.x + 14}px`,
                    top: `${screenCursor.y + 14}px`,
                  }}
                >
                  <div
                    className="relative"
                    style={{
                      width: `${Math.max(160, Math.round(preview.totalWidth * previewScale))}px`,
                      height: `${Math.max(96, Math.round(preview.totalHeight * previewScale))}px`,
                    }}
                  >
                    {preview.cards.map((card) => (
                      <div
                        key={card.index}
                        className={cn(
                          'absolute rounded-xl border-2 border-dashed p-2 backdrop-blur-xs shadow-sm flex flex-col justify-between overflow-hidden',
                          isDarkCanvas
                            ? 'bg-[#1F1F1D]/78 border-[#8BA5BE]/65 text-[#FAF9F6]'
                            : 'bg-[#FAF9F6]/86 border-[#354659]/55 text-[#1A1A18]'
                        )}
                        style={{
                          left: `${Math.round(card.x * previewScale)}px`,
                          top: `${Math.round(card.y * previewScale)}px`,
                          width: `${Math.max(112, Math.round(card.width * previewScale))}px`,
                          height: `${Math.max(66, Math.round(card.height * previewScale))}px`,
                        }}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1 py-0.5 rounded bg-[#354659] text-[#FAF9F6] font-mono text-[11px] font-bold shrink-0">
                            {String(card.index + 1).padStart(2, '0')}
                          </span>
                          <span className="text-[11px] font-extrabold truncate">
                            {card.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono opacity-75">
                          {card.songKey && <span>{card.songKey}</span>}
                          {card.bpm && <span>• {card.bpm} BPM</span>}
                          <span>• {card.sectionsCount} secț.</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )
        })()}

      {/* Subtle View/Pan Mode Indicator */}
      {mode === 'EDIT' && isViewPanMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-dock-pop">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1F1F1D]/92 text-[#FAF9F6] text-xs font-bold shadow-lg backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-[#9BB099] animate-pulse" />
            Mod Vizualizare — Mută tabla liber fără a atinge elementele
          </div>
        </div>
      )}

      <Stage
        style={{ cursor: boardCursor(getCursorStyle(), isDarkCanvas) }}
        ref={stageRef}
        width={Math.max(1, size.width)}
        height={Math.max(1, size.height)}
        scaleX={stageScale}
        scaleY={stageScale}
        x={stagePosition.x}
        y={stagePosition.y}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        draggable={
          isViewPanMode ||
          (currentTool === 'pointer' && !placingLyrics && !placingChords && !placingSetlist)
        }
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
        {/* On a surface of their own, so that the eraser does not cut through the paper */}
        {isPages && (
          <Layer listening={false}>
            <Group id="pages">
              {pages.map((page, i) => (
                <Group key={i} x={page.x} y={page.y}>
                  <Rect
                    width={page.width}
                    height={page.height}
                    cornerRadius={4}
                    fill={isDarkCanvas ? '#1E1E1B' : '#FFFFFF'}
                    stroke={isDarkCanvas ? '#3A3A36' : '#DFDDD5'}
                    strokeWidth={1}
                    shadowColor={isDarkCanvas ? 'rgba(0, 0, 0, 0.5)' : 'rgba(26, 26, 24, 0.16)'}
                    shadowBlur={26}
                    shadowOffsetY={10}
                  />
                  <Text
                    x={page.width - 155}
                    y={44}
                    width={100}
                    align="right"
                    text={`${i + 1} / ${pages.length}`}
                    fontSize={14}
                    lineHeight={1.6}
                    fontFamily="JetBrains Mono"
                    fontStyle="bold"
                    fill={isDarkCanvas ? '#A9A69B' : '#6F6D66'}
                  />
                </Group>
              ))}
            </Group>
          </Layer>
        )}
        <Layer>
          {layers.map((layer) => {
            const canInteract = !isViewPanMode && currentTool === 'pointer'
            const startEditing = (e: any) => {
              if (!canInteract || layer.is_locked) return
              e.cancelBubble = true
              setEditingLayerId(layer.id)
            }
            return (
              <BoardLayerNode
                key={layer.id}
                layer={layer}
                isDark={isDarkCanvas}
                label={layer.type === 'CHORD' || layer.type === 'TEXT' ? labelOf(layer) : undefined}
                isSelected={selectedLayerIds.includes(layer.id)}
                isEditing={layer.id === editingLayerId}
                interaction={{
                  listening: !isViewPanMode,
                  draggable: canInteract && !layer.is_locked,
                  onDragMove: (e: any) => handleDragMove(e, layer),
                  onDragEnd: (e: any) => handleDragEnd(e, layer),
                  onClick: (e: any) => handleSelectLayer(layer, e),
                  onTap: (e: any) => handleSelectLayer(layer, e),
                  onDblClick: startEditing,
                  onDblTap: startEditing,
                }}
              />
            )
          })}

          <Transformer
            ref={trRef}
            borderStroke={isDarkCanvas ? '#F2F1EC' : '#1F1F1D'}
            borderStrokeWidth={1.5}
            anchorStroke={isDarkCanvas ? '#F2F1EC' : '#1F1F1D'}
            anchorFill="#FAF9F6"
            anchorSize={isTouchDevice ? 18 : 8}
            anchorCornerRadius={isTouchDevice ? 6 : 4}
            padding={isTouchDevice ? 6 : 2}
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 30 || newBox.height < 30) return oldBox
              return newBox
            }}
            onTransformEnd={() => {
              const updates: { id: string; attrs: Partial<CanvasLayer> }[] = []
              ;(trRef.current?.nodes() || []).forEach((node: any) => {
                const id = node.id().replace('layer-', '')
                const layer = layers.find((l) => l.id === id)
                if (!layer) return
                const scaleX = node.scaleX()
                const scaleY = node.scaleY()
                const attrs = { x: node.x(), y: node.y(), rotation: node.rotation() }

                if (layer.type === 'TEXT' || layer.type === 'CHORD') {
                  const fontSize = Math.max(
                    10,
                    Math.round((layer.content.fontSize || 18) * ((scaleX + scaleY) / 2))
                  )
                  updates.push({ id, attrs: { ...attrs, content: { ...layer.content, fontSize } } })
                } else {
                  updates.push({
                    id,
                    attrs: {
                      ...attrs,
                      width: (layer.width || 180) * scaleX,
                      height: (layer.height || 160) * scaleY,
                    },
                  })
                }
                node.scaleX(1)
                node.scaleY(1)
              })
              updateLayers(updates)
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
                ? (chordDraft ?? shownChord(editingLayer))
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
                setChordDraft(newText)
                const before = editSnapshotRef.current?.find((l) => l.id === editingLayer.id) ?? editingLayer
                updateLayer(
                  editingLayer.id,
                  newText === shownChord(before)
                    ? { content: before.content, songRef: before.songRef, programItemId: before.programItemId }
                    : editChord(before, newText, layers, labels),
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
              // Typing is applied live, so the undo step has to be the board from before the edit
              const before = editSnapshotRef.current
              const current = useCanvasStore.getState().layers.find((l) => l.id === editingLayer.id)
              const previous = before?.find((l) => l.id === editingLayer.id)
              if (before && current && previous && previous.content !== current.content) {
                pushHistory(activeBoardId, before)
              }
              setEditingLayerId(null)
            }}
          />
        )}
    </div>
  )
}
