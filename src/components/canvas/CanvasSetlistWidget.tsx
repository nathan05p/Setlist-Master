'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  BoardSetlistItem,
  DEFAULT_BOARD_SETLIST,
  useBoardSetlistStore,
} from '@/store/useBoardSetlistStore'
import { useBoardProgram } from '@/hooks/use-board-program'
import { useClickStore } from '@/store/useClickStore'
import { useCanvasStore, DraggingSongPreview } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePcoStore } from '@/store/usePcoStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { fetchPcoPlans, fetchPlanDetails, fetchPcoSongLyrics } from '@/lib/pcoApi'
import { buildBoardSongDropLayers } from '@/lib/smartChords'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { cn } from '@/lib/utils'
import {
  ArrowDown,
  ArrowRightFromLine,
  ArrowUp,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  Ellipsis,
  FileText,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  ListMusic,
  Loader2,
  Lock,
  Plus,
  Timer,
  Trash2,
  Unlock,
  Volume2,
  X,
} from 'lucide-react'

const QUICK_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'Am', 'Bm', 'Cm', 'Dm', 'Em', 'F#m', 'Gm']

const MENU_ITEM = 'min-h-11 gap-2.5 rounded-xl px-3 text-[13px] font-semibold'

interface CanvasSetlistWidgetProps {
  boardId: string
  isDarkSurface?: boolean
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export function CanvasSetlistWidget({
  boardId,
  isDarkSurface = false,
  containerRef,
}: CanvasSetlistWidgetProps) {
  const widget = useBoardSetlistStore((s) => s.byBoard[boardId] || DEFAULT_BOARD_SETLIST)
  const {
    addItem,
    removeItem,
    reorderItems,
    setActiveItem,
    setPosition,
    setVisible,
    toggleCollapsed,
    toggleLocked,
    setBoardItems,
  } = useBoardSetlistStore()

  const { currentRow } = useBoardProgram()
  const { updateConfig, setNumerator } = useClickStore()
  const {
    setBoardMusicSettings,
    setDraggingSong,
    setPlacingSetlist,
    addLayers,
    stagePosition,
    stageScale,
    layers,
    setCurrentTool,
  } = useCanvasStore()
  const { songs, folders } = useLibraryStore()
  const { setCurrentSongId, setSongPreviewOpen } = useWorkspaceStore()
  const { plans, setPlansData } = usePcoStore()

  // Dragging widget position
  const [isDraggingCard, setIsDraggingCard] = useState(false)
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)

  // Drag-and-drop song reordering inside list + drag-to-board
  const [dragRowIdx, setDragRowIdx] = useState<number | null>(null)
  const [overRowIdx, setOverRowIdx] = useState<number | null>(null)
  const [droppingItemId, setDroppingItemId] = useState<string | null>(null)

  // Manual quick-add form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newKey, setNewKey] = useState('G')
  const [newBpm, setNewBpm] = useState('72')
  const [newMeter, setNewMeter] = useState('4/4')
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(null)

  // Predefined library setlists picker
  const [showLibrarySetlists, setShowLibrarySetlists] = useState(false)

  // PCO inline sync picker
  const [showPcoPicker, setShowPcoPicker] = useState(false)
  const [isLoadingPco, setIsLoadingPco] = useState(false)
  const [pcoErr, setPcoErr] = useState<string | null>(null)
  const [auditioningItemId, setAuditioningItemId] = useState<string | null>(null)
  const updateSetlistItem = useBoardSetlistStore((s) => s.updateItem)

