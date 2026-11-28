'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useCanvasStore, BackgroundStyle } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import {
  MousePointer2,
  Hand,
  Type,
  Pencil,
  Eraser,
  StickyNote,
  Square,
  Circle,
  ArrowUpRight,
  Music,
  Settings2,
  Undo2,
  Redo2,
  Grid,
  Moon,
  Sun,
  Highlighter,
  FileText,
  GripVertical,
  GripHorizontal,
  Lock,
  Unlock,
  RotateCcw,
  Compass,
  Rows3,
  Columns3,
  Maximize2,
  Minimize2,
  Mic,
  Volume2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { LyricBlockModal } from './LyricBlockModal'

type ActiveMenu = 'drawing' | 'shapes' | 'notes' | 'chord-stamp' | 'settings' | null

interface SmartDockProps {
  containerRef?: React.RefObject<HTMLDivElement | null>
}

const QUICK_CHORDS = ['C', 'D', 'E', 'F', 'G', 'A', 'Am', 'Bm', 'Dm', 'Em', 'F#m', 'G/B']

const DRAW_COLORS = [
  { hex: '#2F312E', name: 'Charcoal' },
  { hex: '#E85A3C', name: 'Coral' },
  { hex: '#2E8FA8', name: 'Studio Sky' },
  { hex: '#566246', name: 'Olive' },
  { hex: '#E5B20D', name: 'Amber' },
  { hex: '#A4C2A5', name: 'Sage' },
  { hex: '#F1F2EB', name: 'Linen' },
]

const STICKY_COLORS = [
  { c: '#FBE68B', border: '#F7CB15', n: 'Amber' },
  { c: '#FAD1C6', border: '#F55D3E', n: 'Coral Soft' },
  { c: '#CBE6EE', border: '#76BED0', n: 'Sky' },
  { c: '#CFE0CF', border: '#A4C2A5', n: 'Sage' },
  { c: '#ECECE4', border: '#D8DAD3', n: 'Linen' },
]

