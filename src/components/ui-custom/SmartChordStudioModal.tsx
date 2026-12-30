'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AMAZING_GRACE } from '@/data/amazingGrace'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useBackToClose } from '@/hooks/use-back-to-close'
import { useBoardProgram } from '@/hooks/use-board-program'
import { draftOf, dropDraft, keepDraft, type StudioEdits } from '@/data/studioDrafts'
import { showToast as showAppToast } from '@/components/ui/feedback'
import { isKey, KEY_CHOICES } from '@/domain/key'
import { BPM_MAX, BPM_MIN, parseBpm } from '@/domain/tempo'
import { counted } from '@/lib/romanian'
import {
  SmartLine,
  SmartSectionGroup,
  buildCanvasLayersFromSmartLines,
  distributeProgressionToSection,
  getKeyPalette,
  groupSmartSections,
  parseToSmartLines,
  placementTags,
  serializeToChordPro,
  syncSectionChordsToMatching,
  writeChart,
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
  Redo2,
  Repeat,
  Save,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react'
import { isTypingTarget } from '@/lib/keyboard'
import { cn } from '@/lib/utils'

const SECTION_TAGS = ['[Intro]', '[Verse 1]', '[Verse 2]', '[Pre-Chorus]', '[Chorus]', '[Bridge]', '[Instrumental]', '[Tag]', '[Outro]']

const withPlainEnds = (chart: string) => chart.replace(/\r\n?/g, '\n')

/** What can be done with the work; each one replaces the chart of the song */
type StudioAction = 'save' | 'place' | 'send'

interface SmartChordStudioModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The song to work on; without it, the one chosen on the board */
  songId?: string
  /** Where the song can be placed; `null` = nowhere, so only its chart is worked on */
  boardId?: string | null
  /** Says in which key the chords are written, where the song is heard in another one */
  keyNote?: string
  /** A place of its own in a page, instead of a window over it */
  isPage?: boolean
}