  useEffect(() => {
    if (!isDraggingCard) return
    const onMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return
      const dx = e.clientX - dragStartRef.current.px
      const dy = e.clientY - dragStartRef.current.py
      const bounds = containerRef?.current?.getBoundingClientRect()
      const maxX = bounds ? Math.max(20, bounds.width - 330) : 900
      const maxY = bounds ? Math.max(20, bounds.height - 120) : 650
      setPosition(
        boardId,
        Math.max(12, Math.min(maxX, dragStartRef.current.ox + dx)),
        Math.max(60, Math.min(maxY, dragStartRef.current.oy + dy))
      )
    }
    const onUp = () => {
      setIsDraggingCard(false)
      dragStartRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [isDraggingCard, boardId, containerRef, setPosition])

  if (!widget.visible) return null

  const syncItemToDaw = (item: BoardSetlistItem) => {
    setActiveItem(boardId, item.id)
    // Without a library song, the key and transpose tools act on the board
    setCurrentSongId(resolveLibraryMatch(item)?.id ?? null)
    if (item.songKey) {
      setBoardMusicSettings({ boardKey: item.songKey })
    }
    if (item.bpm && item.bpm >= 20 && item.bpm <= 300) {
      updateConfig({ bpm: item.bpm })
    }
    if (item.meter) {
      const m = item.meter.match(/^(\d+)\s*\/\s*(\d+)$/)
      if (m) {
        const num = Math.max(1, Math.min(16, parseInt(m[1], 10)))
        const den = parseInt(m[2], 10)
        setNumerator(num)
        if (den === 2 || den === 4 || den === 8 || den === 16) {
          updateConfig({ denominator: den })
        }
      }
    }
    // Live-update running metronome immediately if active
    if (clickLiveScheduler.getStatus().isPlaying) {
      const latest = useClickStore.getState().config
      clickLiveScheduler.updateConfig({ ...latest, lengthMode: 'infinite', countInBars: 0 })
    }
  }

  const handleAuditionKey = async (e: React.MouseEvent, item: BoardSetlistItem) => {
    e.stopPropagation()
    syncItemToDaw(item)
    if (!item.songKey) return
    setAuditioningItemId(item.id)
    await auditionChordText(item.songKey, 4)
    setTimeout(() => setAuditioningItemId(null), 700)
  }

  const handleClickBpm = (e: React.MouseEvent, item: BoardSetlistItem) => {
    e.stopPropagation()
    syncItemToDaw(item)
    // If metronome isn't playing yet, start it right at this song's BPM!
    if (!clickLiveScheduler.getStatus().isPlaying) {
      const latest = useClickStore.getState().config
      clickLiveScheduler.start({ ...latest, lengthMode: 'infinite', countInBars: 0 })
    }
  }

  const resolveLibraryMatch = (item: Pick<BoardSetlistItem, 'title' | 'librarySongId'>) => {
    if (item.librarySongId) {
      const byId = songs.find((s) => s.id === item.librarySongId)
      if (byId) return byId
    }
    const norm = item.title.trim().toLowerCase()
    return songs.find((s) => s.title.trim().toLowerCase() === norm) || null
  }

  const openSheet = (songId: string) => {
    setCurrentSongId(songId)
    setSongPreviewOpen(true)
  }

  const buildDragPayload = (item: BoardSetlistItem): DraggingSongPreview => {
    const libMatch = resolveLibraryMatch(item)
    return {
      source: 'setlist',
      title: item.title,
      songKey: item.songKey || libMatch?.original_key,
      bpm: item.bpm ?? libMatch?.tempo ?? null,
      meter: item.meter || libMatch?.time_signature || '4/4',
      lyrics: item.lyrics || libMatch?.lyrics || undefined,
      chordChart: item.chordChart || undefined,
      structure: item.structure ?? libMatch?.structure ?? null,
      pcoSongId: item.pcoSongId,
      librarySongId: libMatch?.id || item.librarySongId,
      boardId,
      itemId: item.id,
    }
  }

  const handleRowDragStart = (e: React.DragEvent, item: BoardSetlistItem, idx: number) => {
    setDragRowIdx(idx)
    const payload = buildDragPayload(item)
    setDraggingSong(payload)

    e.dataTransfer.effectAllowed = 'copyMove'
    e.dataTransfer.setData('application/vnd.setlistmaster.board-song', JSON.stringify(payload))
    e.dataTransfer.setData('text/plain', item.title)

    // Create a crisp, compact floating drag pill so dragging to canvas feels effortless
    if (typeof document !== 'undefined' && e.dataTransfer.setDragImage) {
      const ghost = document.createElement('div')
      ghost.style.cssText =
        'position:fixed;top:-9999px;left:-9999px;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:12px;background:#1F1F1D;color:#FAF9F6;font-family:inherit;font-size:12px;font-weight:700;box-shadow:0 12px 28px rgba(0,0,0,0.22);border:1px solid rgba(255,255,255,0.12);white-space:nowrap;'
      ghost.textContent = `♪ ${item.title}${item.songKey ? `  •  ${item.songKey}` : ''}`
      document.body.appendChild(ghost)
      e.dataTransfer.setDragImage(ghost, 20, 18)
      requestAnimationFrame(() => {
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost)
      })
    }
  }

