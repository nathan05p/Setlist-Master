'use client'

import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useClickStore } from '@/store/useClickStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { usePcoStore } from '@/store/usePcoStore'
import { fetchPcoPlans, fetchPlanDetails } from '@/lib/pcoApi'
import { CalendarCheck2, LayoutGrid, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CreateBoardModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (boardId: string) => void
}

export function CreateBoardModal({
  open,
  onOpenChange,
  onCreated,
}: CreateBoardModalProps) {
  const { addBoard, updateBoardDetails } = useLibraryStore()
  const { setCurrentBoardId } = useWorkspaceStore()
  const { setBoardItems, setVisible } = useBoardSetlistStore()
  const { updateConfig, setNumerator } = useClickStore()
  const { setBoardMusicSettings } = useCanvasStore()
  const { plans, setPlansData } = usePcoStore()

  const [boardName, setBoardName] = useState('')
  const [mode, setMode] = useState<'blank' | 'pco'>('blank')
  const [selectedPlanId, setSelectedPlanId] = useState<string>('')
  const [isLoadingPlans, setIsLoadingPlans] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [pcoError, setPcoError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setPcoError(null)
    if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id)
    }
  }, [open, plans, selectedPlanId])

  useEffect(() => {
    if (!open || mode !== 'pco' || plans.length > 0) return
    let cancelled = false
    setIsLoadingPlans(true)
    setPcoError(null)
    fetchPcoPlans()
      .then((data) => {
        if (cancelled) return
        setPlansData(data.serviceTypes, data.plans)
        if (data.plans.length > 0) {
          setSelectedPlanId(data.plans[0].id)
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setPcoError(err?.message || 'Nu am putut încărca planurile Planning Center.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPlans(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, mode, plans.length, setPlansData])

  const selectedPlan = plans.find((p) => p.id === selectedPlanId)

  const handleCreate = async () => {
    const resolvedName =
      boardName.trim() ||
      (mode === 'pco' && selectedPlan
        ? `${selectedPlan.dates} • ${selectedPlan.serviceTypeName}`
        : 'Program nou')

    if (!resolvedName) return
    setIsCreating(true)
    setPcoError(null)

    try {
      const boardId = addBoard(resolvedName)

      if (mode === 'pco' && selectedPlan) {
        const details = await fetchPlanDetails(selectedPlan.serviceTypeId, selectedPlan.id)
        const songItems = details.items.filter((i) => i.itemType === 'song')
        updateBoardDetails(
          boardId,
          `Planning Center • ${selectedPlan.serviceTypeName} (${songItems.length} piese)`
        )
        setBoardItems(
          boardId,
          songItems.map((s) => ({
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
          `PCO • ${selectedPlan.dates}`
        )
        // Auto-sync Song #1 to DAW bar
        const first = songItems[0]
        if (first) {
          if (first.songKey) setBoardMusicSettings({ boardKey: first.songKey })
          if (first.bpm) updateConfig({ bpm: first.bpm })
          if (first.meter) {
            const m = first.meter.match(/^(\d+)\s*\/\s*(\d+)$/)
            if (m) {
              setNumerator(Math.max(1, Math.min(16, parseInt(m[1], 10))))
            }
          }
        }
      } else {
        // Show empty Smart Setlist Order widget ready for manual songs if user wants
        setVisible(boardId, false)
      }

      setCurrentBoardId(boardId)
      setBoardName('')
      setMode('blank')
      onOpenChange(false)
      onCreated?.(boardId)
    } catch (err: any) {
      setPcoError(err?.message || 'Programul nu a putut fi creat.')
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[#FDFCFA] border-[#DFDDD5] rounded-[28px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-[#1A1A18]">
            Program nou
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="program-name" className="text-xs font-bold text-[#5C5A54]">
              Numele programului
            </Label>
            <Input
              id="program-name"
              autoFocus
              placeholder={
                mode === 'pco' && selectedPlan
                  ? `${selectedPlan.dates} • ${selectedPlan.serviceTypeName}`
                  : 'ex: Duminică dimineața'
              }
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              className="h-11 rounded-xl bg-white border-[#DFDDD5] focus:border-[#1F1F1D]"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold text-[#5C5A54]">
              Piesele din program
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('blank')}
                className={cn(
                  'p-3.5 rounded-2xl border-2 text-left transition-all',
                  mode === 'blank'
                    ? 'bg-[#F3F1EB] border-[#1F1F1D] shadow-xs'
                    : 'bg-white border-[#E4E2DA] hover:border-[#C5C2B8]'
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <LayoutGrid className="w-4 h-4 text-[#1F1F1D]" />
                  <span className="text-xs font-extrabold text-[#1A1A18]">
                    Program gol
                  </span>
                </div>
                <p className="text-[12px] text-[#706E67] leading-snug">
                  Începi fără piese și le adaugi când vrei.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('pco')}
                className={cn(
                  'p-3.5 rounded-2xl border-2 text-left transition-all',
                  mode === 'pco'
                    ? 'bg-[#F3F1EB] border-[#1F1F1D] shadow-xs'
                    : 'bg-white border-[#E4E2DA] hover:border-[#C5C2B8]'
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <CalendarCheck2 className="w-4 h-4 text-[#4A5548]" />
                  <span className="text-xs font-extrabold text-[#1A1A18]">
                    Importă din Planning Center
                  </span>
                </div>
                <p className="text-[12px] text-[#706E67] leading-snug">
                  Aduce ordinea pieselor, tonalitățile și tempoul.
                </p>
              </button>
            </div>
          </div>

          {mode === 'pco' && (
            <div className="p-3.5 rounded-2xl bg-[#F4F2EC] border border-[#DDDAD0] space-y-2">
              <Label className="text-[12px] font-extrabold uppercase tracking-wider text-[#5C5A54]">
                Alege programul din Planning Center
              </Label>

              {isLoadingPlans ? (
                <div className="flex items-center gap-2 py-2 text-xs text-[#5C5A54]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Se încarcă planurile tale live...
                </div>
              ) : plans.length > 0 ? (
                <select
                aria-label="Program din Planning Center"
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFDDD5] text-xs font-bold text-[#1A1A18] focus:outline-none focus:border-[#1F1F1D]"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.isPast ? '[Trecut] ' : ''}
                      {p.dates} — {p.serviceTypeName}
                      {p.title && p.title !== p.serviceTypeName ? ` (${p.title})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-[#706E67]">
                  Nu am găsit planuri în Planning Center.
                </p>
              )}

              {pcoError && (
                <p className="text-xs text-[#9E473E] font-semibold">{pcoError}</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="rounded-b-[28px] bg-[#F2F0EA] gap-2">
          <Button
            variant="outline"
            className="rounded-xl border-[#DFDDD5]"
            onClick={() => onOpenChange(false)}
            disabled={isCreating}
          >
            Anulează
          </Button>
          <Button
            className="rounded-xl bg-[#1F1F1D] hover:bg-[#32322F] text-[#FAF9F6] font-bold px-5"
            onClick={handleCreate}
            disabled={
              isCreating ||
              (mode === 'blank' && !boardName.trim()) ||
              (mode === 'pco' && !selectedPlan)
            }
          >
            {isCreating ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Se creează...
              </span>
            ) : mode === 'pco' ? (
              'Creează din Planning Center'
            ) : (
              'Creează programul'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
