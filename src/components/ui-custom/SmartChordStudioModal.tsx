'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import {
  SmartLine,
  SmartSectionGroup,
  buildCanvasLayersFromSmartLines,
  distributeProgressionToSection,
  getKeyPalette,
  groupSmartSections,
  parseToSmartLines,
  serializeToChordPro,
  syncSectionChordsToMatching,
} from '@/lib/smartChords'
import { auditionChordProgression, auditionChordText } from '@/lib/audio/soundEngine'
import { PcoChordUploadModal } from '@/components/ui-custom/PcoChordUploadModal'
import {
  PcoCatalogSong,
  fetchPcoSongLyrics,
  searchPcoSongs,
} from '@/lib/pcoApi'
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FileText,
  Layers,
  Loader2,
  Plus,
  Repeat,
  Save,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const KEYS_LIST = [
  'C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B',
  'Am', 'Bm', 'Cm', 'C#m', 'Dm', 'Em', 'F#m', 'Gm',
]

const SECTION_TAGS = ['[Intro]', '[Verse 1]', '[Verse 2]', '[Pre-Chorus]', '[Chorus]', '[Bridge]', '[Instrumental]', '[Tag]', '[Outro]']

interface SmartChordStudioModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SmartChordStudioModal({
  open,
  onOpenChange,
}: SmartChordStudioModalProps) {
  const { currentSongId, currentBoardId, currentSetlistId } = useWorkspaceStore()
  const { songs, updateSong } = useLibraryStore()
  const { addLayers, stagePosition, stageScale, setCurrentTool, boardKey } = useCanvasStore()

  const activeSong = songs.find((s) => s.id === currentSongId) || null
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const [viewMode, setViewMode] = useState<'visual' | 'text' | 'chordpro'>('visual')
  const [songTitle, setSongTitle] = useState('')
  const [selectedKey, setSelectedKey] = useState('G')
  const [bpmStr, setBpmStr] = useState('')
  const [lines, setLines] = useState<SmartLine[]>([])
  const [rawTextDraft, setRawTextDraft] = useState('')

  // Active stamp tool (`null` = Eraser mode)
  const [activeStamp, setActiveStamp] = useState<string | null>('G')
  const [customChordInput, setCustomChordInput] = useState('')
  const [customPalette, setCustomPalette] = useState<string[]>([])

  // Per-section quick progression inputs
  const [sectionProgInputs, setSectionProgInputs] = useState<Record<number, string>>({})

  // AI Auto-Chord state
  const [aiHint, setAiHint] = useState('')
  const [isGeneratingAi, setIsGeneratingAi] = useState(false)

  // Dragging a chord pill between words
  const [draggedChord, setDraggedChord] = useState<{
    lineIdx: number
    tokIdx: number
    chord: string
  } | null>(null)

  const [normalizePco, setNormalizePco] = useState(true)
  const [toast, setToast] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)
  const [isPcoUploadOpen, setIsPcoUploadOpen] = useState(false)

  // Live Planning Center lyrics extractor drawer
  const [showPcoExtractor, setShowPcoExtractor] = useState(false)
  const [pcoQuery, setPcoQuery] = useState('')
  const [pcoResults, setPcoResults] = useState<PcoCatalogSong[]>([])
  const [pcoTotalCount, setPcoTotalCount] = useState<number>(0)
  const [isSearchingPco, setIsSearchingPco] = useState(false)
  const [extractingSongId, setExtractingSongId] = useState<string | null>(null)
  const [lyricsOnlyMode, setLyricsOnlyMode] = useState(false)

  const palette = useMemo(() => getKeyPalette(selectedKey), [selectedKey])
  const sectionGroups = useMemo(() => groupSmartSections(lines), [lines])
  const chordProOutput = useMemo(
    () => serializeToChordPro(lines, normalizePco),
    [lines, normalizePco]
  )

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600)
  }

  // Initialize from active song when opened
  useEffect(() => {
    if (!open) return
    const key = activeSong?.original_key || boardKey || 'G'
    setSongTitle(activeSong?.title || 'Piesă nouă')
    setSelectedKey(key)
    setBpmStr(activeSong?.tempo ? String(activeSong.tempo) : '')
    const initialRaw = activeSong?.lyrics || ''
    setRawTextDraft(initialRaw)
    const parsed = parseToSmartLines(initialRaw)
    setLines(parsed)
    setViewMode(parsed.length > 0 ? 'visual' : 'text')

    const pal = getKeyPalette(key)
    setActiveStamp(pal.diatonic[0]?.chord || key)
  }, [open, activeSong?.id])

  // Debounced live search across the church's Planning Center song catalog
  useEffect(() => {
    if (!open || !showPcoExtractor) return
    let cancelled = false
    const t = setTimeout(async () => {
      setIsSearchingPco(true)
      try {
        const res = await searchPcoSongs(pcoQuery)
        if (!cancelled) {
          setPcoResults(res.songs)
          setPcoTotalCount(res.totalCount)
        }
      } catch (err: any) {
        if (!cancelled) showToast(err?.message || 'Nu am putut căuta în Planning Center.')
      } finally {
        if (!cancelled) setIsSearchingPco(false)
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [open, showPcoExtractor, pcoQuery])

  const handleExtractFromPco = async (song: PcoCatalogSong) => {
    setExtractingSongId(song.id)
    try {
      const data = await fetchPcoSongLyrics(song.id)
      const best = data.best
      const extractedText = lyricsOnlyMode
        ? best?.lyrics || (best?.chordChart || '').replace(/\[[A-G][#b]?[^\]]*\]/g, '')
        : best?.chordChart || best?.lyrics || ''

      if (!extractedText.trim()) {
        showToast(`Piesa „${song.title}” nu are versuri salvate în Planning Center.`)
        return
      }

      const parsed = parseToSmartLines(extractedText)
      setSongTitle(data.title || song.title)
      if (best?.chordChartKey) {
        setSelectedKey(best.chordChartKey)
        const pal = getKeyPalette(best.chordChartKey)
        setActiveStamp(pal.diatonic[0]?.chord || best.chordChartKey)
      }
      if (best?.bpm) setBpmStr(String(best.bpm))
      setLines(parsed)
      setRawTextDraft(extractedText)
      setViewMode('visual')
      setShowPcoExtractor(false)
      showToast(`Versurile pentru „${data.title || song.title}” au fost extrase din Planning Center!`)
    } catch (err: any) {
      showToast(err?.message || 'Eroare la extragerea versurilor din PCO.')
    } finally {
      setExtractingSongId(null)
    }
  }

  // Keyboard shortcuts 1–6 to pick diatonic chords, 0 for Eraser (when not typing in an input/textarea)
  useEffect(() => {
    if (!open || viewMode !== 'visual') return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key >= '1' && e.key <= '6') {
        const idx = parseInt(e.key, 10) - 1
        const pick = palette.diatonic[idx]?.chord
        if (pick) setActiveStamp(pick)
      } else if (e.key === '0') {
        setActiveStamp(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, viewMode, palette.diatonic])

  const handleSwitchMode = (nextMode: 'visual' | 'text' | 'chordpro') => {
    if (viewMode === 'text' && nextMode !== 'text') {
      setLines(parseToSmartLines(rawTextDraft))
    } else if (viewMode === 'visual' && nextMode === 'text') {
      setRawTextDraft(serializeToChordPro(lines, false))
    }
    setViewMode(nextMode)
  }

  const handleStampWord = (lineIdx: number, tokIdx: number) => {
    setLines((prev) => {
      const next = prev.map((l, li) =>
        li === lineIdx
          ? {
              ...l,
              tokens: l.tokens.map((t, ti) => {
                if (ti !== tokIdx) return t
                if (activeStamp === null) {
                  return { ...t, chord: undefined }
                }
                // Toggle off if clicking the exact same chord again, otherwise stamp
                const nextChord = t.chord === activeStamp ? undefined : activeStamp
                return { ...t, chord: nextChord }
              }),
            }
          : l
      )
      return next
    })
  }

  const handleAppendTrailingChord = (lineIdx: number) => {
    if (!activeStamp) return
    setLines((prev) =>
      prev.map((l, li) =>
        li === lineIdx
          ? {
              ...l,
              tokens: [
                ...l.tokens,
                {
                  id: Math.random().toString(36).substring(2, 10),
                  word: '—',
                  chord: activeStamp,
                },
              ],
            }
          : l
      )
    )
  }

  const handleRemoveChord = (lineIdx: number, tokIdx: number) => {
    setLines((prev) =>
      prev.map((l, li) => {
        if (li !== lineIdx) return l
        const tok = l.tokens[tokIdx]
        if (tok?.word === '—') {
          return { ...l, tokens: l.tokens.filter((_, ti) => ti !== tokIdx) }
        }
        return {
          ...l,
          tokens: l.tokens.map((t, ti) => (ti === tokIdx ? { ...t, chord: undefined } : t)),
        }
      })
    )
  }

  const handleNudgeChord = (lineIdx: number, tokIdx: number, dir: -1 | 1) => {
    setLines((prev) =>
      prev.map((l, li) => {
        if (li !== lineIdx) return l
        const targetIdx = tokIdx + dir
        if (targetIdx < 0 || targetIdx >= l.tokens.length) return l
        const movingChord = l.tokens[tokIdx].chord
        if (!movingChord) return l
        const copy = l.tokens.map((t) => ({ ...t }))
        copy[tokIdx].chord = undefined
        copy[targetIdx].chord = movingChord
        return { ...l, tokens: copy }
      })
    )
  }

  const handleDropChordOnWord = (targetLineIdx: number, targetTokIdx: number) => {
    if (!draggedChord) return
    const { lineIdx: srcL, tokIdx: srcT, chord } = draggedChord
    if (srcL === targetLineIdx && srcT === targetTokIdx) {
      setDraggedChord(null)
      return
    }
    setLines((prev) =>
      prev.map((l, li) => {
        let tokens = l.tokens.map((t) => ({ ...t }))
        if (li === srcL && tokens[srcT]) {
          if (tokens[srcT].word === '—') {
            tokens = tokens.filter((_, ti) => ti !== srcT)
          } else {
            tokens[srcT].chord = undefined
          }
        }
        if (li === targetLineIdx && tokens[targetTokIdx]) {
          tokens[targetTokIdx].chord = chord
        }
        return { ...l, tokens }
      })
    )
    setDraggedChord(null)
  }

  const handleApplySectionProgression = (group: SmartSectionGroup, rawChords?: string[]) => {
    const inputStr = sectionProgInputs[group.sectionLineIdx] || ''
    const chords =
      rawChords ||
      inputStr
        .trim()
        .split(/[\s,|–—-]+/)
        .map((c) => c.trim())
        .filter(Boolean)

    if (chords.length === 0) return
    setLines((prev) => distributeProgressionToSection(prev, group, chords))
    showToast(`Progresia [${chords.join(' • ')}] a fost distribuită pe ${group.header}!`)
  }

  const handleSyncRepeatedSections = (group: SmartSectionGroup) => {
    const { lines: updated, updatedCount } = syncSectionChordsToMatching(lines, group)
    if (updatedCount === 0) {
      showToast('Nu există alte secțiuni identice de sincronizat.')
      return
    }
    setLines(updated)
    showToast(`Acordurile din ${group.header} au fost copiate pe încă ${updatedCount} secțiuni!`)
  }

  const handleClearSectionChords = (group: SmartSectionGroup) => {
    const targetSet = new Set(group.lyricLineIndices)
    setLines((prev) =>
      prev.map((l, li) =>
        targetSet.has(li)
          ? {
              ...l,
              tokens: l.tokens
                .filter((t) => t.word !== '—')
                .map((t) => ({ ...t, chord: undefined })),
            }
          : l
      )
    )
  }

  const handleAuditionSection = async (group: SmartSectionGroup) => {
    const chords: string[] = []
    for (const lIdx of group.lyricLineIndices) {
      for (const t of lines[lIdx]?.tokens || []) {
        if (t.chord) chords.push(t.chord)
      }
    }
    if (chords.length === 0) {
      showToast('Această secțiune nu are acorduri încă.')
      return
    }
    const bpmNum = parseInt(bpmStr, 10)
    await auditionChordProgression(chords.slice(0, 12), !isNaN(bpmNum) ? bpmNum : 92)
  }

  const handleAddCustomChord = () => {
    const clean = customChordInput.trim()
    if (!clean) return
    if (!customPalette.includes(clean)) {
      setCustomPalette((prev) => [...prev, clean])
    }
    setActiveStamp(clean)
    setCustomChordInput('')
  }

  const handleAiAutoChord = async () => {
    const sourceText =
      viewMode === 'text' ? rawTextDraft.trim() : serializeToChordPro(lines, false).trim()
    if (!sourceText) {
      showToast('Lipește mai întâi versurile piesei.')
      return
    }

    setIsGeneratingAi(true)
    try {
      // Strip existing inline chords so AI gives a clean fresh placement
      const stripped = sourceText.replace(/\[[A-G][#b]?[^\]]*\]/g, '')
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'creative',
          modelKey: 'fast',
          context: {
            songTitle,
            songKey: selectedKey,
            bpm: bpmStr || undefined,
          },
          messages: [
            {
              role: 'user',
              content: `Pune acorduri simple și curate în gama ${selectedKey} (folosește triade standard gen [G], [D], [Em], [C], [Bm], [A] și eventual slash chords gen [D/F#] — NU adăuga 7/maj7/m7 decât dacă cere indicația utilizatorului) direct inline în format ChordPro exact înaintea cuvintelor unde se schimbă acordul, pentru toate versurile de mai jos.${
                aiHint.trim() ? `\nIndicație utilizator: ${aiHint.trim()}` : ''
              }\nFolosește DOAR denumiri de secțiuni în engleză standard Planning Center (Intro, Verse 1, Verse 2, Pre-Chorus, Chorus, Bridge, Outro — fără Strofa/Refren). Păstrează exact versurile originale. Returnează DOAR foaia ChordPro completă, fără introducere și fără explicații la final.\n\n${stripped}`,
            },
          ],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Eroare AI')
      const cleanedReply = String(data.reply || '')
        .replace(/^```[a-z]*\n?/i, '')
        .replace(/\n?```$/i, '')
        .replace(/\[CHORDS:[^\]]*\]/gi, '')
        .trim()

      const parsed = parseToSmartLines(cleanedReply)
      if (parsed.length > 0) {
        setLines(parsed)
        setRawTextDraft(cleanedReply)
        setViewMode('visual')
        showToast('Acordurile AI au fost plasate pe toată piesa! Poți ajusta orice acord cu click.')
      }
    } catch (err: any) {
      showToast(err?.message || 'Nu am putut genera acordurile AI.')
    } finally {
      setIsGeneratingAi(false)
    }
  }

  const handleSaveToSong = () => {
    const finalText = viewMode === 'text' ? rawTextDraft : serializeToChordPro(lines, normalizePco)
    if (activeSong) {
      const parsedBpm = parseInt(bpmStr, 10)
      updateSong(activeSong.id, {
        title: songTitle.trim() || activeSong.title,
        original_key: selectedKey,
        tempo: !isNaN(parsedBpm) && parsedBpm >= 20 ? parsedBpm : activeSong.tempo,
        lyrics: finalText,
        updated_at: new Date().toISOString(),
      })
      showToast(`Salvat în „${songTitle || activeSong.title}” (compatibil PCO ChordPro)!`)
    } else {
      navigator.clipboard?.writeText(finalText).catch(() => {})
      showToast('Formatul ChordPro a fost copiat în clipboard!')
    }
  }

  const handleDropToWhiteboard = () => {
    const effectiveLines = viewMode === 'text' ? parseToSmartLines(rawTextDraft) : lines
    if (effectiveLines.length === 0) {
      showToast('Adaugă versuri înainte de a pune pe tablă.')
      return
    }
    // Also save to song if active
    if (activeSong) {
      updateSong(activeSong.id, {
        original_key: selectedKey,
        lyrics: serializeToChordPro(effectiveLines, normalizePco),
      })
    }

    const existing = useCanvasStore
      .getState()
      .layers.filter((l) => l.song_id === activeBoardId)
    const startX = Math.round(-stagePosition.x / stageScale + 120)
    const startY = Math.round(-stagePosition.y / stageScale + 95)
    const parsedBpm = parseInt(bpmStr, 10)

    const created = buildCanvasLayersFromSmartLines(
      effectiveLines,
      activeBoardId,
      songTitle || activeSong?.title || 'Piesă',
      selectedKey,
      !isNaN(parsedBpm) ? parsedBpm : null,
      startX,
      startY,
      existing.length + 1
    )

    addLayers(created)
    setCurrentTool('pointer')
    onOpenChange(false)
  }

  const handleSendToPco = () => {
    handleSaveToSong()
    setIsPcoUploadOpen(true)
  }

  const totalStampedChords = useMemo(
    () => lines.reduce((sum, l) => sum + l.tokens.filter((t) => !!t.chord).length, 0),
    [lines]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[1180px] w-[96vw] h-[92vh] p-0 bg-[#FAF9F6] text-[#2F312E] border border-[#D8DAD3] rounded-[28px] overflow-hidden flex flex-col shadow-2xl"
      >
        <DialogTitle className="sr-only">Smart Chord Studio — Acorduri Rapide</DialogTitle>

        {/* ==================== TOP STUDIO HEADER ==================== */}
        <div className="px-5 py-3 bg-[#ECECE4] border-b border-[#D8DAD3] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2E8FA8] to-[#23748A] text-white flex items-center justify-center shadow-xs shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  className="bg-transparent font-extrabold text-sm sm:text-base text-[#2F312E] focus:outline-none border-b border-transparent focus:border-[#2E8FA8] max-w-[240px] truncate"
                  placeholder="Titlu piesă..."
                />
                <span className="px-2 py-0.5 rounded-full bg-[#E6F3F7] text-[#23748A] font-mono text-[10px] font-extrabold">
                  {totalStampedChords} acorduri
                </span>
              </div>
              <p className="text-[11px] text-[#747A74] hidden sm:block">
                Click pe orice cuvânt ca să pui acordul (taste 1–6) • Sincronizare secțiuni • Compatibil PCO &amp; Tablă Smart
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Pull Lyrics Directly from Planning Center */}
            <button
              type="button"
              onClick={() => setShowPcoExtractor((v) => !v)}
              className={cn(
                'flex items-center gap-1.5 h-8 px-3 rounded-xl border text-xs font-extrabold transition-all active:scale-95',
                showPcoExtractor
                  ? 'bg-[#566246] border-[#465138] text-white shadow-xs'
                  : 'bg-[#EEF4EE] hover:bg-[#E1ECE1] border-[#A4C2A5] text-[#465138]'
              )}
              title="Extrage versuri direct din catalogul Planning Center fără descărcare manuală"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Extrage din PCO</span>
            </button>

            {/* Key & BPM */}
            <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-[#D8DAD3]">
              <span className="text-[10px] font-bold uppercase text-[#747A74]">Gamă</span>
              <select
                value={selectedKey}
                onChange={(e) => {
                  const k = e.target.value
                  setSelectedKey(k)
                  const pal = getKeyPalette(k)
                  setActiveStamp(pal.diatonic[0]?.chord || k)
                }}
                className="font-mono text-xs font-extrabold text-[#23748A] bg-transparent focus:outline-none cursor-pointer"
              >
                {KEYS_LIST.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <div className="w-px h-4 bg-[#D8DAD3]" />
              <input
                type="number"
                value={bpmStr}
                onChange={(e) => setBpmStr(e.target.value)}
                placeholder="BPM"
                className="w-12 font-mono text-xs font-bold text-[#8F6E05] bg-transparent focus:outline-none text-center"
              />
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center gap-0.5 p-1 rounded-xl bg-white border border-[#D8DAD3]">
              {(
                [
                  ['visual', 'Tap Acorduri', Wand2],
                  ['text', 'Versuri', FileText],
                  ['chordpro', 'PCO Code', FileCode2],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSwitchMode(id)}
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all',
                    viewMode === id
                      ? 'bg-[#2F312E] text-white'
                      : 'text-[#747A74] hover:text-[#2F312E]'
                  )}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#F4F3EE] border border-[#D8DAD3] flex items-center justify-center text-[#747A74] hover:text-[#2F312E]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ==================== COLLAPSIBLE PCO LYRICS EXTRACTOR DRAWER ==================== */}
        {showPcoExtractor && (
          <div className="px-5 py-3 bg-[#EEF4EE]/85 border-b border-[#A4C2A5]/70 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#566246]" />
                  <input
                    autoFocus
                    value={pcoQuery}
                    onChange={(e) => setPcoQuery(e.target.value)}
                    placeholder={`Caută din cele ${pcoTotalCount || '300+'} piese din Planning Center...`}
                    className="w-full h-8 pl-8 pr-3 rounded-xl bg-white border border-[#A4C2A5] text-xs font-semibold text-[#2F312E] focus:outline-none focus:border-[#566246]"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#465138] cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={lyricsOnlyMode}
                    onChange={(e) => setLyricsOnlyMode(e.target.checked)}
                    className="rounded accent-[#566246]"
                  />
                  Doar versuri (fără acorduri vechi)
                </label>
              </div>
              <button
                type="button"
                onClick={() => setShowPcoExtractor(false)}
                className="text-xs font-bold text-[#566246] hover:text-[#2F312E]"
              >
                Închide
              </button>
            </div>

            {isSearchingPco ? (
              <div className="flex items-center gap-2 py-3 text-xs font-semibold text-[#566246]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Se caută în catalogul Planning Center...
              </div>
            ) : pcoResults.length === 0 ? (
              <p className="text-xs text-[#566246] py-2">
                Nicio piesă găsită pentru „{pcoQuery}”.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {pcoResults.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={extractingSongId === s.id}
                    onClick={() => handleExtractFromPco(s)}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#C6D6C7] hover:border-[#566246] text-left transition-all active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#2F312E] truncate">{s.title}</div>
                      {s.author && (
                        <div className="text-[10px] text-[#747A74] truncate">{s.author}</div>
                      )}
                    </div>
                    {extractingSongId === s.id ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#566246] animate-spin shrink-0" />
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-[#EEF4EE] text-[#465138] text-[10px] font-extrabold shrink-0">
                        Extrage
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== STICKY DIATONIC CHORD STAMP BAR + AI AUTO-CHORD ==================== */}
        {viewMode === 'visual' && (
          <div className="px-5 py-2.5 bg-[#FAF9F6] border-b border-[#D8DAD3] space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Primary Diatonic Chords (1-6) + Slash/Extras + Eraser */}
              <div className="flex flex-wrap items-center gap-1.5">
                {palette.diatonic.map((d, idx) => {
                  const active = activeStamp === d.chord
                  return (
                    <button
                      key={d.chord}
                      type="button"
                      onClick={() => {
                        setActiveStamp(d.chord)
                        auditionChordText(d.chord, 4)
                      }}
                      title={`Selectează ${d.chord} (Tasta ${idx + 1}) și ascultă`}
                      className={cn(
                        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-mono text-xs font-extrabold transition-all active:scale-95',
                        active
                          ? 'bg-[#2E8FA8] border-[#23748A] text-white shadow-sm scale-[1.03]'
                          : 'bg-white border-[#D8DAD3] text-[#2F312E] hover:border-[#76BED0]'
                      )}
                    >
                      <kbd
                        className={cn(
                          'text-[9px] px-1 rounded',
                          active ? 'bg-white/25 text-white' : 'bg-[#ECECE4] text-[#747A74]'
                        )}
                      >
                        {idx + 1}
                      </kbd>
                      <span>{d.chord}</span>
                      <span
                        className={cn(
                          'text-[9px] font-sans font-semibold',
                          active ? 'text-white/75' : 'text-[#878E88]'
                        )}
                      >
                        {d.degree}
                      </span>
                    </button>
                  )
                })}

                <div className="h-5 w-px bg-[#D8DAD3] mx-0.5 hidden sm:block" />

                {/* Slash & Worship Color Variants */}
                {palette.extras.slice(0, 5).map((ch) => {
                  const active = activeStamp === ch
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        setActiveStamp(ch)
                        auditionChordText(ch, 4)
                      }}
                      className={cn(
                        'px-2 py-1.5 rounded-xl border font-mono text-[11px] font-bold transition-all active:scale-95',
                        active
                          ? 'bg-[#E85A3C] border-[#D94D2F] text-white shadow-sm'
                          : 'bg-[#F4F3EE] border-[#D8DAD3] text-[#566246] hover:bg-white'
                      )}
                    >
                      {ch}
                    </button>
                  )
                })}

                {/* Custom user chords */}
                {customPalette.map((ch) => {
                  const active = activeStamp === ch
                  return (
                    <button
                      key={`custom-${ch}`}
                      type="button"
                      onClick={() => setActiveStamp(ch)}
                      className={cn(
                        'px-2 py-1.5 rounded-xl border font-mono text-[11px] font-bold transition-all',
                        active
                          ? 'bg-[#566246] border-[#465138] text-white'
                          : 'bg-[#EEF4EE] border-[#A4C2A5] text-[#465138]'
                      )}
                    >
                      {ch}
                    </button>
                  )
                })}

                {/* Quick Custom Chord Input */}
                <div className="flex items-center bg-white border border-[#D8DAD3] rounded-xl px-1.5 h-8">
                  <input
                    value={customChordInput}
                    onChange={(e) => setCustomChordInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCustomChord()}
                    placeholder="Alt acord..."
                    className="w-20 text-[11px] font-mono font-bold bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomChord}
                    className="p-1 text-[#2E8FA8] hover:text-[#23748A]"
                    title="Adaugă și selectează acord"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Eraser Toggle (Key 0) */}
                <button
                  type="button"
                  onClick={() => setActiveStamp(null)}
                  title="Mod Radieră (Tasta 0) — click pe cuvânt șterge acordul"
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all',
                    activeStamp === null
                      ? 'bg-[#E85A3C] border-[#D94D2F] text-white'
                      : 'bg-white border-[#D8DAD3] text-[#747A74] hover:text-[#E85A3C]'
                  )}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Radieră</span>
                </button>
              </div>

              {/* AI Auto-Chord Quick Trigger */}
              <div className="flex items-center gap-1.5">
                <Input
                  value={aiHint}
                  onChange={(e) => setAiHint(e.target.value)}
                  placeholder="Hint AI (opțional, ex: Chorus G D A Bm)"
                  className="h-8 w-52 rounded-xl bg-white border-[#D8DAD3] text-[11px]"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAiAutoChord}
                  disabled={isGeneratingAi}
                  className="h-8 px-3 rounded-xl bg-gradient-to-r from-[#F55D3E] to-[#E24B2C] hover:from-[#F76A4D] hover:to-[#E85A3C] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                >
                  {isGeneratingAi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isGeneratingAi ? 'Generez...' : 'Auto-Acorduri AI'}</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MAIN WORKSPACE AREA ==================== */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#F4F3EE]">
          {/* MODE 1: VISUAL TAP-TO-STAMP */}
          {viewMode === 'visual' && (
            <div className="max-w-4xl mx-auto space-y-4">
              {sectionGroups.length === 0 ? (
                <div className="p-10 rounded-3xl bg-white border border-[#D8DAD3] text-center space-y-3">
                  <FileText className="w-10 h-10 text-[#2E8FA8] mx-auto opacity-70" />
                  <h3 className="text-base font-extrabold text-[#2F312E]">
                    Începe prin a lipi versurile piesei
                  </h3>
                  <p className="text-xs text-[#747A74] max-w-md mx-auto">
                    Lipește versurile simple (fără acorduri), apoi revino aici ca să pui acordurile cu un singur click pe fiecare cuvânt sau automat pe toată secțiunea.
                  </p>
                  <Button
                    onClick={() => setViewMode('text')}
                    className="rounded-xl bg-[#2E8FA8] hover:bg-[#23748A] text-white font-bold text-xs"
                  >
                    Lipește Versuri Acum
                  </Button>
                </div>
              ) : (
                sectionGroups.map((group) => {
                  const sameFamilyCount = sectionGroups.filter(
                    (g) => g.family === group.family
                  ).length
                  return (
                    <div
                      key={`${group.sectionLineIdx}-${group.header}`}
                      className="rounded-2xl bg-white border border-[#D8DAD3] shadow-xs overflow-hidden"
                    >
                      {/* Section Smart Header Bar */}
                      <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E5E6DF] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#566246] text-[#FAF9F6] text-[11px] font-extrabold uppercase tracking-wider">
                            {group.header}
                          </span>
                          <span className="text-[11px] text-[#878E88] font-medium">
                            {group.lyricLineIndices.length} rânduri
                          </span>
                        </div>

                        {/* Section Automation Controls: Distribute Progression + Sync Repeated + Audition */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* Quick 1-click preset progressions */}
                          <div className="hidden xl:flex items-center gap-1">
                            {palette.popularProgressions.slice(0, 2).map((prog) => (
                              <button
                                key={prog.label}
                                type="button"
                                onClick={() => handleApplySectionProgression(group, prog.chords)}
                                title={`Distribuie ${prog.chords.join(' - ')} pe toată secțiunea`}
                                className="px-2 py-1 rounded-lg bg-[#F1F2EB] hover:bg-[#E6F3F7] border border-[#D8DAD3] text-[10px] font-mono font-bold text-[#566246] hover:text-[#23748A] transition-colors"
                              >
                                {prog.chords.join(' ')}
                              </button>
                            ))}
                          </div>

                          {/* Custom progression distributor */}
                          <div className="flex items-center bg-white border border-[#D8DAD3] rounded-xl overflow-hidden h-7">
                            <input
                              value={sectionProgInputs[group.sectionLineIdx] || ''}
                              onChange={(e) =>
                                setSectionProgInputs((prev) => ({
                                  ...prev,
                                  [group.sectionLineIdx]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) =>
                                e.key === 'Enter' && handleApplySectionProgression(group)
                              }
                              placeholder="Progresie ex: Bm E F#m D"
                              className="w-36 px-2 text-[11px] font-mono bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleApplySectionProgression(group)}
                              className="h-full px-2 bg-[#E6F3F7] hover:bg-[#2E8FA8] text-[#23748A] hover:text-white text-[10px] font-extrabold transition-colors"
                              title="Distribuie progresia automat pe rândurile secțiunii"
                            >
                              Distribuie
                            </button>
                          </div>

                          {/* Sync to Repeated Sections */}
                          {sameFamilyCount > 1 && (
                            <button
                              type="button"
                              onClick={() => handleSyncRepeatedSections(group)}
                              title="Copiază schema de acorduri din această secțiune pe toate celelalte secțiuni identice"
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-xl bg-[#EEF4EE] hover:bg-[#566246] border border-[#A4C2A5] text-[#465138] hover:text-white text-[10.5px] font-bold transition-all active:scale-95"
                            >
                              <Repeat className="w-3 h-3" />
                              <span>Sincronizează ({sameFamilyCount})</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleAuditionSection(group)}
                            title="Ascultă progresia de acorduri a secțiunii"
                            className="p-1.5 rounded-lg bg-[#E6F3F7] hover:bg-[#2E8FA8] text-[#23748A] hover:text-white transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleClearSectionChords(group)}
                            title="Curăță toate acordurile din această secțiune"
                            className="p-1.5 rounded-lg hover:bg-[#FDECE8] text-[#878E88] hover:text-[#E85A3C] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Interactive Tap-to-Stamp Lyric Rows */}
                      <div className="p-4 space-y-3">
                        {group.lyricLineIndices.map((lineIdx) => {
                          const line = lines[lineIdx]
                          if (!line) return null
                          return (
                            <div
                              key={line.id}
                              className="flex flex-wrap items-end gap-x-1 gap-y-2 pb-1 border-b border-dashed border-[#ECECE4] last:border-b-0"
                            >
                              {line.tokens.map((tok, tokIdx) => (
                                <div
                                  key={tok.id}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={(e) => {
                                    e.preventDefault()
                                    handleDropChordOnWord(lineIdx, tokIdx)
                                  }}
                                  className="inline-flex flex-col items-start group/word"
                                >
                                  {/* Chord Slot above Word */}
                                  <div className="min-h-[26px] flex items-center">
                                    {tok.chord ? (
                                      <div
                                        draggable
                                        onDragStart={() =>
                                          setDraggedChord({
                                            lineIdx,
                                            tokIdx,
                                            chord: tok.chord!,
                                          })
                                        }
                                        className="group/pill inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#E6F3F7] border border-[#76BED0] text-[#1D6A80] font-mono text-xs font-extrabold cursor-grab active:cursor-grabbing shadow-2xs hover:bg-[#2E8FA8] hover:text-white transition-colors"
                                      >
                                        {tokIdx > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleNudgeChord(lineIdx, tokIdx, -1)
                                            }}
                                            title="Mută pe cuvântul anterior"
                                            className="opacity-0 group-hover/pill:opacity-100 hover:scale-110 transition-opacity"
                                          >
                                            <ArrowLeft className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            auditionChordText(tok.chord!, 4)
                                          }}
                                          title="Click pentru a asculta acordul sau trage-l pe alt cuvânt"
                                          className="px-0.5 cursor-pointer"
                                        >
                                          {tok.chord}
                                        </span>
                                        {tokIdx < line.tokens.length - 1 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleNudgeChord(lineIdx, tokIdx, 1)
                                            }}
                                            title="Mută pe cuvântul următor"
                                            className="opacity-0 group-hover/pill:opacity-100 hover:scale-110 transition-opacity"
                                          >
                                            <ArrowRight className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            handleRemoveChord(lineIdx, tokIdx)
                                          }}
                                          title="Șterge acordul"
                                          className="ml-0.5 opacity-60 hover:opacity-100"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="h-[22px] px-1.5 rounded-md border border-dashed border-transparent group-hover/word:border-[#76BED0]/60 group-hover/word:text-[#2E8FA8] text-[10px] font-mono font-bold text-transparent flex items-center transition-colors pointer-events-none">
                                        {activeStamp ? `+${activeStamp}` : '×'}
                                      </span>
                                    )}
                                  </div>

                                  {/* Clickable Word Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleStampWord(lineIdx, tokIdx)}
                                    className={cn(
                                      'px-1.5 py-0.5 rounded-lg text-[15px] font-medium transition-all select-none',
                                      tok.chord
                                        ? 'text-[#2F312E] font-semibold hover:bg-[#E6F3F7]/70'
                                        : 'text-[#3A3D39] hover:bg-[#FEF7D6] hover:text-[#2F312E]'
                                    )}
                                  >
                                    {tok.word}
                                  </button>
                                </div>
                              ))}

                              {/* Trailing chord slot at end of line */}
                              <button
                                type="button"
                                onClick={() => handleAppendTrailingChord(lineIdx)}
                                disabled={!activeStamp}
                                title={
                                  activeStamp
                                    ? `Adaugă acord final [${activeStamp}] la capătul rândului`
                                    : 'Selectează un acord'
                                }
                                className="mb-1 ml-1 px-1.5 py-0.5 rounded-lg border border-dashed border-[#D8DAD3] text-[10px] font-mono font-bold text-[#878E88] hover:border-[#2E8FA8] hover:text-[#2E8FA8] opacity-55 hover:opacity-100 transition-all"
                              >
                                +
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* MODE 2: PASTE / EDIT RAW LYRICS */}
          {viewMode === 'text' && (
            <div className="max-w-3xl mx-auto space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {SECTION_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setRawTextDraft((prev) =>
                          prev.trim() ? `${prev.trim()}\n\n${tag}\n` : `${tag}\n`
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF4EE] border border-[#D8DAD3] text-[11px] font-bold text-[#566246]"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  onClick={() => handleSwitchMode('visual')}
                  className="rounded-xl bg-[#2E8FA8] hover:bg-[#23748A] text-white text-xs font-extrabold"
                >
                  Treci la Tap Acorduri →
                </Button>
              </div>

              <textarea
                value={rawTextDraft}
                onChange={(e) => setRawTextDraft(e.target.value)}
                placeholder={`[Verse 1]\nEu nu mă tem de niciun rău\nCăci Tu ești lângă mine...\n\n[Chorus]\nTu ești stânca mea...`}
                className="w-full h-[54vh] p-4 rounded-2xl bg-white border border-[#D8DAD3] text-sm text-[#2F312E] leading-relaxed focus:outline-none focus:border-[#2E8FA8] resize-none shadow-xs"
              />
            </div>
          )}

          {/* MODE 3: LIVE PCO CHORDPRO OUTPUT */}
          {viewMode === 'chordpro' && (
            <div className="max-w-3xl mx-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-bold text-[#566246] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={normalizePco}
                    onChange={(e) => setNormalizePco(e.target.checked)}
                    className="rounded accent-[#566246]"
                  />
                  Secțiuni standard Planning Center (Verse / Chorus / Bridge)
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(chordProOutput).catch(() => {})
                    setCopiedCode(true)
                    setTimeout(() => setCopiedCode(false), 1600)
                  }}
                  className="rounded-xl bg-white border-[#D8DAD3] text-xs font-bold flex items-center gap-1.5"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-[#566246]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Copiat!' : 'Copiază ChordPro'}
                </Button>
              </div>
              <pre className="w-full min-h-[52vh] p-4 rounded-2xl bg-[#1D1F1B] text-[#F1F2EB] font-mono text-xs leading-relaxed overflow-auto border border-[#383B33]">
                {chordProOutput || '(Fără conținut încă)'}
              </pre>
            </div>
          )}
        </div>

        {/* Toast Feedback */}
        {toast && (
          <div className="mx-5 mt-2 px-4 py-2 rounded-xl bg-[#EEF4EE] border border-[#A4C2A5] text-[#465138] text-xs font-bold flex items-center gap-2">
            <Check className="w-4 h-4 text-[#566246] shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* ==================== DUAL OUTPUT FOOTER ==================== */}
        <div className="px-5 py-3.5 bg-[#ECECE4] border-t border-[#D8DAD3] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] font-semibold text-[#747A74] hidden md:block">
            Format compatibil nativ cu <strong className="text-[#2F312E]">Planning Center Music Stand</strong> și <strong className="text-[#2F312E]">Tabla Smart</strong>.
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveToSong}
              className="h-9 rounded-xl bg-white border-[#D8DAD3] text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#566246]" />
              Salvează în Piesă
            </Button>

            <Button
              type="button"
              onClick={handleSendToPco}
              className="h-9 rounded-xl bg-[#566246] hover:bg-[#465138] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <CalendarCheck2 className="w-3.5 h-3.5 text-[#F7CB15]" />
              Trimite în Planning Center
            </Button>

            <Button
              type="button"
              onClick={handleDropToWhiteboard}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#2E8FA8] to-[#23748A] hover:from-[#369EB9] hover:to-[#29859E] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Layers className="w-3.5 h-3.5" />
              Pune pe Tabla Smart
            </Button>
          </div>
        </div>
      </DialogContent>

      <PcoChordUploadModal
        open={isPcoUploadOpen}
        onOpenChange={setIsPcoUploadOpen}
      />
    </Dialog>
  )
}