  const handleQuickDropToBoard = async (e: React.MouseEvent, item: BoardSetlistItem) => {
    e.stopPropagation()
    syncItemToDaw(item)
    const payload = buildDragPayload(item)
    let lyrics = payload.lyrics
    let chordChart = payload.chordChart
    let structure = payload.structure

    if (!lyrics && !chordChart && (!structure || structure.length === 0) && item.pcoSongId) {
      try {
        setDroppingItemId(item.id)
        const res = await fetchPcoSongLyrics(item.pcoSongId)
        chordChart = res.best?.chordChart || undefined
        lyrics = res.best?.lyrics || undefined
        if (chordChart || lyrics) {
          updateSetlistItem(boardId, item.id, { chordChart, lyrics })
        }
      } catch {
        // fallback to skeleton
      } finally {
        setDroppingItemId(null)
      }
    }

    const containerW = containerRef?.current?.clientWidth || 960
    const containerH = containerRef?.current?.clientHeight || 640
    const dropX = Math.round((containerW * 0.42 - stagePosition.x) / stageScale)
    const dropY = Math.round((containerH * 0.2 - stagePosition.y) / stageScale)

    const created = buildBoardSongDropLayers(
      {
        title: item.title,
        songKey: item.songKey,
        bpm: item.bpm,
        meter: item.meter,
        lyrics,
        chordChart,
        structure,
        note: item.note,
        librarySongId: payload.librarySongId,
      },
      boardId,
      Math.max(80, dropX),
      Math.max(90, dropY),
      layers.length + 1
    )
    addLayers(created)
    setCurrentTool('pointer')
  }

  const handleAddManual = () => {
    if (!newTitle.trim()) return
    const parsedBpm = parseInt(newBpm, 10)
    const matchedSong = selectedLibraryId
      ? songs.find((s) => s.id === selectedLibraryId)
      : songs.find((s) => s.title.trim().toLowerCase() === newTitle.trim().toLowerCase())

    addItem(boardId, {
      title: newTitle.trim(),
      songKey: newKey.trim() || matchedSong?.original_key || 'G',
      bpm:
        !isNaN(parsedBpm) && parsedBpm >= 20 && parsedBpm <= 300
          ? parsedBpm
          : matchedSong?.tempo || null,
      meter: newMeter || matchedSong?.time_signature || '4/4',
      librarySongId: matchedSong?.id,
      lyrics: matchedSong?.lyrics || undefined,
      structure: matchedSong?.structure || null,
    })
    // The first song of an empty list becomes the chosen row
    if (widget.items.length === 0) setCurrentSongId(matchedSong?.id ?? null)
    setNewTitle('')
    setSelectedLibraryId(null)
    setShowAddForm(false)
  }

  const matchingLibrarySuggestions =
    showAddForm && newTitle.trim().length >= 2
      ? songs
          .filter((s) => s.title.toLowerCase().includes(newTitle.trim().toLowerCase()))
          .slice(0, 4)
      : []

  const handleOpenPcoPicker = async () => {
    const next = !showPcoPicker
    setShowPcoPicker(next)
    setPcoErr(null)
    if (next && plans.length === 0) {
      try {
        setIsLoadingPco(true)
        const data = await fetchPcoPlans()
        setPlansData(data.serviceTypes, data.plans)
      } catch (err: any) {
        setPcoErr(err?.message || 'Nu am putut încărca planurile din Planning Center.')
      } finally {
        setIsLoadingPco(false)
      }
    }
  }

