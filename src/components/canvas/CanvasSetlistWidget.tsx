'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { fetchMissingChart } from '@/data/fetchMissingChart'
import { newSongRow, rowInChosenKey } from '@/data/songRows'
import { newId, useProgramStore } from '@/data/useProgramStore'
import { KEY_CHOICES } from '@/domain/key'
import type { SongItem } from '@/domain/model'
import { normalizeTitle, songsForProgram, type ProgramSong } from '@/domain/program'
import { DEFAULT_BOARD_SETLIST, useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useBoardProgram } from '@/hooks/use-board-program'
import { useClickStore } from '@/store/useClickStore'
import { useCanvasStore, DraggingSongPreview } from '@/store/useCanvasStore'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { getBoardSongs, pairWithRows, toLayoutItem } from '@/lib/boardSongs'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { buildBoardSongDropLayers } from '@/lib/smartChords'
import { transposeKeyName } from '@/lib/chordEngine'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { applySongClick } from '@/lib/click/songClick'
import { cn } from '@/lib/utils'
import { askToRebuild } from './rebuildSong'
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
  RefreshCw,
  Timer,
  Trash2,
  Unlock,
  Volume2,
  X,
} from 'lucide-react'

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
    setActiveItem,
    setPosition,
    setVisible,
    toggleCollapsed,
    toggleLocked,
  } = useBoardSetlistStore()

  const { program, rows, keyRows, layoutItems, currentRow } = useBoardProgram()
  const { programs, addItems, removeItem, moveItem } = useProgramStore()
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
  const { songs, addSong } = useLibraryStore()
  const { setCurrentSongId, setSongPreviewOpen } = useWorkspaceStore()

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
  const [newKey, setNewKey] = useState('')
  const [newBpm, setNewBpm] = useState('')
  const [newMeter, setNewMeter] = useState('4/4')
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(null)

  // Copying the songs of another program
  const [showPrograms, setShowPrograms] = useState(false)

  const [isPcoOpen, setIsPcoOpen] = useState(false)
  const [auditioningItemId, setAuditioningItemId] = useState<string | null>(null)

  // The rows that have a drawing on the board, which can be drawn again
  const drawnRows = useMemo(
    () => pairWithRows(getBoardSongs(layers.filter((l) => l.song_id === boardId), songs), keyRows).byItem,
    [layers, boardId, songs, keyRows]
  )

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

  const chooseRow = (row: ProgramSong) => {
    setActiveItem(boardId, row.item.id)
    setCurrentSongId(row.song.id)
    if (row.key) setBoardMusicSettings({ boardKey: row.key })
    applySongClick(row)
  }

  /** Moves a row next to another one; moments between them keep their place in the program */
  const moveRow = (from: number, to: number) => {
    if (!program) return
    const indexOf = (row: ProgramSong) => program.items.findIndex((i) => i.id === row.item.id)
    moveItem(program.id, indexOf(rows[from]), indexOf(rows[to]))
  }

  /** The first song of an empty list becomes the chosen row */
  const addRows = (added: SongItem[]) => {
    if (!program || added.length === 0) return
    addItems(program.id, added)
    if (rows.length > 0) return
    const now = useProgramStore.getState().programs.find((p) => p.id === program.id)
    const first = now && songsForProgram(now, useLibraryStore.getState().songs)[0]
    if (first) chooseRow(first)
  }

  const handleAuditionKey = async (e: React.MouseEvent, row: ProgramSong) => {
    e.stopPropagation()
    chooseRow(row)
    setAuditioningItemId(row.item.id)
    await auditionChordText(row.key, 4)
    setTimeout(() => setAuditioningItemId(null), 700)
  }

  const handleClickBpm = (e: React.MouseEvent, row: ProgramSong) => {
    e.stopPropagation()
    chooseRow(row)
    // If metronome isn't playing yet, start it right at this song's BPM!
    if (!clickLiveScheduler.getStatus().isPlaying) {
      const latest = useClickStore.getState().config
      clickLiveScheduler.start({ ...latest, lengthMode: 'infinite', countInBars: 0 })
    }
  }

  const openSheet = (songId: string) => {
    setCurrentSongId(songId)
    setSongPreviewOpen(true)
  }

  const handleRowDragStart = (e: React.DragEvent, row: ProgramSong, idx: number) => {
    setDragRowIdx(idx)
    const { title, songKey, bpm, meter, chordChart, pcoSongId } = toLayoutItem(row)
    const payload: DraggingSongPreview = {
      source: 'setlist',
      title,
      songKey,
      bpm,
      meter,
      chordChart,
      pcoSongId,
      librarySongId: row.song.id,
      boardId,
      itemId: row.item.id,
    }
    setDraggingSong(payload)

    e.dataTransfer.effectAllowed = 'copyMove'
    e.dataTransfer.setData('application/vnd.setlistmaster.board-song', JSON.stringify(payload))
    e.dataTransfer.setData('text/plain', row.song.title)

    // Create a crisp, compact floating drag pill so dragging to canvas feels effortless
    if (typeof document !== 'undefined' && e.dataTransfer.setDragImage) {
      const ghost = document.createElement('div')
      ghost.style.cssText =
        'position:fixed;top:-9999px;left:-9999px;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:12px;background:#1F1F1D;color:#FAF9F6;font-family:inherit;font-size:12px;font-weight:700;box-shadow:0 12px 28px rgba(0,0,0,0.22);border:1px solid rgba(255,255,255,0.12);white-space:nowrap;'
      ghost.textContent = `♪ ${row.song.title}${row.key ? `  •  ${row.key}` : ''}`
      document.body.appendChild(ghost)
      e.dataTransfer.setDragImage(ghost, 20, 18)
      requestAnimationFrame(() => {
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost)
      })
    }
  }

  const handleQuickDropToBoard = async (e: React.MouseEvent, row: ProgramSong) => {
    e.stopPropagation()
    chooseRow(row)
    const layout = toLayoutItem(row)
    if (!row.song.chart.trim() && layout.pcoSongId) {
      setDroppingItemId(row.item.id)
      layout.chordChart = await fetchMissingChart(row.song.id, layout.pcoSongId)
      setDroppingItemId(null)
    }

    const containerW = containerRef?.current?.clientWidth || 960
    const containerH = containerRef?.current?.clientHeight || 640
    const dropX = Math.round((containerW * 0.42 - stagePosition.x) / stageScale)
    const dropY = Math.round((containerH * 0.2 - stagePosition.y) / stageScale)

    const created = buildBoardSongDropLayers(
      layout,
      boardId,
      Math.max(80, dropX),
      Math.max(90, dropY),
      layers.length + 1
    )
    addLayers(created)
    setCurrentTool('pointer')
  }

  const matchedSong = selectedLibraryId
    ? songs.find((s) => s.id === selectedLibraryId)
    : songs.find((s) => normalizeTitle(s.title) === normalizeTitle(newTitle))

  const handleAddManual = () => {
    if (!newTitle.trim()) return
    const parsedBpm = parseInt(newBpm, 10)
    const bpm = parsedBpm >= 20 && parsedBpm <= 300 ? parsedBpm : null

    if (matchedSong) {
      const row = rowInChosenKey(newSongRow(matchedSong), matchedSong, newKey)
      addRows([{ ...row, bpm: bpm === matchedSong.tempo ? null : bpm }])
    } else {
      const id = addSong(
        newSong({ title: newTitle.trim(), original_key: newKey, tempo: bpm, time_signature: newMeter })
      )
      addRows([newSongRow(useLibraryStore.getState().songs.find((s) => s.id === id)!)])
    }
    setNewTitle('')
    setNewKey('')
    setNewBpm('')
    setNewMeter('4/4')
    setSelectedLibraryId(null)
    setShowAddForm(false)
  }

  const matchingLibrarySuggestions =
    showAddForm && newTitle.trim().length >= 2
      ? songs
          .filter((s) => s.title.toLowerCase().includes(newTitle.trim().toLowerCase()))
          .slice(0, 4)
      : []

  const otherPrograms = programs.filter((p) => p.id !== program?.id)

  return (
    <div
      // Where the update notice would cover the list, the list makes room for it
      className="absolute z-30 pointer-events-auto select-none max-w-[calc(100%-24px)] max-lg:[.board-notice_+_&]:mt-14"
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
              {program && !widget.collapsed && (
                <div className="text-[11px] font-medium opacity-80 truncate">
                  {program.title}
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
              title="Ascunde lista (o poți redeschide din bara de jos)"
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
              {rows.length === 0 ? (
                <div
                  className={cn(
                    'py-5 px-3 rounded-xl border border-dashed text-center space-y-1.5',
                    isDarkSurface
                      ? 'border-white/15 text-[#A4A8A0]'
                      : 'border-[#C8CBC2] text-[#6C6961]'
                  )}
                >
                  <p className="text-xs font-bold">
                    {program ? 'Nicio piesă în ordine încă' : 'Aceasta este tabla unei singure piese'}
                  </p>
                  <p className="text-[11px] opacity-80">
                    {program
                      ? 'Importă programul din Planning Center sau adaugă manual piesele una sub alta.'
                      : 'Ordinea pieselor se face într-un program. Deschide unul din Acasă.'}
                  </p>
                </div>
              ) : (
                rows.map((row, idx) => {
                  const isActive = currentRow?.item.id === row.item.id
                  const isOver = overRowIdx === idx && dragRowIdx !== idx
                  const isDraggingThis = dragRowIdx === idx
                  const { item, song } = row
                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleRowDragStart(e, row, idx)}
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
                          moveRow(dragRowIdx, idx)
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
                      onClick={() => chooseRow(row)}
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
                              chooseRow(row)
                            }}
                            className="min-w-0 truncate text-left text-[13px] font-bold"
                          >
                            {song.title}
                          </button>
                        </div>

                        <div className="-my-1 flex shrink-0 items-center">
                          <button
                            type="button"
                            onClick={(e) => handleQuickDropToBoard(e, row)}
                            disabled={droppingItemId === item.id}
                            aria-label={`Plasează pe tablă ${song.title}`}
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
                                aria-label={`Opțiuni pentru ${song.title}`}
                                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-current/10"
                              >
                                <Ellipsis className="h-4 w-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
                                <DropdownMenuItem
                                  onClick={() => openSheet(song.id)}
                                  className={MENU_ITEM}
                                >
                                  <FileText /> Vezi foaia
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={idx === 0}
                                  onClick={() => moveRow(idx, idx - 1)}
                                  className={MENU_ITEM}
                                >
                                  <ArrowUp /> Mută mai sus
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={idx === rows.length - 1}
                                  onClick={() => moveRow(idx, idx + 1)}
                                  className={MENU_ITEM}
                                >
                                  <ArrowDown /> Mută mai jos
                                </DropdownMenuItem>
                                {program && drawnRows.has(item.id) && song.chart.trim() && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      askToRebuild({
                                        programId: program.id,
                                        boardId,
                                        itemIds: [item.id],
                                        title: song.title,
                                        confirmLabel: 'Reașază piesa',
                                      })
                                    }
                                    className={MENU_ITEM}
                                  >
                                    <RefreshCw /> Reașază piesa
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => program && removeItem(program.id, item.id)}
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
                        {row.key && (
                          <button
                            type="button"
                            onClick={(e) => handleAuditionKey(e, row)}
                            title={`Ascultă tonalitatea ${row.key} și setează pe bara de jos`}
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
                            {row.key}
                          </button>
                        )}

                        {row.bpm && (
                          <button
                            type="button"
                            onClick={(e) => handleClickBpm(e, row)}
                            title={`Pornește / actualizează metronomul la ${row.bpm} BPM (${row.meter})`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border transition-all active:scale-95',
                              isDarkSurface
                                ? 'bg-[#252420] border-[#383630] text-[#C8C3B4] hover:bg-[#2F2E29]'
                                : 'bg-[#F4F2EC] border-[#E3E0D6] text-[#57544C] hover:bg-[#EAE7DF]'
                            )}
                          >
                            <Timer className="w-2.5 h-2.5 opacity-70" />
                            {row.bpm} BPM
                            <span className="opacity-80">• {row.meter}</span>
                          </button>
                        )}

                      </div>
                    </div>
                  )
                })
              )}
            </div>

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
                          setNewKey(transposeKeyName(s.original_key, newSongRow(s).transpose))
                          setNewBpm(s.tempo ? String(s.tempo) : '')
                          setNewMeter(s.time_signature || '4/4')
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
                    <option value="" className="text-[#1A1A18]">
                      Tonalitate
                    </option>
                    {newKey && !KEY_CHOICES.includes(newKey) && (
                      <option value={newKey} className="text-[#1A1A18]">
                        {newKey}
                      </option>
                    )}
                    {KEY_CHOICES.map((k) => (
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
                    disabled={!!matchedSong}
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
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPlacingSetlist({
                    setlistName: program?.title || 'Programul activ',
                    songs: layoutItems,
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

            {/* The songs of another program */}
            {showPrograms && (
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
                    Copiază piesele din
                  </span>
                  <button
                aria-label="Închide lista de programe salvate"
                    type="button"
                    onClick={() => setShowPrograms(false)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {otherPrograms.length === 0 ? (
                  <p className="text-[11px] opacity-70 py-2 text-center">
                    Nu există alt program din care să copiezi.
                  </p>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {otherPrograms.map((other) => {
                      const items = songsForProgram(other, songs).map((r) => r.item)
                      return (
                        <button
                          key={other.id}
                          type="button"
                          disabled={items.length === 0}
                          onClick={() => {
                            addRows(items.map((item) => ({ ...item, id: newId(), pcoItemId: undefined })))
                            setShowPrograms(false)
                          }}
                          className={cn(
                            'w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors flex items-center justify-between gap-2 disabled:opacity-45',
                            isDarkSurface
                              ? 'hover:bg-white/10 text-[#E6E5DF]'
                              : 'hover:bg-white text-[#1A1A18]'
                          )}
                        >
                          <span className="truncate">{other.title}</span>
                          <span className="text-[11px] font-mono opacity-80 shrink-0">
                            {items.length === 1 ? 'o piesă' : `${items.length} piese`}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Footer Action Buttons */}
            {program && (
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowPrograms(false)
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
                  setShowPrograms(!showPrograms)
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
                  setShowPrograms(false)
                  setIsPcoOpen(true)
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
            )}
          </div>
        )}
      </div>
      <PlanningCenterDashboard open={isPcoOpen} onOpenChange={setIsPcoOpen} />
    </div>
  )
}