export function SmartChordStudioModal({
  open,
  onOpenChange,
  songId,
  boardId,
  keyNote,
  isPage = false,
}: SmartChordStudioModalProps) {
  const { currentSongId } = useWorkspaceStore()
  const { songs, updateSong } = useLibraryStore()
  const { addLayers, stagePosition, stageScale, setCurrentTool, boardKey } = useCanvasStore()

  const activeSong = songs.find((s) => s.id === (songId ?? currentSongId)) || null
  const openBoardId = useWorkspaceStore(selectActiveBoardId)
  const activeBoardId = boardId === undefined ? openBoardId : boardId
  const hasBoard = activeBoardId !== null
  const { currentRow } = useBoardProgram()

  const [viewMode, setViewMode] = useState<'visual' | 'text' | 'chordpro'>('visual')
  // Only what was changed here; everything else is read from the song
  const [edits, setEdits] = useState<StudioEdits>({})
  const [lines, putLines] = useState<SmartLine[]>([])
  // What Undo and Redo go to; only for as long as the studio is open
  const [past, setPast] = useState<SmartLine[][]>([])
  const [future, setFuture] = useState<SmartLine[][]>([])
  const [rawTextDraft, setRawTextDraft] = useState('')
  // The chart the work here started from
  const [base, setBase] = useState('')
  // Whose work the state above is; null until it has been read
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const [isRestored, setIsRestored] = useState(false)
  // What Planning Center has different from the song
  const [pcoEdits, setPcoEdits] = useState<StudioEdits | null>(null)
  const [question, setQuestion] = useState<'leave' | StudioAction | null>(null)
  const workRef = useRef<HTMLDivElement>(null)

  // The palette needs a key even when the song has none; that one must not be saved as the song's
  const defaultKey = (hasBoard && boardKey) || 'G'
  const saved = {
    title: activeSong?.title ?? 'Piesă nouă',
    key: activeSong ? activeSong.original_key : defaultKey,
    bpm: activeSong?.tempo?.toString() ?? '',
  }
  const { title: songTitle, key: songKey, bpm: bpmStr } = { ...saved, ...edits }
  const selectedKey = songKey || defaultKey
  // What the song already has is not judged here, only what is written
  const writtenTempo = edits.bpm === undefined ? (activeSong?.tempo ?? null) : parseBpm(edits.bpm)

  // Active stamp tool (`null` = Eraser mode)
  const [activeStamp, setActiveStamp] = useState<string | null>('G')
  const [customChordInput, setCustomChordInput] = useState('')
  const [customPalette, setCustomPalette] = useState<string[]>([])

  // Per-section quick progression inputs
  const [sectionProgInputs, setSectionProgInputs] = useState<Record<number, string>>({})

  // AI Auto-Chord state
  const [aiHint, setAiHint] = useState('')
  const [isGeneratingAi, setIsGeneratingAi] = useState(false)
  const [isAiOpen, setIsAiOpen] = useState(false)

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
  const [pcoError, setPcoError] = useState<string | null>(null)
  const [extractingSongId, setExtractingSongId] = useState<string | null>(null)
  const [lyricsOnlyMode, setLyricsOnlyMode] = useState(false)

  const setLines = (change: SmartLine[] | ((prev: SmartLine[]) => SmartLine[])) => {
    const next = typeof change === 'function' ? change(lines) : change
    if (next === lines) return
    if (writeChart(next) !== writeChart(lines)) {
      setPast((all) => [...all.slice(-79), lines])
      setFuture([])
    }
    putLines(next)
  }
  const step = (direction: 'undo' | 'redo') => {
    const [from, setFrom, setTo] =
      direction === 'undo' ? ([past, setPast, setFuture] as const) : ([future, setFuture, setPast] as const)
    const target = from[from.length - 1]
    if (!target) return
    setFrom((all) => all.slice(0, -1))
    setTo((all) => [...all, lines])
    putLines(target)
    setRawTextDraft(writeChart(target))
  }
  const stepRef = useRef(step)
  useEffect(() => {
    stepRef.current = step
  })

  const palette = useMemo(() => getKeyPalette(selectedKey), [selectedKey])
  const variants = useMemo(() => variantsOf(activeStamp), [activeStamp])
  const sectionGroups = useMemo(() => groupSmartSections(lines), [lines])
  const chordProOutput = useMemo(
    () => serializeToChordPro(lines, normalizePco),
    [lines, normalizePco]
  )

  const currentText = useMemo(
    () => (viewMode === 'text' ? rawTextDraft : writeChart(lines)),
    [viewMode, rawTextDraft, lines]
  )
  const savedChart = withPlainEnds(activeSong?.chart ?? '')
  const isChartChanged = currentText !== base
  const isUnsaved =
    isChartChanged ||
    (!!activeSong &&
      (['title', 'key', 'bpm'] as const).some((f) => edits[f] !== undefined && edits[f] !== saved[f]))
  // Unchanged text goes back exactly as it came
  const chartToSave = activeSong && !isChartChanged ? activeSong.chart : currentText
  const keyChoices = KEY_CHOICES.includes(selectedKey) ? KEY_CHOICES : [selectedKey, ...KEY_CHOICES]
  const draftId = activeSong?.id ?? `tabla:${activeBoardId}`

  /** Closes for good; whatever was not saved is given up */
  const finish = () => {
    dropDraft(draftId)
    onOpenChange(false)
  }
  const close = () => {
    if (isUnsaved) setQuestion('leave')
    else finish()
  }
  const keepEditing = () => {
    setQuestion(null)
    workRef.current?.focus()
  }

  useBackToClose(open && !isPage, () => {
    if (isPcoUploadOpen) {
      setIsPcoUploadOpen(false)
      return false
    }
    close()
    return !isUnsaved
  })

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600)
  }

  const loadChart = (chart: string, text = chart) => {
    setBase(chart)
    setRawTextDraft(text)
    const parsed = parseToSmartLines(text)
    putLines(parsed)
    setPast([])
    setFuture([])
    return parsed
  }

  /** Starts from the song, or from the work on it that was not saved */
  const load = () => {
    const draft = draftOf(draftId)
    const parsed = loadChart(draft?.base ?? savedChart, draft?.text)
    setViewMode(draft?.view ?? (parsed.length > 0 ? 'visual' : 'text'))
    setEdits(draft?.edits ?? {})
    setIsRestored(!!draft)
    setPcoEdits(null)
    setQuestion(null)
    setLoadedId(draftId)
    const key = draft?.edits.key || saved.key || defaultKey
    setActiveStamp(getKeyPalette(key).diatonic[0]?.chord || key)
  }

  useEffect(() => {
    if (open) load()
    else setLoadedId(null)
    // Only on opening and for another song: what is written elsewhere meanwhile is handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draftId])

  const isLoaded = open && loadedId === draftId

  // With nothing changed here, the studio shows what another window writes
  useEffect(() => {
    if (isLoaded && activeSong && !isChartChanged && savedChart !== base) loadChart(savedChart)
  }, [isLoaded, activeSong, isChartChanged, savedChart, base])

  useEffect(() => {
    if (!isLoaded) return
    if (isUnsaved) {
      keepDraft(draftId, { base, text: currentText, view: viewMode === 'text' ? 'text' : 'visual', edits })
    } else dropDraft(draftId)
  }, [isLoaded, isUnsaved, draftId, base, currentText, viewMode, edits])

  // Whoever goes on working has answered
  useEffect(() => setQuestion(null), [currentText, edits, viewMode, activeStamp])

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
          setPcoError(null)
        }
      } catch (err: any) {
        if (!cancelled) setPcoError(err?.message || 'Nu am putut căuta în Planning Center.')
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
      const brought: StudioEdits = {
        title: data.title || song.title,
        ...(best?.chordChartKey && isKey(best.chordChartKey) && { key: best.chordChartKey }),
        ...(best?.bpm && { bpm: String(Math.round(best.bpm)) }),
      }
      // It fills what the song does not have; what the user has already written stays until they choose
      const now = { title: activeSong ? songTitle : '', key: activeSong ? songKey : '', bpm: bpmStr }
      const pick = (isWanted: (field: keyof StudioEdits) => boolean) =>
        Object.fromEntries(Object.entries(brought).filter(([f]) => isWanted(f as keyof StudioEdits))) as StudioEdits
      const missing = pick((f) => !now[f])
      const different = pick((f) => !!now[f] && now[f] !== brought[f])
      setEdits((prev) => ({ ...prev, ...missing }))
      if (missing.key) setActiveStamp(getKeyPalette(missing.key).diatonic[0]?.chord || missing.key)
      setPcoEdits(Object.keys(different).length ? different : null)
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

  // Ctrl+Z here, before the board behind the window hears it; a field takes back its own letters
  useEffect(() => {
    if (!open || viewMode === 'text') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const key = e.key.toLowerCase()
      const isRedo = key === 'y' || (key === 'z' && e.shiftKey)
      if ((key !== 'z' && !isRedo) || isTypingTarget(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      stepRef.current(isRedo ? 'redo' : 'undo')
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, viewMode])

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
    } else if (viewMode !== 'text' && nextMode === 'text') {
      setRawTextDraft(writeChart(lines))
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
                  isGap: true,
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
        if (tok?.isGap) {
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
          if (tokens[srcT].isGap) {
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
    showToast(`Acordurile din ${group.header} au fost copiate pe încă ${counted(updatedCount, 'secțiune', 'secțiuni')}!`)
  }

  const handleClearSectionChords = (group: SmartSectionGroup) => {
    const targetSet = new Set(group.lyricLineIndices)
    setLines((prev) =>
      prev.map((l, li) =>
        targetSet.has(li)
          ? {
              ...l,
              tokens: l.tokens
                .filter((t) => !t.isGap)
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

  /** Writes the changes into the song; false when one of them cannot be saved */
  const saveSong = (): boolean => {
    if (writtenTempo === undefined) {
      showToast(`Scrie un tempo între ${BPM_MIN} și ${BPM_MAX}.`)
      return false
    }
    if (activeSong && isUnsaved) {
      const title = songTitle.trim()
      updateSong(activeSong.id, {
        ...(isChartChanged && { chart: currentText }),
        ...(edits.title !== undefined && title && { title }),
        ...(edits.key !== undefined && { original_key: edits.key }),
        ...(edits.bpm !== undefined && { tempo: writtenTempo }),
        updated_at: new Date().toISOString(),
      })
    }
    return true
  }

  const handleSave = (): boolean => {
    if (!saveSong()) return false
    if (!hasBoard && !isPage) {
      finish()
      showAppToast('Acordurile au fost salvate.')
      return true
    }
    setBase(currentText)
    setIsRestored(false)
    if (activeSong) {
      setEdits({})
      showToast(`Salvat în „${songTitle.trim() || activeSong.title}”!`)
    } else {
      navigator.clipboard?.writeText(currentText).catch(() => {})
      showToast('Formatul ChordPro a fost copiat în clipboard!')
    }
    return true
  }

  const handleDropToWhiteboard = () => {
    if (activeBoardId === null) return
    const effectiveLines = viewMode === 'text' ? parseToSmartLines(rawTextDraft) : lines
    if (effectiveLines.length === 0) {
      showToast('Adaugă versuri înainte de a pune pe tablă.')
      return
    }
    if (!saveSong()) return

    const existing = useCanvasStore
      .getState()
      .layers.filter((l) => l.song_id === activeBoardId)
    const startX = Math.round(-stagePosition.x / stageScale + 120)
    const startY = Math.round(-stagePosition.y / stageScale + 95)

    const created = buildCanvasLayersFromSmartLines(
      effectiveLines,
      activeBoardId,
      songTitle.trim() || activeSong?.title || 'Piesă',
      songKey,
      writtenTempo ?? null,
      startX,
      startY,
      existing.length + 1,
      activeSong
        ? placementTags({ chart: chartToSave, songRef: activeSong.id, itemId: currentRow?.item.id })
        : undefined
    )

    addLayers(created)
    setCurrentTool('pointer')
    finish()
  }

  const run = (action: StudioAction) => {
    setQuestion(null)
    if (action === 'place') handleDropToWhiteboard()
    else if (handleSave() && action === 'send') setIsPcoUploadOpen(true)
  }

  /** Nothing written elsewhere since the work began is replaced before the user says so */
  const ask = (action: StudioAction) => {
    const isNewer = !!activeSong && isChartChanged && savedChart !== base && savedChart !== currentText
    if (isNewer) setQuestion(action)
    else run(action)
  }

  const totalStampedChords = useMemo(
    () => lines.reduce((sum, l) => sum + l.tokens.filter((t) => !!t.chord).length, 0),
    [lines]
  )

  const body = (
    <>

        {/* ==================== TOP STUDIO HEADER ==================== */}
        <div className={cn('relative px-5 py-3 border-b border-[#DFDDD5] flex', isPage ? 'bg-[#FDFCFA]' : 'bg-[#ECE9E2]', 'flex-wrap items-center justify-between gap-3 shrink-0')}>
          <div className={cn('flex min-h-11 items-center gap-3 min-w-0', isPage ? 'flex-1 basis-[240px]' : 'pr-14')}>
            {!isPage && (
              <div className="w-9 h-9 rounded-xl bg-[#354659] text-white flex items-center justify-center shadow-xs shrink-0">
                <Wand2 className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className={cn('flex items-center gap-2', !isPage && 'flex-wrap')}>
                <input aria-label="Titlu piesă"
                  value={songTitle}
                  onChange={(e) => setEdits((prev) => ({ ...prev, title: e.target.value }))}
                  className={cn(
                    'bg-transparent font-extrabold text-[#1A1A18] focus:outline-none border-b border-transparent hover:border-[#C9C6BC] focus:border-[#354659] truncate',
                    isPage ? 'h-11 w-full min-w-0 max-w-[440px] text-[22px] tracking-[-0.03em]' : 'text-sm sm:text-base max-w-[240px]'
                  )}
                  placeholder="Titlu piesă..."
                />
                <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#EFF1F4] text-[#354659] text-[12px] font-bold tabular-nums">
                  {counted(totalStampedChords, 'acord', 'acorduri')}
                </span>
              </div>
              {keyNote && <p className="mt-0.5 text-[14px] font-semibold text-[#354659]">{keyNote}</p>}
              <p className={cn('text-[12px] text-[#6C6961] hidden', !isPage && 'sm:block')}>
                Click pe orice cuvânt ca să pui acordul (taste 1–6) • Sincronizare secțiuni{hasBoard && <> • Compatibil PCO &amp; Tablă Smart</>}
              </p>
            </div>
          </div>

          <div className={cn('flex items-center gap-2 flex-wrap', !isPage && 'lg:pr-14')}>
            {/* Pull Lyrics Directly from Planning Center */}
            <button
              type="button"
              onClick={() => setShowPcoExtractor((v) => !v)}
              className={cn(
                'flex items-center gap-1.5 h-9 [@media(pointer:coarse)]:min-h-11 px-3 rounded-xl border text-[13px] font-extrabold transition-all active:scale-95',
                showPcoExtractor
                  ? 'bg-[#3E463D] border-[#3E463D] text-white shadow-xs'
                  : 'bg-white border-[#DFDDD5] text-[#354659] hover:border-[#8BA5BE]'
              )}
              title="Extrage versuri direct din catalogul Planning Center fără descărcare manuală"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPage ? 'Planning Center' : 'Extrage din PCO'}</span>
            </button>

            <button
              type="button"
              aria-expanded={isAiOpen}
              onClick={() => setIsAiOpen((v) => !v)}
              className={cn(
                'flex items-center gap-1.5 h-9 [@media(pointer:coarse)]:min-h-11 px-3 rounded-xl border text-[13px] font-bold transition-colors',
                isAiOpen ? 'border-[#1F1F1D] bg-[#1F1F1D] text-white' : 'border-[#DFDDD5] bg-white text-[#354659] hover:border-[#8BA5BE]'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>

            {/* Key & BPM */}
            <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-[#DFDDD5]">
              <span className="text-[13px] text-[#5C5A54]">Gamă</span>
              <select
                aria-label="Tonalitate"
                value={songKey}
                onChange={(e) => {
                  const k = e.target.value
                  setEdits((prev) => ({ ...prev, key: k }))
                  const pal = getKeyPalette(k)
                  setActiveStamp(pal.diatonic[0]?.chord || k)
                }}
                className="font-mono text-[13px] font-extrabold text-[#354659] bg-transparent [@media(pointer:coarse)]:min-h-11 focus:outline-none cursor-pointer"
              >
                {!songKey && <option value="">Alege</option>}
                {keyChoices.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <div className="w-px h-4 bg-[#DFDDD5]" />
              <input aria-label="BPM"
                type="number"
                value={bpmStr}
                onChange={(e) => setEdits((prev) => ({ ...prev, bpm: e.target.value }))}
                placeholder="BPM"
                className="w-12 [@media(pointer:coarse)]:h-11 font-mono text-[13px] font-bold text-[#6E5A28] bg-transparent focus:outline-none text-center"
              />
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center gap-0.5 p-1 rounded-xl bg-white border border-[#DFDDD5]">
              {(
                [
                  ['visual', 'Acorduri', Wand2],
                  ['text', 'Text', FileText],
                  ['chordpro', 'ChordPro', FileCode2],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={viewMode === id}
                  onClick={() => handleSwitchMode(id)}
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1 [@media(pointer:coarse)]:min-h-11 rounded-lg text-[12px] font-bold transition-all',
                    viewMode === id
                      ? 'bg-[#1F1F1D] text-white'
                      : 'text-[#6C6961] hover:text-[#1A1A18]'
                  )}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {!isPage && (
              <button
                aria-label="Închide"
                type="button"
                onClick={close}
                className="absolute right-5 top-3 w-11 h-11 rounded-xl bg-white hover:bg-[#F5F4F0] border border-[#DFDDD5] flex items-center justify-center text-[#6C6961] hover:text-[#1A1A18]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {isRestored && (
          <Notice text="Am păstrat modificările nesalvate de data trecută.">
            <button
              type="button"
              onClick={() => {
                dropDraft(draftId)
                load()
              }}
              className={NOTICE_BUTTON}
            >
              Renunță la ele
            </button>
          </Notice>
        )}
        {pcoEdits && (
          <Notice text={`În Planning Center: ${describeEdits(pcoEdits)}.`}>
            <button
              type="button"
              onClick={() => {
                setEdits((prev) => ({ ...prev, ...pcoEdits }))
                if (pcoEdits.key) setActiveStamp(getKeyPalette(pcoEdits.key).diatonic[0]?.chord || pcoEdits.key)
                setPcoEdits(null)
              }}
              className={NOTICE_BUTTON}
            >
              Folosește-le
            </button>
            <button type="button" onClick={() => setPcoEdits(null)} className={NOTICE_BUTTON}>
              Păstrează ce am
            </button>
          </Notice>
        )}

        {/* ==================== COLLAPSIBLE PCO LYRICS EXTRACTOR DRAWER ==================== */}
        {showPcoExtractor && (
          <div className="px-5 py-3 bg-[#EDF0EC]/85 border-b border-[#9BB099]/70 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#4A4944]" />
                  <input aria-label="Caută o piesă în Planning Center"
                    autoFocus
                    value={pcoQuery}
                    onChange={(e) => setPcoQuery(e.target.value)}
                    placeholder={`Caută din cele ${pcoTotalCount || '300+'} piese din Planning Center...`}
                    className="w-full h-8 pl-8 pr-3 rounded-xl bg-white border border-[#9BB099] text-[13px] font-semibold text-[#1A1A18] focus:outline-none focus:border-[#3E463D]"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-[12px] font-bold text-[#3E463D] cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={lyricsOnlyMode}
                    onChange={(e) => setLyricsOnlyMode(e.target.checked)}
                    className="rounded accent-[#3E463D]"
                  />
                  Doar versuri (fără acorduri vechi)
                </label>
              </div>
              <button
                type="button"
                onClick={() => setShowPcoExtractor(false)}
                className="text-[13px] font-bold text-[#4A4944] hover:text-[#1A1A18]"
              >
                Închide
              </button>
            </div>

            {isSearchingPco ? (
              <div className="flex items-center gap-2 py-3 text-[13px] font-semibold text-[#4A4944]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Se caută în catalogul Planning Center...
              </div>
            ) : pcoError ? (
              <p role="alert" className="text-sm text-[#1A1A18] py-2">{pcoError}</p>
            ) : pcoResults.length === 0 ? (
              <p className="text-[13px] text-[#4A4944] py-2">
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
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#C6D6C7] hover:border-[#3E463D] text-left transition-all active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#1A1A18] truncate">{s.title}</div>
                      {s.author && (
                        <div className="text-[12px] text-[#6C6961] truncate">{s.author}</div>
                      )}
                    </div>
                    {extractingSongId === s.id ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#4A4944] animate-spin shrink-0" />
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-[#EDF0EC] text-[#3E463D] text-[12px] font-extrabold shrink-0">
                        Extrage
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {isAiOpen && (
          <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[#DFDDD5] bg-[#F5F4F0] px-5 py-3">
            <p className="min-w-[220px] flex-1 text-[14px] leading-snug text-[#4A4944]">
              AI-ul pune acorduri noi pe toată piesa. Poți anula cu Ctrl+Z.
            </p>
              {/* AI Auto-Chord Quick Trigger */}
              <div className="flex items-center gap-1.5 max-sm:w-full">
                <Input
                  value={aiHint}
                  onChange={(e) => setAiHint(e.target.value)}
                  aria-label="Indicație pentru AI, opțional"
                  placeholder="Indicație, ex: refren G D A Bm"
                  className="h-9 [@media(pointer:coarse)]:h-11 w-64 min-w-0 max-sm:flex-1 rounded-xl bg-white border-[#DFDDD5] text-[12px]"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAiAutoChord}
                  disabled={isGeneratingAi}
                  className="h-9 [@media(pointer:coarse)]:h-11 px-3 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-white text-[13px] font-extrabold flex items-center gap-1.5 shadow-xs"
                >
                  {isGeneratingAi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isGeneratingAi ? 'Generez...' : 'Acorduri cu AI'}</span>
                </Button>
              </div>
          </div>
        )}

        {/* ==================== STICKY DIATONIC CHORD STAMP BAR + AI AUTO-CHORD ==================== */}
        {viewMode === 'visual' && (
          <div className="px-5 py-2.5 bg-[#FAF9F6] border-b border-[#DFDDD5] space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Primary Diatonic Chords (1-6) + Slash/Extras + Eraser */}
              <div className="flex items-center gap-1.5 max-sm:-mx-5 max-sm:w-[calc(100%+40px)] max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 max-sm:[&>*]:shrink-0 sm:flex-wrap">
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
                        'flex items-center gap-1.5 px-2.5 py-1.5 [@media(pointer:coarse)]:min-h-11 rounded-xl border font-mono text-[13px] font-extrabold transition-all active:scale-95',
                        active
                          ? 'bg-[#354659] border-[#354659] text-white shadow-sm scale-[1.03]'
                          : 'bg-white border-[#DFDDD5] text-[#1A1A18] hover:border-[#8BA5BE]'
                      )}
                    >
                      <kbd
                        className={cn(
                          'text-[12px] px-1 rounded',
                          active ? 'bg-white/25 text-white' : 'bg-[#ECE9E2] text-[#6C6961]'
                        )}
                      >
                        {idx + 1}
                      </kbd>
                      <span>{d.chord}</span>
                      <span
                        className={cn(
                          'text-[12px] font-sans font-semibold',
                          active ? 'text-white/75' : 'text-[#6C6961]'
                        )}
                      >
                        {d.degree}
                      </span>
                    </button>
                  )
                })}

                {/* Eraser Toggle (Key 0) */}
                <button
                  type="button"
                  onClick={() => setActiveStamp(null)}
                  aria-label="Radieră"
                  title="Mod Radieră (Tasta 0) — click pe cuvânt șterge acordul"
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 justify-center rounded-xl border text-[13px] font-bold transition-all',
                    activeStamp === null
                      ? 'bg-[#1F1F1D] border-[#1F1F1D] text-white'
                      : 'bg-white border-[#DFDDD5] text-[#6C6961] hover:text-[#A33E2F]'
                  )}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Radieră</span>
                </button>

                <div className="flex items-center rounded-xl border border-[#DFDDD5] bg-white">
                  {(
                    [
                      ['undo', 'Anulează (Ctrl+Z)', Undo2, past.length],
                      ['redo', 'Refă (Ctrl+Y)', Redo2, future.length],
                    ] as const
                  ).map(([direction, label, Icon, count]) => (
                    <button
                      key={direction}
                      type="button"
                      onClick={() => step(direction)}
                      disabled={!count}
                      aria-label={label}
                      title={label}
                      className="flex h-9 w-9 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 items-center justify-center rounded-xl text-[#354659] transition-colors enabled:hover:bg-[#EFF1F4] disabled:text-[#B9B6AC]"
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

            </div>
            <div className="-mx-5 flex items-center gap-1.5 overflow-x-auto px-5 py-0.5 [scrollbar-width:none] [&>*]:shrink-0">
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
                        'px-2 py-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 rounded-xl border font-mono text-[12px] font-bold transition-all active:scale-95',
                        active
                          ? 'bg-[#1F1F1D] border-[#1F1F1D] text-white shadow-sm'
                          : 'bg-[#F5F4F0] border-[#DFDDD5] text-[#4A4944] hover:bg-white'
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
                        'px-2 py-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 rounded-xl border font-mono text-[12px] font-bold transition-all',
                        active
                          ? 'bg-[#3E463D] border-[#3E463D] text-white'
                          : 'bg-[#EDF0EC] border-[#9BB099] text-[#3E463D]'
                      )}
                    >
                      {ch}
                    </button>
                  )
                })}

                {/* Quick Custom Chord Input */}
                <div className="flex items-center bg-white border border-[#DFDDD5] rounded-xl px-1.5 h-9 [@media(pointer:coarse)]:h-11">
                  <input aria-label="Alt acord"
                    value={customChordInput}
                    onChange={(e) => setCustomChordInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCustomChord()}
                    placeholder="Alt acord..."
                    className="w-20 text-[12px] font-mono font-bold bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomChord}
                    className="p-1 [@media(pointer:coarse)]:p-3.5 text-[#354659] hover:text-[#354659]"
                    title="Adaugă și selectează acord"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

            {variants.length > 0 && (
              <div
                role="group"
                aria-label={`Variante pentru ${activeStamp}`}
                className="flex items-center gap-0.5 border-l border-[#DFDDD5] pl-2.5"
              >
                {variants.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setActiveStamp(ch)
                      auditionChordText(ch, 4)
                    }}
                    className="h-8 shrink-0 rounded-full px-2.5 font-mono text-[13px] font-semibold text-[#354659] transition-colors hover:bg-[#EFF1F4] [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}
            </div>
          </div>
        )}

        {/* ==================== MAIN WORKSPACE AREA ==================== */}
        <div
          ref={workRef}
          tabIndex={-1}
          onClickCapture={() => setQuestion(null)}
          className="flex-1 overflow-y-auto p-5 max-sm:p-3 bg-[#F5F4F0] outline-none"
        >
          {/* MODE 1: VISUAL TAP-TO-STAMP */}
          {viewMode === 'visual' && (
            <div className="max-w-4xl mx-auto space-y-4">
              {sectionGroups.length === 0 ? (
                <div className="p-10 rounded-3xl bg-white border border-[#DFDDD5] text-center space-y-3">
                  <FileText className="w-10 h-10 text-[#354659] mx-auto opacity-70" />
                  <h3 className="text-base font-extrabold text-[#1A1A18]">
                    Începe prin a lipi versurile piesei
                  </h3>
                  <p className="text-[13px] text-[#6C6961] max-w-md mx-auto">
                    Lipește versurile simple (fără acorduri), apoi revino aici ca să pui acordurile cu un singur click pe fiecare cuvânt sau automat pe toată secțiunea.
                  </p>
                  <Button
                    onClick={() => handleSwitchMode('text')}
                    className="rounded-xl bg-[#354659] hover:bg-[#28384A] text-white font-bold text-[13px]"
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
                      className="rounded-2xl bg-white border border-[#DFDDD5] shadow-xs overflow-hidden"
                    >
                      {/* Section Smart Header Bar */}
                      <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E5E2DA] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#354659] text-[#FAF9F6] text-[13px] font-bold">
                            {group.header}
                          </span>
                          <span className="text-[12px] text-[#6C6961] font-medium">
                            {counted(group.lyricLineIndices.length, 'rând', 'rânduri')}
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
                                className="px-2 py-1 rounded-lg bg-[#F2F1EC] hover:bg-[#EFF1F4] border border-[#DFDDD5] text-[12px] font-mono font-bold text-[#4A4944] hover:text-[#354659] transition-colors"
                              >
                                {prog.chords.join(' ')}
                              </button>
                            ))}
                          </div>

                          {/* Custom progression distributor */}
                          <div className="flex items-center bg-white border border-[#DFDDD5] rounded-xl overflow-hidden h-9">
                            <input
                aria-label="Progresie de acorduri pentru secțiune"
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
                              className="w-36 px-2 text-[12px] font-mono bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleApplySectionProgression(group)}
                              className="h-full px-2 bg-[#EFF1F4] hover:bg-[#354659] text-[#354659] hover:text-white text-[12px] font-extrabold transition-colors"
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
                              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl bg-[#EDF0EC] hover:bg-[#3E463D] border border-[#9BB099] text-[#3E463D] hover:text-white text-[12px] font-bold transition-all active:scale-95"
                            >
                              <Repeat className="w-3 h-3" />
                              <span>Sincronizează ({sameFamilyCount})</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleAuditionSection(group)}
                            title="Ascultă progresia de acorduri a secțiunii"
                            className="p-1.5 rounded-lg bg-[#EFF1F4] hover:bg-[#354659] text-[#354659] hover:text-white transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleClearSectionChords(group)}
                            title="Curăță toate acordurile din această secțiune"
                            className="p-1.5 rounded-lg hover:bg-[#F7E9E5] text-[#6C6961] hover:text-[#A33E2F] transition-colors"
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
                              className="flex flex-wrap items-end gap-x-1 gap-y-2 pb-1 border-b border-dashed border-[#ECE9E2] last:border-b-0"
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
                                        className="group/pill inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#EFF1F4] border border-[#8BA5BE] text-[#354659] font-mono text-[13px] font-extrabold cursor-grab active:cursor-grabbing shadow-2xs hover:bg-[#354659] hover:text-white transition-colors"
                                      >
                                        {tokIdx > 0 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleNudgeChord(lineIdx, tokIdx, -1)
                                            }}
                                            title="Mută pe cuvântul anterior"
                                            className="[@media(hover:hover)]:opacity-0 group-hover/pill:opacity-100 focus-visible:opacity-100 focus-within:opacity-100 hover:scale-110 transition-opacity"
                                          >
                                            <ArrowLeft className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            auditionChordText(tok.chord!, 4)
                                          }}
                                          title="Click pentru a asculta acordul sau trage-l pe alt cuvânt"
                                          className="px-0.5 cursor-pointer"
                                        >
                                          {tok.chord}
                                        </button>
                                        {tokIdx < line.tokens.length - 1 && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              handleNudgeChord(lineIdx, tokIdx, 1)
                                            }}
                                            title="Mută pe cuvântul următor"
                                            className="[@media(hover:hover)]:opacity-0 group-hover/pill:opacity-100 focus-visible:opacity-100 focus-within:opacity-100 hover:scale-110 transition-opacity"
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
                                      <span className="h-[22px] px-1.5 rounded-md border border-dashed border-transparent group-hover/word:border-[#8BA5BE]/60 group-hover/word:text-[#354659] text-[12px] font-mono font-bold text-transparent flex items-center transition-colors pointer-events-none">
                                        {activeStamp ? `+${activeStamp}` : '×'}
                                      </span>
                                    )}
                                  </div>

                                  {/* Clickable Word Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleStampWord(lineIdx, tokIdx)}
                                    className={cn(
                                      'px-1.5 py-0.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 rounded-lg text-left text-[15px] font-medium transition-all select-none',
                                      tok.chord
                                        ? 'text-[#1A1A18] font-semibold hover:bg-[#EFF1F4]/70'
                                        : 'text-[#3A3D39] hover:bg-[#F4EFDE] hover:text-[#1A1A18]'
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
                                className="mb-1 ml-1 px-1.5 py-0.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 rounded-lg border border-dashed border-[#DFDDD5] text-[12px] font-mono font-bold text-[#6C6961] hover:border-[#354659] hover:text-[#354659] opacity-80 hover:opacity-100 transition-all"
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
                          prev.trim() ? `${prev.trimEnd()}\n\n${tag}\n` : `${tag}\n`
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EDF0EC] border border-[#DFDDD5] text-[12px] font-bold text-[#4A4944]"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  onClick={() => handleSwitchMode('visual')}
                  className="rounded-xl bg-[#354659] hover:bg-[#28384A] text-white text-[13px] font-extrabold"
                >
                  Pune acordurile →
                </Button>
              </div>

              <textarea aria-label="Text ChordPro"
                value={rawTextDraft}
                onChange={(e) => setRawTextDraft(e.target.value)}
                placeholder={AMAZING_GRACE.chart}
                className="w-full h-[54vh] p-4 rounded-2xl bg-white border border-[#DFDDD5] text-sm text-[#1A1A18] leading-relaxed focus:outline-none focus:border-[#354659] resize-none shadow-xs"
              />
            </div>
          )}

          {/* MODE 3: LIVE PCO CHORDPRO OUTPUT */}
          {viewMode === 'chordpro' && (
            <div className="max-w-3xl mx-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[13px] font-bold text-[#4A4944] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={normalizePco}
                    onChange={(e) => setNormalizePco(e.target.checked)}
                    className="rounded accent-[#3E463D]"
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
                  className="rounded-xl bg-white border-[#DFDDD5] text-[13px] font-bold flex items-center gap-1.5"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-[#4A4944]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Copiat!' : 'Copiază ChordPro'}
                </Button>
              </div>
              <pre className="w-full min-h-[52vh] p-4 rounded-2xl bg-[#1D1F1B] text-[#F2F1EC] font-mono text-[13px] leading-relaxed overflow-auto border border-[#383B33]">
                {chordProOutput || '(Fără conținut încă)'}
              </pre>
            </div>
          )}
        </div>

        {/* Toast Feedback */}
        {toast && (
          <div className="mx-5 mt-2 px-4 py-2 rounded-xl bg-[#EDF0EC] border border-[#9BB099] text-[#3E463D] text-[13px] font-bold flex items-center gap-2">
            <Check className="w-4 h-4 text-[#4A4944] shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* ==================== DUAL OUTPUT FOOTER ==================== */}
        {question && question !== 'leave' && (
          <div role="alert" className="shrink-0 space-y-3 border-t border-[#DFDDD5] bg-[#ECE9E2] px-5 py-3.5">
            <p className="text-[14px] font-bold">
              Foaia piesei s-a schimbat între timp în altă parte. Dacă salvezi, foaia de aici îi ia locul.
            </p>
            <details className="text-[14px]">
              <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold text-[#354659] underline underline-offset-4">
                Vezi foaia nouă
              </summary>
              <pre className="max-h-[24vh] overflow-auto whitespace-pre-wrap rounded-xl border border-[#DFDDD5] bg-white p-3 font-mono text-[13px] leading-relaxed">
                {savedChart || '(goală)'}
              </pre>
            </details>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" autoFocus onClick={keepEditing} className={cn(FOOTER_BUTTON, 'hover:bg-[#354659]')}>
                Continuă editarea
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  loadChart(savedChart)
                  keepEditing()
                }}
                className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white')}
              >
                Ia foaia nouă
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => run(question)}
                className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white text-[#A33E2F]')}
              >
                Înlocuiește cu a mea
              </Button>
            </div>
          </div>
        )}
        {isPage && !question && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#DFDDD5] bg-[#FDFCFA] px-5 py-3">
            <p role="status" className="mr-auto flex items-center gap-2 text-[14px] text-[#5C5A54]">
              <span
                aria-hidden="true"
                className={cn('h-2 w-2 rounded-full transition-colors duration-300', isUnsaved ? 'bg-[#8E7334]' : 'bg-[#6F8A6C]')}
              />
              {isUnsaved ? 'Nesalvat încă în piesă' : 'Salvat'}
            </p>
            {isUnsaved && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  dropDraft(draftId)
                  load()
                }}
                className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white')}
              >
                Renunță
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => ask('send')}
              className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white')}
            >
              <CalendarCheck2 aria-hidden="true" className="h-4 w-4 text-[#8E7334]" />
              <span>
                Trimite<span className="max-sm:sr-only"> în Planning Center</span>
              </span>
            </Button>
            <Button
              type="button"
              disabled={!isUnsaved}
              onClick={() => ask('save')}
              className={cn(FOOTER_BUTTON, 'px-6 hover:bg-[#354659]')}
            >
              Salvează
            </Button>
          </div>
        )}
        {!isPage && (!question || question === 'leave') && (
        <div className="px-5 py-3.5 bg-[#ECE9E2] border-t border-[#DFDDD5] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {question === 'leave' ? (
            <p role="alert" className="text-[14px] font-bold text-[#1A1A18]">
              Ai modificări nesalvate.
            </p>
          ) : (
            hasBoard && (
              <div className="text-[12px] font-semibold text-[#6C6961] hidden md:block">
                Format compatibil nativ cu <strong className="text-[#1A1A18]">Planning Center Music Stand</strong> și <strong className="text-[#1A1A18]">Tablă</strong>.
              </div>
            )
          )}

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {question === 'leave' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={keepEditing}
                  className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white')}
                >
                  Continuă editarea
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={finish}
                  className={cn(FOOTER_BUTTON, 'border-[#DFDDD5] bg-white text-[#A33E2F]')}
                >
                  Ieși fără să salvezi
                </Button>
              </>
            )}
            {!hasBoard && (
              <Button
                type="button"
                onClick={() => ask('save')}
                className={cn(FOOTER_BUTTON, 'px-5 hover:bg-[#354659]')}
              >
                Salvează acordurile
              </Button>
            )}
            {hasBoard && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => ask('save')}
                  className="h-9 rounded-xl bg-white border-[#DFDDD5] text-[13px] font-bold flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5 text-[#4A4944]" />
                  Salvează în Piesă
                </Button>

                <Button
                  type="button"
                  onClick={() => ask('send')}
                  className="h-9 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-white text-[13px] font-bold flex items-center gap-1.5"
                >
                  <CalendarCheck2 className="w-3.5 h-3.5 text-[#D9CCA8]" />
                  Trimite în Planning Center
                </Button>

                <Button
                  type="button"
                  onClick={() => ask('place')}
                  className="h-9 px-4 rounded-xl bg-[#354659] hover:bg-[#28384A] text-white text-[13px] font-extrabold flex items-center gap-1.5 shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Pune pe Tabla Smart
                </Button>
              </>
            )}
          </div>
        </div>
        )}
    </>
  )

  if (isPage) {
    return (
      <section aria-label="Editorul de acorduri" className="flex h-full min-h-0 flex-col bg-[#FAF9F6] text-[#1A1A18]">
        {body}
        {isPcoUploadOpen && (
          <PcoChordUploadModal open onOpenChange={setIsPcoUploadOpen} songId={activeSong?.id} />
        )}
      </section>
    )
  }
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[1180px] w-[96vw] h-[92vh] p-0 bg-[#FAF9F6] text-[#1A1A18] border border-[#DFDDD5] rounded-[28px] overflow-hidden flex flex-col gap-0 shadow-2xl"
      >
        <DialogTitle className="sr-only">Pune acorduri pe versuri</DialogTitle>
        {body}
      </DialogContent>

      <PcoChordUploadModal open={isPcoUploadOpen} onOpenChange={setIsPcoUploadOpen} />
    </Dialog>
  )
}

const QUALITIES = ['', 'm', '7', 'maj7', 'm7', '2', 'sus4', 'add9', '6', 'm9', 'dim', 'aug']

/** The other chords on the same note as the chosen one, from the simple ones to the rich ones */
function variantsOf(chord: string | null): string[] {
  const root = chord?.match(/^[A-G][#b]?/)?.[0]
  return root ? QUALITIES.map((quality) => root + quality).filter((c) => c !== chord) : []
}

const FOOTER_BUTTON = 'h-11 rounded-xl px-4 text-[14px] font-bold'
const NOTICE_BUTTON = 'h-11 shrink-0 rounded-xl px-3 font-bold text-[#354659] underline underline-offset-4 hover:bg-white/60'

function Notice({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-b border-[#D9CCA8] bg-[#F9F4E6] px-5 py-1 text-[14px]">
      <p role="status" className="min-w-0 py-1.5 font-semibold [overflow-wrap:anywhere]">
        {text}
      </p>
      {children}
    </div>
  )
}

const describeEdits = ({ title, key, bpm }: StudioEdits) =>
  [title && `„${title}”`, key && `tonalitatea ${key}`, bpm && `${bpm} BPM`].filter(Boolean).join(', ')