  const handleImportPcoPlan = async (serviceTypeId: string, planId: string, label: string) => {
    try {
      setIsLoadingPco(true)
      setPcoErr(null)
      const details = await fetchPlanDetails(serviceTypeId, planId)
      const songsOnly = details.items.filter((i) => i.itemType === 'song')
      if (songsOnly.length === 0) {
        setPcoErr('Planul ales nu conține piese.')
        return
      }
      setBoardItems(
        boardId,
        songsOnly.map((s) => ({
          title: s.title,
          songKey: s.songKey || 'G',
          bpm: s.bpm || null,
          meter: s.meter || '4/4',
          note: s.arrangementName,
          pcoSongId: s.songId,
          arrangementId: s.arrangementId,
          lyrics: s.lyrics,
          chordChart: s.chordChart,
        })),
        `PCO • ${label}`
      )
      // Sync first song immediately to DAW bar
      const first = songsOnly[0]
      setCurrentSongId(resolveLibraryMatch(first)?.id ?? null)
      if (first.songKey) setBoardMusicSettings({ boardKey: first.songKey })
      if (first.bpm) updateConfig({ bpm: first.bpm })
      setShowPcoPicker(false)
    } catch (err: any) {
      setPcoErr(err?.message || 'Eroare la importul din PCO.')
    } finally {
      setIsLoadingPco(false)
    }
  }