export function SmartDock({ containerRef }: SmartDockProps) {
  const {
    currentTool,
    setCurrentTool,
    pencilSize,
    setPencilSize,
    pencilColor,
    setPencilColor,
    activeChordStamp,
    setActiveChordStamp,
    undo,
    redo,
    past,
    future,
    gridSnap,
    setGridSnap,
    backgroundStyle,
    setBackgroundStyle,
    dockConfig,
    setDockConfig,
    resetDockPosition,
    addLayer,
    layers,
    stagePosition,
    stageScale,
  } = useCanvasStore()

  const {
    currentSongId,
    currentSetlistId,
    currentBoardId,
    openAudioStudio,
    isSoundPaletteOpen,
    setSoundPaletteOpen,
  } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null)
  const [isLyricModalOpen, setIsLyricModalOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [dragPreviewEdge, setDragPreviewEdge] = useState<'left' | 'right' | 'top' | 'bottom' | null>(null)
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null)

  const dockRef = useRef<HTMLDivElement>(null)
  const dragStartRef = useRef<{
    pointerX: number
    pointerY: number
    startX: number
    startY: number
    containerRect: DOMRect
    dockRect: DOMRect
  } | null>(null)

  const isDarkCanvas = backgroundStyle === 'dark' || backgroundStyle === 'blueprint'
  const isVertical = dockConfig.orientation === 'vertical'

  const getPopoverSide = (): 'top' | 'bottom' | 'left' | 'right' => {
    if (dockConfig.edge === 'left') return 'right'
    if (dockConfig.edge === 'right') return 'left'
    if (dockConfig.edge === 'top') return 'bottom'
    if (dockConfig.edge === 'bottom') return 'top'

    const container = containerRef?.current
    if (container && dockConfig.x !== null && dockConfig.y !== null) {
      const rect = container.getBoundingClientRect()
      if (isVertical) {
        return dockConfig.x < rect.width / 2 ? 'right' : 'left'
      }
      return dockConfig.y < rect.height * 0.35 ? 'bottom' : 'top'
    }
    return 'top'
  }

  const popoverSide = getPopoverSide()

  const getViewportCenter = useCallback(() => {
    const container = containerRef?.current
    const w = container?.clientWidth || 800
    const h = container?.clientHeight || 600
    return {
      x: (w / 2 - stagePosition.x) / stageScale,
      y: (h / 2 - stagePosition.y) / stageScale,
    }
  }, [containerRef, stagePosition, stageScale])

  const handleAddSticky = (color: string) => {
    const center = getViewportCenter()
    const rotation = Math.random() * 3 - 1.5

    addLayer({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      song_id: activeBoardId,
      type: 'NOTE',
      content: { text: 'Notiță nouă...', fill: color },
      x: center.x - 90 + (Math.random() * 30 - 15),
      y: center.y - 80 + (Math.random() * 30 - 15),
      width: 180,
      height: 160,
      rotation,
      z_index: layers.length + 1,
      is_locked: false,
    })
    setCurrentTool('pointer')
    setActiveMenu(null)
  }

  const handleAddText = () => {
    const center = getViewportCenter()
    addLayer({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      song_id: activeBoardId,
      type: 'TEXT',
      content: {
        text: 'Dublu-click pentru a edita...',
        fontSize: 22,
        fill: '#2F312E',
        fontFamily: 'Plus Jakarta Sans',
        fontStyle: 'bold',
      },
      x: center.x - 130,
      y: center.y - 20,
      rotation: 0,
      z_index: layers.length + 1,
      is_locked: false,
    })
    setCurrentTool('pointer')
    setActiveMenu(null)
  }

  const handleDragStart = (e: React.PointerEvent) => {
    if (dockConfig.locked) return
    e.preventDefault()
    e.stopPropagation()

    const container = containerRef?.current
    const dockEl = dockRef.current
    if (!container || !dockEl) return

    const containerRect = container.getBoundingClientRect()
    const dockRect = dockEl.getBoundingClientRect()

    const currentCenterX = dockRect.left - containerRect.left + dockRect.width / 2
    const currentCenterY = dockRect.top - containerRect.top + dockRect.height / 2

    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: currentCenterX,
      startY: currentCenterY,
      containerRect,
      dockRect,
    }

    setActiveMenu(null)
    setIsDragging(true)
    setLivePos({ x: currentCenterX, y: currentCenterY })
  }

  useEffect(() => {
    if (!isDragging) return

    const handlePointerMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return
      const { pointerX, pointerY, startX, startY, containerRect } = dragStartRef.current

      const dx = e.clientX - pointerX
      const dy = e.clientY - pointerY

      const padX = 48
      const padY = 48
      const rawX = Math.max(padX, Math.min(containerRect.width - padX, startX + dx))
      const rawY = Math.max(padY, Math.min(containerRect.height - padY, startY + dy))

      setLivePos({ x: rawX, y: rawY })

      const EDGE_THRESHOLD = 110
      const nearLeft = rawX < EDGE_THRESHOLD
      const nearRight = rawX > containerRect.width - EDGE_THRESHOLD
      const nearTop = rawY < 86
      const nearBottom = rawY > containerRect.height - 86

      if (nearLeft) {
        setDragPreviewEdge('left')
        if (dockConfig.orientation !== 'vertical') {
          setDockConfig({ orientation: 'vertical', edge: 'left' })
        }
      } else if (nearRight) {
        setDragPreviewEdge('right')
        if (dockConfig.orientation !== 'vertical') {
          setDockConfig({ orientation: 'vertical', edge: 'right' })
        }
      } else if (nearTop) {
        setDragPreviewEdge('top')
        if (dockConfig.orientation !== 'horizontal') {
          setDockConfig({ orientation: 'horizontal', edge: 'top' })
        }
      } else if (nearBottom) {
        setDragPreviewEdge('bottom')
        if (dockConfig.orientation !== 'horizontal') {
          setDockConfig({ orientation: 'horizontal', edge: 'bottom' })
        }
      } else {
        setDragPreviewEdge(null)
        if (dockConfig.orientation !== 'horizontal') {
          setDockConfig({ orientation: 'horizontal', edge: 'free' })
        }
      }
    }

    const handlePointerUp = () => {
      if (dragStartRef.current && livePos) {
        const { containerRect } = dragStartRef.current
        const EDGE_THRESHOLD = 110

        if (livePos.x < EDGE_THRESHOLD) {
          setDockConfig({
            x: 44,
            y: Math.max(180, Math.min(containerRect.height - 180, livePos.y)),
            orientation: 'vertical',
            edge: 'left',
          })
        } else if (livePos.x > containerRect.width - EDGE_THRESHOLD) {
          setDockConfig({
            x: containerRect.width - 44,
            y: Math.max(180, Math.min(containerRect.height - 180, livePos.y)),
            orientation: 'vertical',
            edge: 'right',
          })
        } else if (livePos.y < 86) {
          setDockConfig({
            x: Math.max(220, Math.min(containerRect.width - 220, livePos.x)),
            y: 44,
            orientation: 'horizontal',
            edge: 'top',
          })
        } else if (livePos.y > containerRect.height - 86) {
          setDockConfig({
            x: null,
            y: null,
            orientation: 'horizontal',
            edge: 'bottom',
          })
        } else {
          setDockConfig({
            x: livePos.x,
            y: livePos.y,
            orientation: 'horizontal',
            edge: 'free',
          })
        }
      }
      setIsDragging(false)
      setDragPreviewEdge(null)
      setLivePos(null)
      dragStartRef.current = null
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [isDragging, livePos, dockConfig.orientation, setDockConfig])

  const snapToEdge = (edge: 'bottom' | 'top' | 'left' | 'right' | 'center') => {
    const container = containerRef?.current
    const w = container?.clientWidth || 900
    const h = container?.clientHeight || 650

    if (edge === 'bottom') {
      setDockConfig({ x: null, y: null, orientation: 'horizontal', edge: 'bottom' })
    } else if (edge === 'top') {
      setDockConfig({ x: w / 2, y: 44, orientation: 'horizontal', edge: 'top' })
    } else if (edge === 'left') {
      setDockConfig({ x: 44, y: h / 2, orientation: 'vertical', edge: 'left' })
    } else if (edge === 'right') {
      setDockConfig({ x: w - 44, y: h / 2, orientation: 'vertical', edge: 'right' })
    } else if (edge === 'center') {
      setDockConfig({ x: w / 2, y: h / 2, orientation: 'horizontal', edge: 'free' })
    }
  }

  const getDockStyle = (): React.CSSProperties => {
    if (isDragging && livePos) {
      return {
        left: `${livePos.x}px`,
        top: `${livePos.y}px`,
        transform: 'translate(-50%, -50%) scale(1.03)',
      }
    }
    if (dockConfig.edge === 'bottom' || dockConfig.x === null || dockConfig.y === null) {
      return {
        left: '50%',
        bottom: '24px',
        transform: 'translateX(-50%)',
      }
    }
    if (dockConfig.edge === 'left') {
      return {
        left: '20px',
        top: `${dockConfig.y}px`,
        transform: 'translateY(-50%)',
      }
    }
    if (dockConfig.edge === 'right') {
      return {
        right: '20px',
        top: `${dockConfig.y}px`,
        transform: 'translateY(-50%)',
      }
    }
    if (dockConfig.edge === 'top') {
      return {
        left: `${dockConfig.x}px`,
        top: '20px',
        transform: 'translateX(-50%)',
      }
    }
    return {
      left: `${dockConfig.x}px`,
      top: `${dockConfig.y}px`,
      transform: 'translate(-50%, -50%)',
    }
  }

  const popoverPositionClass = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-3.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-3.5',
    left: 'right-full top-1/2 -translate-y-1/2 mr-3.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-3.5',
  }[popoverSide]

  const popoverSurface = isDarkCanvas
    ? 'apple-glass-dark border-[#3B3E36] text-[#F1F2EB] shadow-2xl'
    : 'apple-glass border-[#D8DAD3] text-[#2F312E] shadow-pill'

  const dockSurface = isDarkCanvas
    ? 'bg-[#262823]/94 border-[#3B3E36] text-[#F1F2EB] shadow-[0_16px_48px_rgba(0,0,0,0.55)]'
    : 'bg-[#FAF9F6]/94 border-[#D8DAD3] text-[#2F312E] shadow-pill'

  const dividerClass = isVertical
    ? cn('h-px w-6 my-0.5', isDarkCanvas ? 'bg-white/12' : 'bg-[#D8DAD3]')
    : cn('w-px h-6 mx-0.5', isDarkCanvas ? 'bg-white/12' : 'bg-[#D8DAD3]')

  const canvasThemes: { id: BackgroundStyle; label: string; preview: string; icon: React.ReactNode }[] = [
    { id: 'dot-grid', label: 'Linen Grid', preview: 'bg-[#F4F3EE] text-[#566246]', icon: <Grid className="w-3.5 h-3.5" /> },
    { id: 'minimal', label: 'Hârtie', preview: 'bg-[#FAF9F6] text-[#4A4A48]', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'dark', label: 'Espresso Dark', preview: 'bg-[#1C1D1A] text-[#F1F2EB]', icon: <Moon className="w-3.5 h-3.5" /> },
    { id: 'blueprint', label: 'Studio Slate', preview: 'bg-[#1A2B36] text-[#76BED0]', icon: <Compass className="w-3.5 h-3.5" /> },
  ]

  return (
    <>
      {isDragging && dragPreviewEdge && (
        <div
          className={cn(
            'absolute pointer-events-none z-30 rounded-3xl border-2 border-dashed border-[#E85A3C]/55 bg-[#E85A3C]/10 transition-all duration-200',
            dragPreviewEdge === 'left' && 'left-3 top-1/2 -translate-y-1/2 w-16 h-80',
            dragPreviewEdge === 'right' && 'right-3 top-1/2 -translate-y-1/2 w-16 h-80',
            dragPreviewEdge === 'top' && 'top-3 left-1/2 -translate-x-1/2 h-16 w-96',
            dragPreviewEdge === 'bottom' && 'bottom-3 left-1/2 -translate-x-1/2 h-16 w-96'
          )}
        />
      )}

      <div
        ref={dockRef}
        style={getDockStyle()}
        className={cn(
          'absolute z-40 pointer-events-auto select-none',
          !isDragging && 'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        )}
      >
        {/* Contextual Popovers */}
        {activeMenu && !isDragging && (
          <div className={cn('absolute z-50', popoverPositionClass)}>
            {activeMenu === 'drawing' && (
              <div
                className={cn(
                  'p-3.5 rounded-3xl border backdrop-blur-2xl animate-dock-pop flex flex-col gap-3 min-w-[270px]',
                  popoverSurface
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">Instrument</span>
                  <div className="flex gap-1">
                    <MiniBtn
                      active={currentTool === 'pencil'}
                      onClick={() => setCurrentTool('pencil')}
                      accent="bg-[#E85A3C] text-white"
                      isDark={isDarkCanvas}
                      label="Creion"
                      icon={<Pencil className="w-3.5 h-3.5" />}
                    />
                    <MiniBtn
                      active={currentTool === 'highlighter'}
                      onClick={() => setCurrentTool('highlighter')}
                      accent="bg-[#F7CB15] text-[#2F312E]"
                      isDark={isDarkCanvas}
                      label="Marker"
                      icon={<Highlighter className="w-3.5 h-3.5" />}
                    />
                    <MiniBtn
                      active={currentTool === 'eraser'}
                      onClick={() => setCurrentTool('eraser')}
                      accent="bg-[#4A4A48] text-white"
                      isDark={isDarkCanvas}
                      label="Radieră"
                      icon={<Eraser className="w-3.5 h-3.5" />}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold opacity-70">
                    <span>Grosime linie</span>
                    <span className="font-mono">{pencilSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="18"
                    value={pencilSize}
                    onChange={(e) => setPencilSize(Number(e.target.value))}
                    className="w-full accent-[#E85A3C] cursor-pointer h-1.5"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold opacity-70">Culoare</span>
                  <div className="flex items-center gap-2">
                    {DRAW_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => setPencilColor(c.hex)}
                        title={c.name}
                        className={cn(
                          'w-6 h-6 rounded-full transition-all duration-150 border shadow-sm hover:scale-115',
                          pencilColor === c.hex
                            ? 'ring-2 ring-offset-2 ring-[#E85A3C] scale-110 border-white'
                            : 'border-black/15'
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeMenu === 'shapes' && (
              <div
                className={cn(
                  'p-2.5 rounded-2xl border backdrop-blur-2xl animate-dock-pop flex items-center gap-1.5',
                  popoverSurface
                )}
              >
                <MiniBtn
                  active={currentTool === 'shape-rect'}
                  onClick={() => {
                    setCurrentTool('shape-rect')
                    setActiveMenu(null)
                  }}
                  accent="bg-[#566246] text-white"
                  isDark={isDarkCanvas}
                  label="Dreptunghi"
                  icon={<Square className="w-4 h-4" />}
                />
                <MiniBtn
                  active={currentTool === 'shape-ellipse'}
                  onClick={() => {
                    setCurrentTool('shape-ellipse')
                    setActiveMenu(null)
                  }}
                  accent="bg-[#566246] text-white"
                  isDark={isDarkCanvas}
                  label="Cerc"
                  icon={<Circle className="w-4 h-4" />}
                />
                <MiniBtn
                  active={currentTool === 'shape-arrow'}
                  onClick={() => {
                    setCurrentTool('shape-arrow')
                    setActiveMenu(null)
                  }}
                  accent="bg-[#566246] text-white"
                  isDark={isDarkCanvas}
                  label="Săgeată"
                  icon={<ArrowUpRight className="w-4 h-4" />}
                />
              </div>
            )}

            {activeMenu === 'notes' && (
              <div
                className={cn(
                  'p-3 rounded-3xl border backdrop-blur-2xl animate-dock-pop flex flex-col gap-2',
                  popoverSurface
                )}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 px-1">
                  Adaugă Notiță Adezivă
                </span>
                <div className="flex gap-2">
                  {STICKY_COLORS.map((color) => (
                    <button
                      key={color.c}
                      onClick={() => handleAddSticky(color.c)}
                      title={color.n}
                      className="w-9 h-9 rounded-xl shadow-sm hover:scale-110 hover:-translate-y-1 transition-all duration-200 border active:scale-95"
                      style={{ backgroundColor: color.c, borderColor: color.border }}
                    />
                  ))}
                </div>
              </div>
            )}

            {activeMenu === 'chord-stamp' && (
              <div
                className={cn(
                  'p-3.5 rounded-3xl border backdrop-blur-2xl animate-dock-pop flex flex-col gap-2.5 w-[250px]',
                  popoverSurface
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                    Ștampilă Acord (click pe tablă)
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[#76BED0]/20 text-[#2E8FA8] font-mono font-bold text-xs">
                    {activeChordStamp}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {QUICK_CHORDS.map((ch) => (
                    <button
                      key={ch}
                      onClick={() => {
                        setActiveChordStamp(ch)
                        setCurrentTool('chord-stamp')
                      }}
                      className={cn(
                        'py-1.5 rounded-xl font-mono text-xs font-bold transition-all active:scale-95',
                        activeChordStamp === ch
                          ? 'bg-[#2E8FA8] text-white shadow-sm'
                          : isDarkCanvas
                          ? 'bg-white/8 hover:bg-white/15 text-[#F1F2EB]'
                          : 'bg-[#ECECE4] hover:bg-[#E6F3F7] hover:text-[#2E8FA8] text-[#2F312E]'
                      )}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeMenu === 'settings' && (
              <div
                className={cn(
                  'p-4 rounded-3xl border backdrop-blur-2xl animate-dock-pop flex flex-col gap-3.5 w-[290px]',
                  popoverSurface
                )}
              >
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                    Fundal Tablă
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {canvasThemes.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setBackgroundStyle(t.id)}
                        className={cn(
                          'flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-95',
                          backgroundStyle === t.id
                            ? 'border-[#E85A3C] bg-[#E85A3C]/12 text-[#E85A3C] ring-1 ring-[#E85A3C]/30'
                            : isDarkCanvas
                            ? 'border-white/12 hover:bg-white/10 text-[#F1F2EB]'
                            : 'border-[#D8DAD3] hover:bg-[#ECECE4]/70 text-[#2F312E]'
                        )}
                      >
                        <span className={cn('w-5 h-5 rounded-md flex items-center justify-center border border-black/10', t.preview)}>
                          {t.icon}
                        </span>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => setGridSnap(!gridSnap)}
                    className={cn(
                      'flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition-all',
                      gridSnap
                        ? 'border-[#2E8FA8] bg-[#2E8FA8]/15 text-[#2E8FA8]'
                        : isDarkCanvas
                        ? 'border-white/12 text-[#D8DAD3] hover:bg-white/10'
                        : 'border-[#D8DAD3] text-[#4A4A48] hover:bg-[#ECECE4]'
                    )}
                  >
                    <Grid className="w-4 h-4" />
                    Snap Grid
                  </button>

                  <button
                    onClick={() => setDockConfig({ locked: !dockConfig.locked })}
                    className={cn(
                      'flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition-all',
                      dockConfig.locked
                        ? 'border-[#E5B20D] bg-[#F7CB15]/20 text-[#9B7A07]'
                        : isDarkCanvas
                        ? 'border-white/12 text-[#D8DAD3] hover:bg-white/10'
                        : 'border-[#D8DAD3] text-[#4A4A48] hover:bg-[#ECECE4]'
                    )}
                  >
                    {dockConfig.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    {dockConfig.locked ? 'Blocat' : 'Liber'}
                  </button>

                  <button
                    onClick={() => setDockConfig({ compact: !dockConfig.compact })}
                    className={cn(
                      'flex flex-col items-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition-all',
                      dockConfig.compact
                        ? 'border-[#566246] bg-[#A4C2A5]/25 text-[#566246]'
                        : isDarkCanvas
                        ? 'border-white/12 text-[#D8DAD3] hover:bg-white/10'
                        : 'border-[#D8DAD3] text-[#4A4A48] hover:bg-[#ECECE4]'
                    )}
                  >
                    {dockConfig.compact ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
                    {dockConfig.compact ? 'Compact' : 'Normal'}
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-current/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                      Poziție Bară
                    </span>
                    <button
                      onClick={() =>
                        setDockConfig({
                          orientation: isVertical ? 'horizontal' : 'vertical',
                        })
                      }
                      className="flex items-center gap-1 text-[10px] font-bold text-[#E85A3C] hover:underline"
                    >
                      {isVertical ? <Rows3 className="w-3 h-3" /> : <Columns3 className="w-3 h-3" />}
                      {isVertical ? 'Fă Orizontală' : 'Fă Verticală'}
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { id: 'bottom', label: 'Jos' },
                      { id: 'left', label: 'Stg' },
                      { id: 'right', label: 'Dr' },
                      { id: 'top', label: 'Sus' },
                      { id: 'center', label: 'Centru' },
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        onClick={() => snapToEdge(pos.id as any)}
                        className={cn(
                          'py-1.5 rounded-lg text-[10px] font-bold transition-colors',
                          dockConfig.edge === pos.id
                            ? 'bg-[#E85A3C] text-white'
                            : isDarkCanvas
                            ? 'bg-white/8 hover:bg-white/15 text-[#D8DAD3]'
                            : 'bg-[#ECECE4] hover:bg-[#D8DAD3] text-[#2F312E]'
                        )}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => resetDockPosition()}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-semibold opacity-70 hover:opacity-100 hover:bg-current/5 transition-all"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Resetează poziția implicită
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Interactive SmartDock Pill */}
        <div
          className={cn(
            'flex items-center backdrop-blur-2xl border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            isVertical ? 'flex-col py-2 px-1.5 rounded-[28px]' : 'flex-row px-2.5 py-1.5 rounded-full',
            dockConfig.compact ? 'gap-0.5' : 'gap-1',
            dockSurface,
            isDragging && 'ring-2 ring-[#E85A3C]/65 shadow-2xl'
          )}
        >
          {/* Drag Handle + Lock Button */}
          <div className={cn('flex items-center gap-0.5', isVertical ? 'flex-col pb-1' : 'flex-row pr-1')}>
            <button
              onPointerDown={handleDragStart}
              title={dockConfig.locked ? 'Bara este blocată' : 'Trage pentru a muta bara oriunde'}
              className={cn(
                'flex items-center justify-center rounded-full transition-all duration-200',
                dockConfig.compact ? 'p-1.5' : 'p-2',
                dockConfig.locked
                  ? 'opacity-35 cursor-not-allowed'
                  : isDarkCanvas
                  ? 'text-[#A4C2A5] hover:text-white hover:bg-white/10 cursor-grab active:cursor-grabbing'
                  : 'text-[#878E88] hover:text-[#2F312E] hover:bg-[#ECECE4] cursor-grab active:cursor-grabbing'
              )}
            >
              {isVertical ? <GripHorizontal className="w-4 h-4" /> : <GripVertical className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setDockConfig({ locked: !dockConfig.locked })}
              title={dockConfig.locked ? 'Deblochează poziția barei' : 'Blochează poziția barei aici'}
              className={cn(
                'flex items-center justify-center rounded-full transition-all duration-200 p-1.5',
                dockConfig.locked
                  ? 'bg-[#F7CB15]/25 text-[#B58900] hover:bg-[#F7CB15]/35'
                  : isDarkCanvas
                  ? 'text-[#878E88] hover:text-[#F1F2EB] hover:bg-white/10'
                  : 'text-[#878E88] hover:text-[#2F312E] hover:bg-[#ECECE4]'
              )}
            >
              {dockConfig.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className={dividerClass} />

          {/* Undo / Redo */}
          <div className={cn('flex items-center', isVertical ? 'flex-col gap-0.5' : 'flex-row gap-0.5')}>
            <ToolBtn
              onClick={undo}
              disabled={past.length === 0}
              icon={<Undo2 />}
              label="Undo"
              shortcut="Ctrl+Z"
              colorClass="text-[#747A74] hover:text-[#2F312E] hover:bg-[#ECECE4]"
              darkColorClass="text-[#A4A8A0] hover:text-[#F1F2EB] hover:bg-white/10"
              activeClass=""
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />
            <ToolBtn
              onClick={redo}
              disabled={future.length === 0}
              icon={<Redo2 />}
              label="Redo"
              shortcut="Ctrl+Y"
              colorClass="text-[#747A74] hover:text-[#2F312E] hover:bg-[#ECECE4]"
              darkColorClass="text-[#A4A8A0] hover:text-[#F1F2EB] hover:bg-white/10"
              activeClass=""
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />
          </div>

          <div className={dividerClass} />

          {/* Warm Studio Fusion Color-Coded Tools */}
          <div className={cn('flex items-center', isVertical ? 'flex-col gap-1' : 'flex-row gap-1')}>
            {/* Select — Warm Charcoal / Ink */}
            <ToolBtn
              active={currentTool === 'pointer'}
              onClick={() => {
                setCurrentTool('pointer')
                setActiveMenu(null)
              }}
              icon={<MousePointer2 />}
              label="Selectează"
              shortcut="V"
              colorClass="text-[#2F312E] bg-[#ECECE4] hover:bg-[#DFE1D8]"
              darkColorClass="text-[#F1F2EB] bg-white/8 hover:bg-white/15"
              activeClass="bg-[#2F312E] text-[#FAF9F6] shadow-[0_6px_18px_-3px_rgba(47,49,46,0.45)] ring-1 ring-white/15"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            {/* View / Pan Hand — Sage Olive */}
            <ToolBtn
              active={currentTool === 'hand'}
              onClick={() => {
                setCurrentTool('hand')
                setActiveMenu(null)
              }}
              icon={<Hand />}
              label="Mod Vizualizare / Mută Tabla"
              shortcut="H / Space"
              colorClass="text-[#566246] bg-[#E3EDE3] hover:bg-[#D3E3D3]"
              darkColorClass="text-[#A4C2A5] bg-[#A4C2A5]/14 hover:bg-[#A4C2A5]/24"
              activeClass="bg-[#566246] text-[#F1F2EB] shadow-[0_6px_18px_-3px_rgba(86,98,70,0.5)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            {/* Text — Studio Sky Deep */}
            <ToolBtn
              active={currentTool === 'text'}
              onClick={handleAddText}
              icon={<Type />}
              label="Adaugă Text"
              shortcut="T"
              colorClass="text-[#23748A] bg-[#E3F3F8] hover:bg-[#CDEAF3]"
              darkColorClass="text-[#76BED0] bg-[#76BED0]/15 hover:bg-[#76BED0]/25"
              activeClass="bg-[#2E8FA8] text-white shadow-[0_6px_18px_-3px_rgba(46,143,168,0.5)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            {/* Draw — Signal Coral / Tomato */}
            <ToolBtn
              active={['pencil', 'highlighter', 'eraser'].includes(currentTool)}
              onClick={() => {
                if (!['pencil', 'highlighter', 'eraser'].includes(currentTool)) {
                  setCurrentTool('pencil')
                }
                setActiveMenu(activeMenu === 'drawing' ? null : 'drawing')
              }}
              icon={<Pencil />}
              label="Desen & Marker"
              shortcut="P"
              colorClass="text-[#E85A3C] bg-[#FDECE8] hover:bg-[#FAD9D1]"
              darkColorClass="text-[#F55D3E] bg-[#F55D3E]/16 hover:bg-[#F55D3E]/26"
              activeClass="bg-[#E85A3C] text-white shadow-[0_6px_18px_-3px_rgba(232,90,60,0.55)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
              hasSubmenu
            />

            {/* Shapes — Olive Accent */}
            <ToolBtn
              active={currentTool.startsWith('shape-')}
              onClick={() => setActiveMenu(activeMenu === 'shapes' ? null : 'shapes')}
              icon={<Square />}
              label="Forme & Săgeți"
              shortcut="S"
              colorClass="text-[#6D7A5E] bg-[#EAEFE6] hover:bg-[#DCE5D6]"
              darkColorClass="text-[#B8CEB8] bg-[#A4C2A5]/14 hover:bg-[#A4C2A5]/22"
              activeClass="bg-[#566246] text-white shadow-[0_6px_18px_-3px_rgba(86,98,70,0.45)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
              hasSubmenu
            />

            {/* Sticky Note — Bright Amber */}
            <ToolBtn
              active={activeMenu === 'notes'}
              onClick={() => setActiveMenu(activeMenu === 'notes' ? null : 'notes')}
              icon={<StickyNote />}
              label="Notiță Adezivă"
              shortcut="N"
              colorClass="text-[#9B7A07] bg-[#FEF6CE] hover:bg-[#FDEBA2]"
              darkColorClass="text-[#F7CB15] bg-[#F7CB15]/16 hover:bg-[#F7CB15]/26"
              activeClass="bg-[#F7CB15] text-[#2F312E] shadow-[0_6px_18px_-3px_rgba(247,203,21,0.55)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
              hasSubmenu
            />

            {/* Chord Stamp — Sky Blue */}
            <ToolBtn
              active={currentTool === 'chord-stamp'}
              onClick={() => {
                setCurrentTool('chord-stamp')
                setActiveMenu(activeMenu === 'chord-stamp' ? null : 'chord-stamp')
              }}
              icon={<Music />}
              label={`Ștampilă Acord (${activeChordStamp})`}
              shortcut="C"
              colorClass="text-[#2E8FA8] bg-[#E2F2F7] hover:bg-[#C9E7F0]"
              darkColorClass="text-[#76BED0] bg-[#76BED0]/16 hover:bg-[#76BED0]/28"
              activeClass="bg-[#2E8FA8] text-white shadow-[0_6px_18px_-3px_rgba(46,143,168,0.5)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
              hasSubmenu
            />
          </div>

          <div className={dividerClass} />

          {/* Lyrics Import, Audio, Sound Palette & Settings */}
          <div className={cn('flex items-center', isVertical ? 'flex-col gap-1' : 'flex-row gap-1')}>
            <ToolBtn
              onClick={() => {
                setActiveMenu(null)
                setIsLyricModalOpen(true)
              }}
              icon={<FileText />}
              label="Importă Versuri"
              shortcut="L"
              colorClass="text-[#566246] bg-[#E6EEE6] hover:bg-[#D5E3D5]"
              darkColorClass="text-[#A4C2A5] bg-[#A4C2A5]/14 hover:bg-[#A4C2A5]/24"
              activeClass="bg-[#566246] text-white"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            <ToolBtn
              onClick={() => {
                setActiveMenu(null)
                openAudioStudio('record')
              }}
              icon={<Mic />}
              label="Înregistrează / Încarcă Audio"
              colorClass="text-[#E85A3C] bg-[#FDECE8] hover:bg-[#FAD9D1]"
              darkColorClass="text-[#F55D3E] bg-[#F55D3E]/16 hover:bg-[#F55D3E]/26"
              activeClass="bg-[#E85A3C] text-white"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            <ToolBtn
              active={isSoundPaletteOpen}
              onClick={() => {
                setActiveMenu(null)
                setSoundPaletteOpen(!isSoundPaletteOpen)
              }}
              icon={<Volume2 />}
              label="Sound Palette (Ascultă)"
              colorClass="text-[#23748A] bg-[#E3F3F8] hover:bg-[#CDEAF3]"
              darkColorClass="text-[#76BED0] bg-[#76BED0]/16 hover:bg-[#76BED0]/28"
              activeClass="bg-[#2E8FA8] text-white"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
            />

            <ToolBtn
              active={activeMenu === 'settings'}
              onClick={() => setActiveMenu(activeMenu === 'settings' ? null : 'settings')}
              icon={<Settings2 />}
              label="Temă & Personalizare Bară"
              colorClass="text-[#4A4A48] bg-[#ECECE4] hover:bg-[#DFDFD6]"
              darkColorClass="text-[#D8DAD3] bg-white/8 hover:bg-white/15"
              activeClass="bg-[#E85A3C] text-white shadow-[0_6px_18px_-3px_rgba(232,90,60,0.5)]"
              isDark={isDarkCanvas}
              isVertical={isVertical}
              popoverSide={popoverSide}
              compact={dockConfig.compact}
              hasSubmenu
            />
          </div>
        </div>
      </div>

      <LyricBlockModal isOpen={isLyricModalOpen} onClose={() => setIsLyricModalOpen(false)} />
    </>
  )
}

interface ToolBtnProps {
  active?: boolean
  onClick: () => void
  icon: React.ReactElement
  label: string
  shortcut?: string
  disabled?: boolean
  colorClass: string
  darkColorClass: string
  activeClass: string
  isDark: boolean
  isVertical: boolean
  popoverSide: 'top' | 'bottom' | 'left' | 'right'
  compact?: boolean
  hasSubmenu?: boolean
}

function ToolBtn({
  active,
  onClick,
  icon,
  label,
  shortcut,
  disabled,
  colorClass,
  darkColorClass,
  activeClass,
  isDark,
  isVertical,
  popoverSide,
  compact,
  hasSubmenu,
}: ToolBtnProps) {
  const tooltipPos = {
    top: '-top-11 left-1/2 -translate-x-1/2',
    bottom: '-bottom-11 left-1/2 -translate-x-1/2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-3',
    right: 'left-full top-1/2 -translate-y-1/2 ml-3',
  }[popoverSide]

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'group relative flex items-center justify-center rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
        compact ? 'p-2' : 'p-2.5',
        disabled
          ? 'opacity-25 cursor-not-allowed'
          : isVertical
          ? 'hover:scale-110 active:scale-95'
          : 'hover:-translate-y-1 hover:scale-110 active:scale-95',
        active ? cn(activeClass, 'scale-105') : !disabled && (isDark ? darkColorClass : colorClass)
      )}
    >
      {React.cloneElement(icon, {
        className: cn(compact ? 'w-4 h-4' : 'w-[18px] h-[18px]', 'transition-transform duration-200'),
        strokeWidth: active ? 2.4 : 2.1,
      })}

      {hasSubmenu && (
        <span
          className={cn(
            'absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full transition-opacity',
            active ? 'bg-current opacity-80' : 'bg-current opacity-40'
          )}
        />
      )}

      {!disabled && (
        <span
          className={cn(
            'absolute px-2.5 py-1 rounded-xl bg-[#2F312E]/95 text-[#FAF9F6] text-[11px] font-semibold shadow-lg opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150 pointer-events-none whitespace-nowrap flex items-center gap-1.5 z-50',
            tooltipPos
          )}
        >
          <span>{label}</span>
          {shortcut && (
            <kbd className="px-1.5 py-0.5 rounded bg-white/15 text-[9px] font-mono text-[#F7CB15]">
              {shortcut}
            </kbd>
          )}
        </span>
      )}
    </button>
  )
}

function MiniBtn({
  active,
  onClick,
  accent,
  isDark,
  label,
  icon,
}: {
  active: boolean
  onClick: () => void
  accent: string
  isDark: boolean
  label: string
  icon: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
        active
          ? cn(accent, 'shadow-sm')
          : isDark
          ? 'bg-white/8 hover:bg-white/15 text-[#F1F2EB]'
          : 'bg-[#ECECE4] hover:bg-[#DFDFD6] text-[#2F312E]'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
