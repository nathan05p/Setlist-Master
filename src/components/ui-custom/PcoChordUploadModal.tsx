'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AMAZING_GRACE } from '@/data/amazingGrace'
import { useCanvasStore } from '@/store/useCanvasStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { PcoItem, usePcoStore } from '@/store/usePcoStore'
import {
  fetchPcoPlans,
  fetchPlanDetails,
  updatePcoChordChart,
  uploadToPco,
} from '@/lib/pcoApi'
import {
  buildPcoChordProFromBoard,
  buildPcoChordProFromSong,
  parsePcoPreview,
} from '@/lib/pcoChordPro'
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface PcoChordUploadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPlanId?: string | null
  initialItem?: PcoItem | null
  /** The song to send, where there is no board; without it, the one chosen on the board */
  songId?: string
}

type SourceKind = 'board' | 'song' | 'pco'

export function PcoChordUploadModal({
  open,
  onOpenChange,
  initialPlanId,
  initialItem,
  songId,
}: PcoChordUploadModalProps) {
  const { layers, boardKey } = useCanvasStore()
  const { currentSongId } = useWorkspaceStore()
  const { songs } = useLibraryStore()
  const { plans, setPlansData, currentPlanId, currentPlanItems } = usePcoStore()

  const activeBoardId = useWorkspaceStore(selectActiveBoardId)
  const activeSong = songs.find((s) => s.id === (songId ?? currentSongId)) || null

  const [source, setSource] = useState<SourceKind>(songId ? 'song' : 'board')
  const [normalizeHeaders, setNormalizeHeaders] = useState(true)
  const [chordPro, setChordPro] = useState('')

  const [targetPlanId, setTargetPlanId] = useState<string>(initialPlanId || currentPlanId || '')
  const [planSongs, setPlanSongs] = useState<PcoItem[]>([])
  const [targetItemId, setTargetItemId] = useState<string>(initialItem?.id || '')

  const [metaKey, setMetaKey] = useState(activeSong ? activeSong.original_key : boardKey)
  const [metaBpm, setMetaBpm] = useState(activeSong?.tempo ? String(activeSong.tempo) : '')
  const [metaMeter, setMetaMeter] = useState(activeSong?.time_signature || '4/4')

  const [isLoadingPlans, setIsLoadingPlans] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isAttaching, setIsAttaching] = useState(false)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === targetPlanId) || null,
    [plans, targetPlanId]
  )
  const selectedPcoSong = useMemo(
    () => planSongs.find((s) => s.id === targetItemId) || initialItem || null,
    [planSongs, targetItemId, initialItem]
  )

  // Generate ChordPro whenever modal opens or source/normalize changes
  useEffect(() => {
    if (!open) return
    setFeedback(null)

    if (source === 'board') {
      const built = buildPcoChordProFromBoard(layers, activeBoardId, activeSong, {
        normalizeSectionHeaders: normalizeHeaders,
        includeStickyNotes: true,
      })
      setChordPro(built)
    } else if (source === 'song' && activeSong) {
      setChordPro(
        buildPcoChordProFromSong(activeSong, {
          normalizeSectionHeaders: normalizeHeaders,
        })
      )
    } else if (source === 'pco' && selectedPcoSong?.chordChart) {
      setChordPro(selectedPcoSong.chordChart)
    }
  }, [open, source, normalizeHeaders, activeBoardId, activeSong, layers, selectedPcoSong?.chordChart])

  // Load PCO plans when opened
  useEffect(() => {
    if (!open) return
    if (initialPlanId) setTargetPlanId(initialPlanId)
    if (initialItem) {
      setTargetItemId(initialItem.id)
      if (initialItem.songKey) setMetaKey(initialItem.songKey)
      if (initialItem.bpm) setMetaBpm(String(initialItem.bpm))
      if (initialItem.meter) setMetaMeter(initialItem.meter)
    }

    if (plans.length === 0) {
      setIsLoadingPlans(true)
      fetchPcoPlans()
        .then((data) => {
          setPlansData(data.serviceTypes, data.plans)
          if (!targetPlanId && data.plans.length > 0) {
            setTargetPlanId(data.plans[0].id)
          }
        })
        .catch((err) => setFeedback({ type: 'err', text: err?.message || 'Eroare la încărcarea planurilor.' }))
        .finally(() => setIsLoadingPlans(false))
    } else if (!targetPlanId) {
      setTargetPlanId(currentPlanId || plans[0].id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPlanId, initialItem?.id])

  // Load songs for selected target PCO plan
  useEffect(() => {
    if (!open || !selectedPlan) return
    if (selectedPlan.id === currentPlanId && currentPlanItems.length > 0) {
      const onlySongs = currentPlanItems.filter((i) => i.itemType === 'song')
      setPlanSongs(onlySongs)
      if (!targetItemId && onlySongs.length > 0) {
        setTargetItemId(onlySongs[0].id)
      }
      return
    }

    let cancelled = false
    fetchPlanDetails(selectedPlan.serviceTypeId, selectedPlan.id)
      .then((det) => {
        if (cancelled) return
        const onlySongs = det.items.filter((i) => i.itemType === 'song')
        setPlanSongs(onlySongs)
        if (onlySongs.length > 0 && !onlySongs.some((s) => s.id === targetItemId)) {
          setTargetItemId(onlySongs[0].id)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [open, selectedPlan, currentPlanId, currentPlanItems, targetItemId])

  const preview = useMemo(() => parsePcoPreview(chordPro), [chordPro])

  const handleCopy = () => {
    navigator.clipboard?.writeText(chordPro).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleDownloadCho = () => {
    const title = selectedPcoSong?.title || activeSong?.title || 'setlistmaster_song'
    const headerMeta = [
      `{title: ${title}}`,
      metaKey ? `{key: ${metaKey}}` : '',
      metaBpm ? `{tempo: ${metaBpm}}` : '',
      metaMeter ? `{time: ${metaMeter}}` : '',
      '',
    ]
      .filter((line, i, arr) => line !== '' || i === arr.length - 1)
      .join('\n')

    const blob = new Blob([`${headerMeta}${chordPro}\n`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.cho`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleUpdatePcoChordChart = async () => {
    if (!selectedPcoSong?.songId || !selectedPcoSong?.arrangementId) {
      setFeedback({
        type: 'err',
        text: 'Piesa selectată nu are un aranjament (songId/arrangementId) asociat în PCO. Poți atașa fișierul .cho direct la plan sau copia textul.',
      })
      return
    }
    if (!chordPro.trim()) {
      setFeedback({ type: 'err', text: 'Scrie sau generează versuri/acorduri înainte de trimitere.' })
      return
    }

    setIsSubmitting(true)
    setFeedback(null)
    try {
      const bpmNum = parseInt(metaBpm, 10)
      await updatePcoChordChart({
        songId: selectedPcoSong.songId,
        arrangementId: selectedPcoSong.arrangementId,
        chordChart: chordPro,
        chordChartKey: metaKey || undefined,
        bpm: !isNaN(bpmNum) && bpmNum >= 20 ? bpmNum : undefined,
        meter: metaMeter || undefined,
      })
      setFeedback({
        type: 'ok',
        text: `Chord Chart-ul pentru „${selectedPcoSong.title}” a fost actualizat în Planning Center! Echipa îl poate transpune acum automat în Music Stand.`,
      })
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Eroare la actualizarea Chord Chart-ului în PCO.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAttachChoToPlan = async () => {
    if (!selectedPlan || !chordPro.trim()) return
    setIsAttaching(true)
    setFeedback(null)
    try {
      const title = selectedPcoSong?.title || activeSong?.title || 'chord_chart'
      const filename = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.cho`
      const blob = new Blob([chordPro], { type: 'text/plain;charset=utf-8' })
      await uploadToPco(blob, filename, selectedPlan.id, {
        serviceTypeId: selectedPlan.serviceTypeId,
        songId: selectedPcoSong?.songId,
        arrangementId: selectedPcoSong?.arrangementId,
      })
      setFeedback({
        type: 'ok',
        text: `Fișierul „${filename}” a fost atașat direct în Planning Center (${selectedPlan.dates})!`,
      })
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Eroare la atașarea fișierului în PCO.',
      })
    } finally {
      setIsAttaching(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[1120px] w-[95vw] h-[90vh] p-0 bg-[#FAF9F6] text-[#1A1A18] border border-[#DFDDD5] rounded-[28px] overflow-hidden flex flex-col shadow-2xl"
      >
        <DialogTitle className="sr-only">Trimite ChordPro în Planning Center</DialogTitle>

        {/* Header */}
        <div className="h-14 px-5 bg-[#ECE9E2] border-b border-[#DFDDD5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#3E463D] text-[#D9CCA8] flex items-center justify-center shadow-xs shrink-0">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#1A1A18] truncate">
                Convertor &amp; Upload Planning Center (ChordPro)
              </h2>
              <p className="text-[12px] text-[#6C6961] truncate hidden sm:block">
                Transformă versurile și acordurile de pe tablă în formatul nativ PCO cu transpunere automată în Music Stand
              </p>
            </div>
          </div>

          <button
                aria-label="Închide"
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-8 h-8 rounded-xl bg-white/80 hover:bg-white border border-[#DFDDD5] flex items-center justify-center text-[#6C6961] hover:text-[#1A1A18]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-Column Split */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT: Controls + Editable ChordPro */}
          <div className="w-full lg:w-[52%] h-[55%] lg:h-full border-b lg:border-b-0 lg:border-r border-[#DFDDD5] flex flex-col overflow-hidden bg-[#F5F4F0]">
            {/* Source + Target Controls */}
            <div className="p-4 space-y-3 border-b border-[#DFDDD5] bg-[#FAF9F6] shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ECE9E2] border border-[#DFDDD5]">
                  {(
                    [
                      ['board', 'Din Tabla Curentă'],
                      ['song', 'Din Piesa Activă'],
                      ['pco', 'Din PCO'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSource(id)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[12px] font-bold transition-all',
                        source === id
                          ? 'bg-white text-[#1A1A18] shadow-xs'
                          : 'text-[#6C6961] hover:text-[#1A1A18]'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1.5 text-[12px] font-bold text-[#4A4944] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={normalizeHeaders}
                    onChange={(e) => setNormalizeHeaders(e.target.checked)}
                    className="rounded accent-[#3E463D]"
                  />
                  Secțiuni standard PCO (Verse/Chorus)
                </label>
              </div>

              {/* Target Plan & Song Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C6961]">
                    Program Planning Center
                  </label>
                  <select
                aria-label="Program Planning Center"
                    value={targetPlanId}
                    onChange={(e) => setTargetPlanId(e.target.value)}
                    disabled={isLoadingPlans}
                    className="mt-1 w-full h-9 px-2.5 rounded-xl bg-white border border-[#DFDDD5] text-xs font-bold text-[#1A1A18] focus:outline-none focus:border-[#3E463D]"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.dates} — {p.serviceTypeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C6961]">
                    Piesa țintă din Plan
                  </label>
                  <select
                aria-label="Piesa din program"
                    value={targetItemId}
                    onChange={(e) => {
                      setTargetItemId(e.target.value)
                      const found = planSongs.find((s) => s.id === e.target.value)
                      if (found?.songKey) setMetaKey(found.songKey)
                      if (found?.bpm) setMetaBpm(String(found.bpm))
                      if (found?.meter) setMetaMeter(found.meter)
                    }}
                    className="mt-1 w-full h-9 px-2.5 rounded-xl bg-white border border-[#DFDDD5] text-xs font-bold text-[#1A1A18] focus:outline-none focus:border-[#3E463D]"
                  >
                    {planSongs.length === 0 ? (
                      <option value="">(Nicio piesă în plan)</option>
                    ) : (
                      planSongs.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                          {s.songKey ? ` (${s.songKey})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Key, BPM, Meter */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-[#6C6961] uppercase">Tonalitate</label>
                  <Input
                    value={metaKey}
                    onChange={(e) => setMetaKey(e.target.value)}
                    placeholder="G"
                    className="mt-0.5 h-8 rounded-lg bg-white border-[#DFDDD5] font-mono text-xs font-bold text-[#354659]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#6C6961] uppercase">BPM</label>
                  <Input
                    type="number"
                    value={metaBpm}
                    onChange={(e) => setMetaBpm(e.target.value)}
                    placeholder="72"
                    className="mt-0.5 h-8 rounded-lg bg-white border-[#DFDDD5] font-mono text-xs font-bold text-[#6E5A28]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#6C6961] uppercase">Măsură</label>
                  <Input
                    value={metaMeter}
                    onChange={(e) => setMetaMeter(e.target.value)}
                    placeholder="4/4"
                    className="mt-0.5 h-8 rounded-lg bg-white border-[#DFDDD5] font-mono text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Raw Editable ChordPro Textarea */}
            <div className="flex-1 flex flex-col p-3 overflow-hidden">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#4A4944]">
                  Format PCO ChordPro (editabil live)
                </span>
                <span className="text-[11px] font-mono text-[#6C6961]">
                  Acorduri între [ ], ex: A[G]mazing [C]grace
                </span>
              </div>
              <textarea aria-label="Conținut ChordPro"
                value={chordPro}
                onChange={(e) => setChordPro(e.target.value)}
                spellCheck={false}
                placeholder={AMAZING_GRACE.chart}
                className="flex-1 w-full p-3.5 rounded-2xl bg-[#1D1F1B] text-[#F2F1EC] font-mono text-xs leading-relaxed border border-[#383B33] focus:outline-none focus:border-[#8BA5BE] resize-none"
              />
            </div>
          </div>

          {/* RIGHT: Live Planning Center Music Stand Visual Preview */}
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="px-4 py-2.5 border-b border-[#E5E2DA] bg-[#FAF9F6] flex items-center justify-between shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1A1A18]">
                <Sparkles className="w-3.5 h-3.5 text-[#354659]" />
                Previzualizare Planning Center Music Stand
              </span>
              <span className="text-[12px] font-mono font-bold text-[#4A4944]">
                {preview.sectionCount} secțiuni • {preview.chordCount} acorduri
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-lg mx-auto space-y-2">
                {/* Sheet Header */}
                <div className="pb-3 mb-4 border-b-2 border-[#1F1F1D]/15 flex items-baseline justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-[#1A1A18]">
                    {selectedPcoSong?.title || activeSong?.title || 'Piesă fără titlu'}
                  </h3>
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#4A4944] shrink-0">
                    {metaKey && <span className="px-2 py-0.5 rounded bg-[#EFF1F4] text-[#354659]">Key: {metaKey}</span>}
                    {metaBpm && <span>{metaBpm} BPM</span>}
                    {metaMeter && <span>{metaMeter}</span>}
                  </div>
                </div>

                {preview.lines.length === 0 ? (
                  <p className="text-xs text-[#6C6961] italic py-8 text-center">
                    Scrie versuri și acorduri în stânga pentru a vedea previzualizarea compatibilă PCO.
                  </p>
                ) : (
                  preview.lines.map((line, i) => {
                    if (line.type === 'blank') return <div key={i} className="h-3" />
                    if (line.type === 'section') {
                      return (
                        <div
                          key={i}
                          className="pt-2 text-xs font-black uppercase tracking-wider text-[#1A1A18] border-b border-[#E5E2DA] pb-0.5 inline-block"
                        >
                          {line.text}
                        </div>
                      )
                    }
                    if (line.type === 'comment') {
                      return (
                        <div
                          key={i}
                          className="text-xs italic text-[#6E5A28] bg-[#F4EFDE]/70 px-2.5 py-1 rounded-lg inline-block"
                        >
                          ({line.text})
                        </div>
                      )
                    }
                    return (
                      <div key={i} className="flex flex-wrap items-end leading-tight pt-1">
                        {(line.segments || []).map((seg, sIdx) => (
                          <span key={sIdx} className="inline-flex flex-col mr-0.5">
                            <span className="font-mono text-[12px] font-extrabold text-[#354659] min-h-[15px] pr-1">
                              {seg.chord || '\u00A0'}
                            </span>
                            <span className="text-[14px] text-[#1A1A18] whitespace-pre">
                              {seg.lyric || (seg.chord ? '   ' : '')}
                            </span>
                          </span>
                        ))}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Feedback Banner + Action Footer */}
        {feedback && (
          <div
            className={cn(
              'mx-5 mt-3 px-4 py-2.5 rounded-xl text-xs font-bold border',
              feedback.type === 'ok'
                ? 'bg-[#EDF0EC] border-[#9BB099] text-[#3E463D]'
                : 'bg-[#F7E9E5] border-[#A33E2F]/40 text-[#8A3226]'
            )}
          >
            {feedback.text}
          </div>
        )}

        <div className="px-5 py-3.5 bg-[#ECE9E2] border-t border-[#DFDDD5] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="h-9 rounded-xl bg-white border-[#DFDDD5] text-xs font-bold flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#4A4944]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiat!' : 'Copiază ChordPro'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadCho}
              className="h-9 rounded-xl bg-white border-[#DFDDD5] text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#354659]" />
              Descarcă .cho
            </Button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              onClick={handleAttachChoToPlan}
              disabled={isAttaching || !selectedPlan || !chordPro.trim()}
              className="h-9 rounded-xl bg-[#1F1F1D] hover:bg-[#444742] text-white text-xs font-bold flex items-center gap-1.5"
            >
              {isAttaching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Paperclip className="w-3.5 h-3.5 text-[#D9CCA8]" />
              )}
              Atașează .cho la Plan
            </Button>

            <Button
              type="button"
              onClick={handleUpdatePcoChordChart}
              disabled={
                isSubmitting ||
                !chordPro.trim() ||
                !selectedPcoSong?.songId ||
                !selectedPcoSong?.arrangementId
              }
              className="h-9 px-4 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#D9CCA8]" />
              )}
              Actualizează Chord Chart în PCO
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