  return (
    <div
      className="absolute z-30 pointer-events-auto select-none max-w-[calc(100%-24px)]"
      style={{
        left: `${widget.position.x}px`,
        top: `${widget.position.y}px`,
        width: widget.collapsed ? '240px' : '316px',
      }}
    >
      <div
        className={cn(
          'rounded-2xl border backdrop-blur-2xl shadow-xl overflow-hidden transition-shadow',
          isDraggingCard && 'shadow-2xl ring-2 ring-[#1F1F1D]/25',
          isDarkSurface
            ? 'bg-[#1C1C1A]/95 border-[#2E2E2B] text-[#F2F1EC]'
            : 'bg-[#FDFCFA]/95 border-[#E2E0D8] text-[#1A1A18]'
        )}
      >
        {/* ==================== DRAGGABLE HEADER ==================== */}
        <div
          onPointerDown={(e) => {
            if (widget.locked) return
            if ((e.target as HTMLElement).closest('button')) return
            e.preventDefault()
            setIsDraggingCard(true)
            dragStartRef.current = {
              px: e.clientX,
              py: e.clientY,
              ox: widget.position.x,
              oy: widget.position.y,
            }
          }}
          className={cn(
            'flex items-center justify-between gap-2 px-3 py-2.5 border-b',
            !widget.locked && 'cursor-grab active:cursor-grabbing touch-none',
            isDarkSurface
              ? 'bg-[#242421]/95 border-[#2E2E2B]'
              : 'bg-[#F4F2EC]/95 border-[#E5E3DC]'
          )}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <GripVertical
              className={cn('w-3.5 h-3.5 shrink-0', widget.locked ? 'opacity-25' : 'opacity-45')}
            />
            <ListMusic className={cn('w-3.5 h-3.5 shrink-0', isDarkSurface ? 'text-[#C8C5BA]' : 'text-[#4A4944]')} />
            <div className="min-w-0">
              <div className="text-xs font-extrabold leading-tight truncate tracking-tight">
                Ordinea pieselor
              </div>
              {widget.sourceLabel && !widget.collapsed && (
                <div className="text-[11px] font-medium opacity-80 truncate">
                  {widget.sourceLabel}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleLocked(boardId)}
              title={widget.locked ? 'Deblochează poziția' : 'Fixează poziția pe tablă'}
              className={cn(
                'p-1 rounded-lg transition-colors',
                widget.locked
                  ? isDarkSurface
                    ? 'text-[#F2F1EC] bg-white/15'
                    : 'text-[#1F1F1D] bg-[#E5E2DA]'
                  : 'opacity-50 hover:opacity-100 hover:bg-current/10'
              )}
            >
              {widget.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => toggleCollapsed(boardId)}
              title={widget.collapsed ? 'Extinde lista' : 'Restrânge'}
              className="p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-current/10 transition-colors"
            >
              {widget.collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setVisible(boardId, false)}
              title="Ascunde lista (o poți redeschide din bara DAW)"
              className="p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-current/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ==================== BODY: VERTICAL SONG ORDER ==================== */}
        {!widget.collapsed && (
          <div className="p-2.5 space-y-2">
            {/* Song Rows */}
            <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-0.5">
              {widget.items.length === 0 ? (
                <div
                  className={cn(
                    'py-5 px-3 rounded-xl border border-dashed text-center space-y-1.5',
                    isDarkSurface
                      ? 'border-white/15 text-[#A4A8A0]'
                      : 'border-[#C8CBC2] text-[#6C6961]'
                  )}
                >
                  <p className="text-xs font-bold">Nicio piesă în ordine încă</p>
                  <p className="text-[11px] opacity-80">
                    Importă programul din Planning Center sau adaugă manual piesele una sub alta.
                  </p>
                </div>
              ) : (
                widget.items.map((item, idx) => {
                  const isActive = currentRow?.id === item.id
                  const isOver = overRowIdx === idx && dragRowIdx !== idx
                  const isDraggingThis = dragRowIdx === idx
                  const libMatch = resolveLibraryMatch(item)
                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleRowDragStart(e, item, idx)}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        if (dragRowIdx !== null) {
                          setOverRowIdx(idx)
                        }
                      }}
                      onDragLeave={() => setOverRowIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        if (dragRowIdx !== null && dragRowIdx !== idx) {
                          reorderItems(boardId, dragRowIdx, idx)
                        }
                        setDragRowIdx(null)
                        setOverRowIdx(null)
                        setDraggingSong(null)
                      }}
                      onDragEnd={() => {
                        setDragRowIdx(null)
                        setOverRowIdx(null)
                        setDraggingSong(null)
                      }}
                      onClick={() => syncItemToDaw(item)}
                      title="Trage pe tablă pentru a plasa versurile & structura (sau trage în listă pentru reordonare)"
                      className={cn(
                        'group rounded-xl border px-2.5 py-2 transition-all duration-200 cursor-grab active:cursor-grabbing',
                        isDraggingThis && 'opacity-45 scale-[0.98]',
                        isOver &&
                          (isDarkSurface
                            ? 'ring-2 ring-[#F2F1EC]/50'
                            : 'ring-2 ring-[#1F1F1D]/45'),
                        isActive
                          ? isDarkSurface
                            ? 'bg-[#262623] border-[#F2F1EC]/30 shadow-sm'
                            : 'bg-[#F3F1EB] border-[#1F1F1D]/25 shadow-xs'
                          : isDarkSurface
                          ? 'bg-[#161615] border-[#2A2A27] hover:border-[#42423D] hover:bg-[#1E1E1C]'
                          : 'bg-white border-[#E7E5DE] hover:border-[#C8C5BA] hover:bg-[#FCFBF8]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className={cn(
                              'w-5 h-5 rounded-md font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 transition-colors',
                              isActive
                                ? isDarkSurface
                                  ? 'bg-[#F2F1EC] text-[#1A1A18]'
                                  : 'bg-[#1F1F1D] text-[#FAF9F6]'
                                : isDarkSurface
                                ? 'bg-white/10 text-[#B8B5AA]'
                                : 'bg-[#EFECE6] text-[#5C5A54]'
                            )}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            aria-current={isActive}
                            onClick={(e) => {
                              e.stopPropagation()
                              syncItemToDaw(item)
                            }}
                            className="min-w-0 truncate text-left text-[13px] font-bold"
                          >
                            {item.title}
                          </button>
                        </div>

                        <div className="-my-1 flex shrink-0 items-center">
                          <button
                            type="button"
                            onClick={(e) => handleQuickDropToBoard(e, item)}
                            disabled={droppingItemId === item.id}
                            aria-label={`Plasează pe tablă ${item.title}`}
                            title="Plasează piesa cu versuri și structură pe tablă"
                            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-current/10"
                          >
                            {droppingItemId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ArrowRightFromLine className="h-4 w-4" />
                            )}
                          </button>
                          {/* Portal events bubble through React, and the row reacts to clicks */}
                          <div onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                aria-label={`Opțiuni pentru ${item.title}`}
                                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-current/10"
                              >
                                <Ellipsis className="h-4 w-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
                                <DropdownMenuItem
                                  disabled={!libMatch}
                                  onClick={() => libMatch && openSheet(libMatch.id)}
                                  className={MENU_ITEM}
                                >
                                  <FileText /> Vezi foaia
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={idx === 0}
                                  onClick={() => reorderItems(boardId, idx, idx - 1)}
                                  className={MENU_ITEM}
                                >
                                  <ArrowUp /> Mută mai sus
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={idx === widget.items.length - 1}
                                  onClick={() => reorderItems(boardId, idx, idx + 1)}
                                  className={MENU_ITEM}
                                >
                                  <ArrowDown /> Mută mai jos
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => removeItem(boardId, item.id)}
                                  className={MENU_ITEM}
                                >
                                  <Trash2 /> Elimină piesa
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Clickable Key + BPM badges + subtle lyrics/structure hint */}
                      <div className="mt-1.5 pl-7 flex items-center gap-1.5 flex-wrap">
                        {item.songKey && (
                          <button
                            type="button"
                            onClick={(e) => handleAuditionKey(e, item)}
                            title={`Ascultă tonalitatea ${item.songKey} și setează pe bara DAW`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border transition-all active:scale-95',
                              auditioningItemId === item.id
                                ? 'bg-[#354659] border-[#354659] text-white'
                                : isDarkSurface
                                ? 'bg-[#22272D] border-[#323A44] text-[#9BB4CC] hover:bg-[#2A3038]'
                                : 'bg-[#EFF1F4] border-[#DCE1E8] text-[#354659] hover:bg-[#E4E8EE]'
                            )}
                          >
                            <Volume2 className="w-2.5 h-2.5 opacity-75" />
                            {item.songKey}
                          </button>
                        )}

