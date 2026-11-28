'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  BoardSetlistItem,
  DEFAULT_BOARD_SETLIST,
  useBoardSetlistStore,
} from '@/store/useBoardSetlistStore'
import { useClickStore } from '@/store/useClickStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { usePcoStore } from '@/store/usePcoStore'
import { fetchPcoPlans, fetchPlanDetails } from '@/lib/pcoApi'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { cn } from '@/lib/utils'
import {
  ArrowDown,
  ArrowUp,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  GripVertical,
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

  const { updateConfig, setNumerator } = useClickStore()
  const { setBoardMusicSettings } = useCanvasStore()
  const { plans, setPlansData } = usePcoStore()

  // Dragging widget position
  const [isDraggingCard, setIsDraggingCard] = useState(false)
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)

  // Drag-and-drop song reordering inside list
  const [dragRowIdx, setDragRowIdx] = useState<number | null>(null)
  const [overRowIdx, setOverRowIdx] = useState<number | null>(null)

  // Manual quick-add form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newKey, setNewKey] = useState('G')
  const [newBpm, setNewBpm] = useState('72')
  const [newMeter, setNewMeter] = useState('4/4')

  // PCO inline sync picker
  const [showPcoPicker, setShowPcoPicker] = useState(false)
  const [isLoadingPco, setIsLoadingPco] = useState(false)
  const [pcoErr, setPcoErr] = useState<string | null>(null)
  const [auditioningItemId, setAuditioningItemId] = useState<string | null>(null)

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
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [isDraggingCard, boardId, containerRef, setPosition])

  if (!widget.visible) return null

  const syncItemToDaw = (item: BoardSetlistItem) => {
    setActiveItem(boardId, item.id)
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

  const handleAddManual = () => {
    if (!newTitle.trim()) return
    const parsedBpm = parseInt(newBpm, 10)
    addItem(boardId, {
      title: newTitle.trim(),
      songKey: newKey.trim() || 'G',
      bpm: !isNaN(parsedBpm) && parsedBpm >= 20 && parsedBpm <= 300 ? parsedBpm : null,
      meter: newMeter || '4/4',
    })
    setNewTitle('')
    setShowAddForm(false)
  }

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
        })),
        `PCO • ${label}`
      )
      // Sync first song immediately to DAW bar
      const first = songsOnly[0]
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
      className="absolute z-30 pointer-events-auto select-none"
      style={{
        left: `${widget.position.x}px`,
        top: `${widget.position.y}px`,
        width: widget.collapsed ? '240px' : '316px',
      }}
    >
      <div
        className={cn(
          'rounded-2xl border backdrop-blur-2xl shadow-xl overflow-hidden transition-shadow',
          isDraggingCard && 'shadow-2xl ring-2 ring-[#566246]/50',
          isDarkSurface
            ? 'bg-[#252722]/94 border-[#3D4037] text-[#F1F2EB]'
            : 'bg-[#FAF9F6]/95 border-[#D8DAD3] text-[#2F312E]'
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
            !widget.locked && 'cursor-grab active:cursor-grabbing',
            isDarkSurface
              ? 'bg-[#2E312B]/90 border-[#3D4037]'
              : 'bg-[#ECECE4]/90 border-[#D8DAD3]'
          )}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <GripVertical
              className={cn('w-3.5 h-3.5 shrink-0', widget.locked ? 'opacity-25' : 'opacity-60')}
            />
            <ListMusic className="w-3.5 h-3.5 text-[#566246] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold leading-tight truncate">
                Smart Setlist Order
              </div>
              {widget.sourceLabel && !widget.collapsed && (
                <div className="text-[9.5px] font-semibold opacity-65 truncate">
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
                  ? 'text-[#E85A3C] bg-[#E85A3C]/12'
                  : 'opacity-55 hover:opacity-100 hover:bg-current/10'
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
                      : 'border-[#C8CBC2] text-[#747A74]'
                  )}
                >
                  <p className="text-xs font-bold">Nicio piesă în ordine încă</p>
                  <p className="text-[10.5px] opacity-80">
                    Importă programul din Planning Center sau adaugă manual piesele una sub alta.
                  </p>
                </div>
              ) : (
                widget.items.map((item, idx) => {
                  const isActive = widget.activeItemId === item.id
                  const isOver = overRowIdx === idx && dragRowIdx !== idx
                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDragRowIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault()
                        setOverRowIdx(idx)
                      }}
                      onDragLeave={() => setOverRowIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragRowIdx !== null && dragRowIdx !== idx) {
                          reorderItems(boardId, dragRowIdx, idx)
                        }
                        setDragRowIdx(null)
                        setOverRowIdx(null)
                      }}
                      onDragEnd={() => {
                        setDragRowIdx(null)
                        setOverRowIdx(null)
                      }}
                      onClick={() => syncItemToDaw(item)}
                      className={cn(
                        'group rounded-xl border px-2.5 py-2 transition-all cursor-pointer',
                        isOver && 'ring-2 ring-[#2E8FA8]',
                        isActive
                          ? isDarkSurface
                            ? 'bg-[#33382E] border-[#A4C2A5]/70 shadow-sm'
                            : 'bg-[#EEF4EE] border-[#566246]/55 shadow-xs'
                          : isDarkSurface
                          ? 'bg-[#1D1F1B] border-[#33362F] hover:border-[#4B4F45]'
                          : 'bg-white border-[#E2E4DC] hover:border-[#BFC3B8]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className={cn(
                              'w-5 h-5 rounded-md font-mono text-[10px] font-extrabold flex items-center justify-center shrink-0',
                              isActive
                                ? 'bg-[#566246] text-white'
                                : isDarkSurface
                                ? 'bg-white/10 text-[#C4C7BE]'
                                : 'bg-[#ECECE4] text-[#566246]'
                            )}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-bold truncate">{item.title}</span>
                        </div>

                        {/* Reorder + Delete hover controls */}
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                reorderItems(boardId, idx, idx - 1)
                              }}
                              className="p-0.5 rounded hover:bg-current/10"
                              title="Mută mai sus"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                          )}
                          {idx < widget.items.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                reorderItems(boardId, idx, idx + 1)
                              }}
                              className="p-0.5 rounded hover:bg-current/10"
                              title="Mută mai jos"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              removeItem(boardId, item.id)
                            }}
                            className="p-0.5 rounded text-[#E85A3C] hover:bg-[#E85A3C]/15"
                            title="Elimină piesa"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Clickable Key + BPM badges */}
                      <div className="mt-1.5 pl-7 flex items-center gap-1.5 flex-wrap">
                        {item.songKey && (
                          <button
                            type="button"
                            onClick={(e) => handleAuditionKey(e, item)}
                            title={`Ascultă tonalitatea ${item.songKey} și setează pe bara DAW`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10.5px] font-extrabold border transition-all active:scale-95',
                              auditioningItemId === item.id
                                ? 'bg-[#2E8FA8] border-[#76BED0] text-white'
                                : isDarkSurface
                                ? 'bg-[#1A2B31] border-[#2E4F5B] text-[#8FD4E6] hover:bg-[#233A42]'
                                : 'bg-[#E6F3F7] border-[#76BED0]/50 text-[#23748A] hover:bg-[#D4EBF2]'
                            )}
                          >
                            <Volume2 className="w-2.5 h-2.5" />
                            {item.songKey}
                          </button>
                        )}

                        {item.bpm && (
                          <button
                            type="button"
                            onClick={(e) => handleClickBpm(e, item)}
                            title={`Pornește / actualizează metronomul la ${item.bpm} BPM (${item.meter})`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10.5px] font-bold border transition-all active:scale-95',
                              isDarkSurface
                                ? 'bg-[#2C281B] border-[#594F30] text-[#F7CB15] hover:bg-[#3A3422]'
                                : 'bg-[#FEF7D6] border-[#F7CB15]/60 text-[#8F6E05] hover:bg-[#FCEFA8]'
                            )}
                          >
                            <Timer className="w-2.5 h-2.5" />
                            {item.bpm} BPM
                            {item.meter && <span className="opacity-70">• {item.meter}</span>}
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
                    ? 'bg-[#1C1E1A] border-[#3D4037]'
                    : 'bg-[#F4F3EE] border-[#D8DAD3]'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#566246]">
                    Alege program din Planning Center
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPcoPicker(false)}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {pcoErr && <p className="text-[10.5px] text-[#E85A3C] font-semibold">{pcoErr}</p>}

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
                          'w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-between gap-2',
                          isDarkSurface
                            ? 'hover:bg-white/10 text-[#E6E8E0]'
                            : 'hover:bg-white text-[#2F312E]'
                        )}
                      >
                        <span className="truncate">
                          {p.dates} — {p.serviceTypeName}
                        </span>
                        <span className="text-[9.5px] font-mono opacity-60 shrink-0">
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
                    ? 'bg-[#1C1E1A] border-[#3D4037]'
                    : 'bg-[#F4F3EE] border-[#D8DAD3]'
                )}
              >
                <input
                  autoFocus
                  type="text"
                  placeholder="Titlu piesă..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddManual()}
                  className={cn(
                    'w-full h-8 px-2.5 rounded-lg text-xs font-semibold border outline-none',
                    isDarkSurface
                      ? 'bg-[#262823] border-[#3E4138] text-white'
                      : 'bg-white border-[#D8DAD3] text-[#2F312E]'
                  )}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    className={cn(
                      'h-8 px-1.5 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#262823] border-[#3E4138] text-[#8FD4E6]'
                        : 'bg-white border-[#D8DAD3] text-[#23748A]'
                    )}
                  >
                    {QUICK_KEYS.map((k) => (
                      <option key={k} value={k} className="text-[#2F312E]">
                        {k}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={20}
                    max={300}
                    placeholder="BPM"
                    value={newBpm}
                    onChange={(e) => setNewBpm(e.target.value)}
                    className={cn(
                      'h-8 px-2 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#262823] border-[#3E4138] text-[#F7CB15]'
                        : 'bg-white border-[#D8DAD3] text-[#8F6E05]'
                    )}
                  />
                  <select
                    value={newMeter}
                    onChange={(e) => setNewMeter(e.target.value)}
                    className={cn(
                      'h-8 px-1.5 rounded-lg font-mono text-xs font-bold border outline-none',
                      isDarkSurface
                        ? 'bg-[#262823] border-[#3E4138] text-white'
                        : 'bg-white border-[#D8DAD3] text-[#2F312E]'
                    )}
                  >
                    {['4/4', '3/4', '6/8', '2/4', '5/4', '7/8'].map((m) => (
                      <option key={m} value={m} className="text-[#2F312E]">
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold opacity-70 hover:opacity-100"
                  >
                    Anulează
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManual}
                    disabled={!newTitle.trim()}
                    className="px-3 py-1 rounded-lg bg-[#E85A3C] hover:bg-[#D94D2F] disabled:opacity-40 text-white text-[11px] font-bold"
                  >
                    Adaugă
                  </button>
                </div>
              </div>
            )}

            {/* Footer Action Buttons */}
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowPcoPicker(false)
                  setShowAddForm(!showAddForm)
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all active:scale-95',
                  isDarkSurface
                    ? 'bg-[#2E312B] hover:bg-[#3A3E36] border-[#42463D] text-[#F1F2EB]'
                    : 'bg-[#ECECE4] hover:bg-[#E2E3DA] border-[#D8DAD3] text-[#2F312E]'
                )}
              >
                <Plus className="w-3.5 h-3.5 text-[#E85A3C]" />
                Adaugă manual
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  handleOpenPcoPicker()
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all active:scale-95',
                  isDarkSurface
                    ? 'bg-[#263223] hover:bg-[#30402C] border-[#465E40] text-[#B8D8B2]'
                    : 'bg-[#EEF4EE] hover:bg-[#E0ECE0] border-[#A4C2A5]/60 text-[#465138]'
                )}
              >
                <CalendarCheck2 className="w-3.5 h-3.5" />
                Din PCO
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