                        {item.bpm && (
                          <button
                            type="button"
                            onClick={(e) => handleClickBpm(e, item)}
                            title={`Pornește / actualizează metronomul la ${item.bpm} BPM (${item.meter})`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border transition-all active:scale-95',
                              isDarkSurface
                                ? 'bg-[#252420] border-[#383630] text-[#C8C3B4] hover:bg-[#2F2E29]'
                                : 'bg-[#F4F2EC] border-[#E3E0D6] text-[#57544C] hover:bg-[#EAE7DF]'
                            )}
                          >
                            <Timer className="w-2.5 h-2.5 opacity-70" />
                            {item.bpm} BPM
                            {item.meter && <span className="opacity-80">• {item.meter}</span>}
                          </button>
                        )}

                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Inline PCO Quick Plan Picker */}
            {showPcoPicker && (
              <div
                className={cn(
                  'p-2.5 rounded-xl border space-y-2',
                  isDarkSurface
                    ? 'bg-[#181816] border-[#2E2E2B]'
                    : 'bg-[#F4F2EC] border-[#E2E0D8]'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5A54]">
                    Alege program din Planning Center
                  </span>
                  <button
                aria-label="Închide lista de programe"
                    type="button"
                    onClick={() => setShowPcoPicker(false)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {pcoErr && <p className="text-[11px] text-[#9E473E] font-semibold">{pcoErr}</p>}

                {isLoadingPco ? (
                  <div className="flex items-center justify-center gap-2 py-3 text-xs opacity-70">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Se încarcă planurile...
                  </div>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {plans.slice(0, 10).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          handleImportPcoPlan(p.serviceTypeId, p.id, `${p.dates}`)
                        }
                        className={cn(
                          'w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors flex items-center justify-between gap-2',
                          isDarkSurface
                            ? 'hover:bg-white/10 text-[#E6E5DF]'
                            : 'hover:bg-white text-[#1A1A18]'
                        )}
                      >
                        <span className="truncate">
                          {p.dates} — {p.serviceTypeName}
                        </span>
                        <span className="text-[11px] font-mono opacity-80 shrink-0">
                          Importă
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Inline Manual Add Form */}
            {showAddForm && (
              <div
                className={cn(
                  'p-2.5 rounded-xl border space-y-2',
                  isDarkSurface
                    ? 'bg-[#181816] border-[#2E2E2B]'
                    : 'bg-[#F4F2EC] border-[#E2E0D8]'
                )}
              >
                <input aria-label="Titlu piesă"
                  autoFocus
                  type="text"
                  placeholder="Titlu piesă..."
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value)
                    setSelectedLibraryId(null)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddManual()}
                  className={cn(
                    'w-full h-8 px-2.5 rounded-lg text-xs font-semibold border outline-none',
                    isDarkSurface
                      ? 'bg-[#222220] border-[#363632] text-white'
                      : 'bg-white border-[#DFDDD5] text-[#1A1A18] focus:border-[#1F1F1D]'
                  )}
                />
                {matchingLibrarySuggestions.length > 0 && !selectedLibraryId && (
                  <div className="rounded-lg border border-[#DFDDD5] bg-white overflow-hidden divide-y divide-[#ECEAE2]">
                    {matchingLibrarySuggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedLibraryId(s.id)
                          setNewTitle(s.title)
                          if (s.original_key) setNewKey(s.original_key)
                          if (s.tempo) setNewBpm(String(s.tempo))
                          if (s.time_signature) setNewMeter(s.time_signature)
                        }}
                        className="w-full px-2.5 py-1.5 text-left text-[12px] font-semibold text-[#1A1A18] hover:bg-[#F5F4F0] flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{s.title}</span>
                        <span className="text-[11px] font-mono text-[#706E67] shrink-0">
                          {s.original_key || '—'} • Din bibliotecă
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                aria-label="Tonalitate"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    className={cn(
                      'h-8 px-1.5 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#222220] border-[#363632] text-[#9BB4CC]'
                        : 'bg-white border-[#DFDDD5] text-[#354659]'
                    )}
                  >
                    {QUICK_KEYS.map((k) => (
                      <option key={k} value={k} className="text-[#1A1A18]">
                        {k}
                      </option>
                    ))}
                  </select>
                  <input aria-label="BPM"
                    type="number"
                    min={20}
                    max={300}
                    placeholder="BPM"
                    value={newBpm}
                    onChange={(e) => setNewBpm(e.target.value)}
                    className={cn(
                      'h-8 px-2 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#222220] border-[#363632] text-[#E6E5DF]'
                        : 'bg-white border-[#DFDDD5] text-[#1A1A18]'
                    )}
                  />
                  <select
                aria-label="Măsură"
                    value={newMeter}
                    onChange={(e) => setNewMeter(e.target.value)}
                    className={cn(
                      'h-8 px-1.5 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#222220] border-[#363632] text-white'
                        : 'bg-white border-[#DFDDD5] text-[#1A1A18]'
                    )}
                  >
                    {['4/4', '3/4', '6/8', '2/4', '5/4', '7/8'].map((m) => (
                      <option key={m} value={m} className="text-[#1A1A18]">
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-2.5 py-1 rounded-lg text-[12px] font-bold opacity-70 hover:opacity-100"
                  >
                    Anulează
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManual}
                    disabled={!newTitle.trim()}
                    className="px-3 py-1 rounded-lg bg-[#1F1F1D] hover:bg-[#32322F] disabled:opacity-40 text-[#FAF9F6] text-[12px] font-bold transition-colors"
                  >
                    Adaugă
                  </button>
                </div>
              </div>
            )}

            {/* Primary Opt-in CTA: Așază piesele pe tablă */}
            {widget.items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const mapped = widget.items.map((item) => {
                    const libMatch = resolveLibraryMatch(item)
                    return {
                      id: item.id,
                      title: item.title,
                      songKey: item.songKey || libMatch?.original_key,
                      bpm: item.bpm ?? libMatch?.tempo ?? null,
                      meter: item.meter || libMatch?.time_signature || '4/4',
                      lyrics: item.lyrics || libMatch?.lyrics || undefined,
                      chordChart: item.chordChart || undefined,
                      structure: item.structure ?? libMatch?.structure ?? null,
                      note: item.note,
                      pcoSongId: item.pcoSongId,
                      librarySongId: libMatch?.id || item.librarySongId,
                      boardId,
                      itemId: item.id,
                    }
                  })
                  setPlacingSetlist({
                    setlistName: widget.sourceLabel || 'Programul activ',
                    songs: mapped,
                    direction: 'horizontal',
                    includeFrames: true,
                    includeConnectors: true,
                  })
                  setCurrentTool('pointer')
                }}
                className={cn(
                  'w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-[12px] font-extrabold transition-all active:scale-[0.98] shadow-sm',
                  isDarkSurface
                    ? 'bg-[#D9CCA8] hover:bg-[#FAF9F6] text-[#141413]'
                    : 'bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6]'
                )}
                title="Alege direcția (stânga→dreapta sau una sub alta) și poziția pe tablă pentru toate piesele din program"
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>Așază piesele pe tablă</span>
              </button>
            )}

            {/* Predefined Library Setlists Picker */}
            {showLibrarySetlists && (
              <div
                className={cn(
                  'p-2.5 rounded-xl border space-y-2',
                  isDarkSurface
                    ? 'bg-[#181816] border-[#2E2E2B]'
                    : 'bg-[#F4F2EC] border-[#E2E0D8]'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5A54]">
                    Alege un program salvat
                  </span>
                  <button
                aria-label="Închide lista de programe salvate"
                    type="button"
                    onClick={() => setShowLibrarySetlists(false)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {(() => {
                  const allLibrarySetlists = folders.flatMap((f) =>
                    (f.setlists || []).map((sl) => ({ folderName: f.name, setlist: sl }))
                  )
                  if (allLibrarySetlists.length === 0) {
                    return (
                      <p className="text-[11px] opacity-70 py-2 text-center">
                        Nu există programe salvate încă.
                      </p>
                    )
                  }
                  return (
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {allLibrarySetlists.map(({ folderName, setlist }) => {
                        const resolved = (setlist.songIds || [])
                          .map((id) => songs.find((s) => s.id === id))
                          .filter((s): s is NonNullable<typeof s> => Boolean(s))
                        return (
                          <button
                            key={setlist.id}
                            type="button"
                            disabled={resolved.length === 0}
                            onClick={() => {
                              setBoardItems(
                                boardId,
                                resolved.map((s) => ({
                                  title: s.title,
                                  songKey: s.original_key || 'G',
                                  bpm: s.tempo || null,
                                  meter: s.time_signature || '4/4',
                                  librarySongId: s.id,
                                  lyrics: s.lyrics || undefined,
                                  structure: s.structure || null,
                                })),
                                setlist.name
                              )
                              const first = resolved[0]
                              setCurrentSongId(first.id)
                              if (first?.original_key) {
                                setBoardMusicSettings({ boardKey: first.original_key })
                              }
                              if (first?.tempo) updateConfig({ bpm: first.tempo })
                              setShowLibrarySetlists(false)
                            }}
                            className={cn(
                              'w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors flex items-center justify-between gap-2 disabled:opacity-45',
                              isDarkSurface
                                ? 'hover:bg-white/10 text-[#E6E5DF]'
                                : 'hover:bg-white text-[#1A1A18]'
                            )}
                          >
                            <span className="truncate">
                              {setlist.name}{' '}
                              <span className="opacity-80 font-normal">({folderName})</span>
                            </span>
                            <span className="text-[11px] font-mono opacity-80 shrink-0">
                              {resolved.length} piese
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })()}
              </div>
            )}

            {/* Footer Action Buttons */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowPcoPicker(false)
                  setShowLibrarySetlists(false)
                  setShowAddForm(!showAddForm)
                }}
                className={cn(
                  'flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition-all active:scale-95',
                  isDarkSurface
                    ? 'bg-[#242421] hover:bg-[#2E2E2A] border-[#363632] text-[#F2F1EC]'
                    : 'bg-[#F4F2EC] hover:bg-[#EAE7DF] border-[#DDDAD0] text-[#1A1A18]'
                )}
              >
                <Plus className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span className="truncate">Manual</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  setShowPcoPicker(false)
                  setShowLibrarySetlists(!showLibrarySetlists)
                }}
                className={cn(
                  'flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition-all active:scale-95',
                  isDarkSurface
                    ? 'bg-[#22272D] hover:bg-[#2B3138] border-[#323A44] text-[#C6D5E3]'
                    : 'bg-[#EFF1F4] hover:bg-[#E4E8EE] border-[#DCE1E8] text-[#354659]'
                )}
              >
                <FolderKanban className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Programe</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  setShowLibrarySetlists(false)
                  handleOpenPcoPicker()
                }}
                className={cn(
                  'flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition-all active:scale-95',
                  isDarkSurface
                    ? 'bg-[#1D1F1D] hover:bg-[#272A27] border-[#343934] text-[#D8DDD7]'
                    : 'bg-white hover:bg-[#F5F4F0] border-[#D8D6CD] text-[#2F352E]'
                )}
              >
                <CalendarCheck2 className={cn('w-3.5 h-3.5 shrink-0', isDarkSurface ? 'text-[#9BB099]' : 'text-[#556654]')} />
                <span className="truncate">Din PCO</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
