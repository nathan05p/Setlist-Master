'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useLibraryStore } from '@/store/useLibraryStore'
import { PcoItem, usePcoStore } from '@/store/usePcoStore'
import { songOfPlanItem } from '@/data/songRows'
import { chartFor } from '@/domain/importPlan'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useClickStore } from '@/store/useClickStore'
import { useProfileStore } from '@/store/useProfileStore'
import {
  PcoCatalogSong,
  checkPcoStatus,
  fetchPcoPlans,
  fetchPcoSongLyrics,
  fetchPlanDetails,
  searchPcoSongs,
} from '@/lib/pcoApi'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { MusicianAvatar, RolePixelIcon } from '@/components/profile/MusicianCharacterSvg'
import { PcoChordUploadModal } from '@/components/ui-custom/PcoChordUploadModal'
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  FileText,
  Loader2,
  Music,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  Timer,
  Upload,
  Users,
  Volume2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react'
import { planningCenterTexts as t } from '@/features/planning-center/texts'
import { messageOf, planInfo, usePlanImport } from '@/features/planning-center/usePlanImport'
import { cn } from '@/lib/utils'

interface PlanningCenterDashboardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The chord studio belongs to an open board; elsewhere its buttons would lead nowhere */
  hasBoard?: boolean
}

function parseMeter(meter?: string): { num: number; den: 2 | 4 | 8 | 16 } | null {
  if (!meter) return null
  const m = meter.trim().match(/^(\d+)\s*\/\s*(\d+)$/)
  if (!m) return null
  const num = Math.max(1, Math.min(16, parseInt(m[1], 10)))
  const rawDen = parseInt(m[2], 10)
  const den: 2 | 4 | 8 | 16 =
    rawDen === 2 || rawDen === 4 || rawDen === 8 || rawDen === 16 ? rawDen : 4
  return { num, den }
}

export function PlanningCenterDashboard({
  open,
  onOpenChange,
  hasBoard = true,
}: PlanningCenterDashboardProps) {
  const {
    appId,
    appSecret,
    serverConnected,
    orgName,
    setCredentials,
    dropKeys,
    setServerStatus,
    plans,
    setPlansData,
    currentPlanId,
    setCurrentPlan,
    currentPlanItems,
    currentPlanTeams,
    currentPlanNotes,
    setCurrentPlanData,
    isLoading,
    setLoading,
    error,
    setError,
  } = usePcoStore()

  const planImport = usePlanImport()
  const { stop: stopImport } = planImport
  const { setCurrentSongId, setClickModalOpen, setSmartChordsOpen } =
    useWorkspaceStore()
  const { updateConfig, setNumerator } = useClickStore()
  const { role: userRole } = useProfileStore()

  const [tempId, setTempId] = useState(appId || '')
  const [tempSecret, setTempSecret] = useState(appSecret || '')
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [activeMainTab, setActiveMainTab] = useState<'order' | 'notes' | 'catalog'>('order')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogSongs, setCatalogSongs] = useState<PcoCatalogSong[]>([])
  const [catalogTotal, setCatalogTotal] = useState(0)
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false)
  const [importingCatalogId, setImportingCatalogId] = useState<string | null>(null)
  const [importedBanner, setImportedBanner] = useState<string | null>(null)
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null)
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false)
  const [auditioningId, setAuditioningId] = useState<string | null>(null)
  const [isChordUploadOpen, setIsChordUploadOpen] = useState(false)
  const [uploadTargetItem, setUploadTargetItem] = useState<PcoItem | null>(null)

  /** 'connect' = the server has no keys, or Planning Center refused them */
  const [access, setAccess] = useState<'checking' | 'open' | 'connect' | 'disabled' | 'failed'>('checking')
  /** The keys saved here were refused, and the server has its own */
  const [hasServerKeys, setHasServerKeys] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Until the server answers, whoever was connected before sees what was brought last time
  const isConnected =
    !showCustomForm && (access === 'open' || (access === 'checking' && (serverConnected || !!(appId && appSecret))))
  const currentPlan = useMemo(
    () => plans.find((p) => p.id === currentPlanId) || null,
    [plans, currentPlanId]
  )

  const songItems = useMemo(
    () => currentPlanItems.filter((i) => i.itemType === 'song'),
    [currentPlanItems]
  )

  const isMixerist = userRole === 'Mixerist / Sunetist'

  // On open, check server-side credentials automatically and load real plans
  useEffect(() => {
    if (!open) return
    let cancelled = false

    async function init() {
      try {
        setError(null)
        const status = await checkPcoStatus()
        if (cancelled) return
        if (status.source === 'disabled') {
          // What was saved here stays: it is still good for the version on the user's computer
          setAccess('disabled')
          return
        }
        setHasServerKeys(!!status.hasServerKeys)
        setAccess(status.configured ? 'open' : 'connect')
        if (status.configured) {
          setServerStatus(status.source === 'server', status.orgName || null)
          // The saved ones may have been moved or renamed since
          await loadPlans()
        } else {
          setServerStatus(false, null)
          if (status.error) setError(status.error)
        }
      } catch (err) {
        if (cancelled) return
        // Without an answer there is no telling whether keys would be of any use here
        setAccess('failed')
        setError(messageOf(err))
      }
    }

    init()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, appId, appSecret, attempt])

  // Load details whenever the selected plan changes
  useEffect(() => {
    // What was said about the plan chosen before
    stopImport()
    if (!open || !isConnected || !currentPlan) return
    loadPlanDetails(currentPlan.serviceTypeId, currentPlan.id)
    setAiAnalysis(null)
    setImportedBanner(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPlanId, open, isConnected])

  // Search full Planning Center song catalog when Catalog tab is open
  useEffect(() => {
    if (!open || !isConnected || activeMainTab !== 'catalog') return
    let cancelled = false
    const t = setTimeout(async () => {
      setIsLoadingCatalog(true)
      try {
        const res = await searchPcoSongs(catalogQuery)
        if (!cancelled) {
          setCatalogSongs(res.songs)
          setCatalogTotal(res.totalCount)
        }
      } catch (err: any) {
        if (!cancelled) setError(messageOf(err))
      } finally {
        if (!cancelled) setIsLoadingCatalog(false)
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [open, isConnected, activeMainTab, catalogQuery, setError])

  const handleOpenItemInSmartChords = async (item: PcoItem) => {
    let extractedLyrics = item.chordChart || item.lyrics || ''
    let chartKey = item.chartKey
    let resolvedBpm = item.bpm
    let resolvedMeter = item.meter

    if (!extractedLyrics && item.songId) {
      try {
        const from = chartFor(await fetchPcoSongLyrics(item.songId), item.arrangementId)
        extractedLyrics = from?.chordChart || from?.lyrics || ''
        if (from?.chordChartKey) chartKey = from.chordChartKey
        if (from?.bpm) resolvedBpm = from.bpm
        if (from?.meter) resolvedMeter = from.meter
      } catch {
        // fallback to empty
      }
    }

    const song = songOfPlanItem({
      ...item,
      chordChart: extractedLyrics,
      chartKey,
      bpm: resolvedBpm,
      meter: resolvedMeter,
    })
    setCurrentSongId(song.id)
    onOpenChange(false)
    setSmartChordsOpen(true)
  }

  const handleImportCatalogSong = async (
    song: PcoCatalogSong,
    openInSmartChords: boolean
  ) => {
    setImportingCatalogId(song.id)
    try {
      const data = await fetchPcoSongLyrics(song.id)
      const best = data.best
      const before = useLibraryStore.getState().songs
      const added = songOfPlanItem({
        title: data.title || song.title,
        songId: song.id,
        arrangementId: best?.id,
        arrangementName: best?.name,
        chordChart: best?.chordChart,
        lyrics: best?.lyrics,
        chartKey: best?.chordChartKey,
        bpm: best?.bpm,
        meter: best?.meter,
      })
      setCurrentSongId(added.id)
      if (openInSmartChords) {
        onOpenChange(false)
        setSmartChordsOpen(true)
      } else {
        setImportedBanner(
          before.some((s) => s.id === added.id)
            ? `Piesa „${added.title}” era deja în SetlistMaster. Am păstrat-o pe cea existentă.`
            : `Piesa „${added.title}” (cu versuri extrase din PCO) a fost adăugată în SetlistMaster!`
        )
      }
    } catch (err: any) {
      setError(err?.message || 'Eroare la extragerea piesei din PCO.')
    } finally {
      setImportingCatalogId(null)
    }
  }

  const loadPlans = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await fetchPcoPlans()
      setPlansData(data.serviceTypes, data.plans)
      if (data.plans.length > 0) {
        // Another one may have been chosen while the list was on its way
        const chosen = usePcoStore.getState().currentPlanId
        const alreadyValid = data.plans.some((p) => p.id === chosen)
        if (!alreadyValid) {
          setCurrentPlan(data.plans[0].id)
        }
      }
    } catch (err: any) {
      setError(messageOf(err))
    } finally {
      setLoading(false)
    }
  }

  const loadPlanDetails = async (serviceTypeId: string, planId: string) => {
    try {
      setLoading(true)
      setError(null)
      const data = await fetchPlanDetails(serviceTypeId, planId)
      setCurrentPlanData(data.items, data.teams, data.planNotes)
    } catch (err: any) {
      setError(messageOf(err))
    } finally {
      setLoading(false)
    }
  }

  const handleConnectCustom = async () => {
    if (!tempId.trim() || !tempSecret.trim()) return
    setCredentials(tempId.trim(), tempSecret.trim())
    setShowCustomForm(false)
    // Also for the same keys once more
    setAttempt((n) => n + 1)
  }

  const handleServerKeys = () => {
    dropKeys()
    setTempId('')
    setTempSecret('')
    setShowCustomForm(false)
    setAttempt((n) => n + 1)
  }

  const close = () => {
    planImport.stop()
    onOpenChange(false)
  }

  const handleImport = async () => {
    if (currentPlan && (await planImport.open(planInfo(currentPlan)))) close()
  }

  // Handoff song BPM + Meter straight into Click Generator
  const handleOpenInClick = (item: PcoItem) => {
    if (item.bpm) {
      updateConfig({ bpm: Math.max(20, Math.min(300, item.bpm)) })
    }
    const parsed = parseMeter(item.meter)
    if (parsed) {
      setNumerator(parsed.num)
      updateConfig({ denominator: parsed.den })
    }
    onOpenChange(false)
    setClickModalOpen(true)
  }

  // Audition song Key instantly via Tone.js Sound Palette
  const handleAuditionKey = async (item: PcoItem) => {
    if (!item.songKey) return
    setAuditioningId(item.id)
    await auditionChordText(item.songKey, 4)
    setTimeout(() => setAuditioningId(null), 1000)
  }

  // AI Transition Analysis for the real PCO Sunday plan
  const handleAnalyzeTransitions = async () => {
    if (songItems.length === 0) return
    setIsAnalyzingAi(true)
    setAiAnalysis(null)
    try {
      const songListText = songItems
        .map(
          (s, idx) =>
            `${idx + 1}. "${s.title}" — Gamă: ${s.songKey || 'necunoscută'}, Tempo: ${
              s.bpm ? `${s.bpm} BPM` : 'nespecificat'
            }${s.meter ? `, Măsură: ${s.meter}` : ''}`
        )
        .join('\n')

      const confirmedTeam = currentPlanTeams
        .filter((m) => m.status === 'confirmed')
        .map((m) => `${m.role} (${m.name})`)
        .slice(0, 10)
        .join(', ')

      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'creative',
          modelKey: 'fast',
          context: {
            setlistName: currentPlan ? `${currentPlan.dates} — ${currentPlan.title}` : 'Plan PCO',
            setlistSongs: songItems.map((s) => `${s.title} (${s.songKey || '?'})`),
          },
          messages: [
            {
              role: 'user',
              content: `Analizează acest plan real din Planning Center și propune tranziții muzicale scurte și practice între fiecare 2 piese consecutive (acorduri de legătură/modulații, pad-uri, schimbări de tempo/dinamică):\n\n${songListText}\n\nEchipa confirmată: ${confirmedTeam || 'standard'}.`,
            },
          ],
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Eroare AI')
      setAiAnalysis(data.reply)
    } catch (err: any) {
      setAiAnalysis(`Nu am putut genera analiza AI: ${err?.message || 'eroare'}`)
    } finally {
      setIsAnalyzingAi(false)
    }
  }

  // Group teams for sidebar
  const teamsGrouped = useMemo(() => {
    return currentPlanTeams.reduce((acc, member) => {
      if (!acc[member.teamName]) acc[member.teamName] = []
      acc[member.teamName].push(member)
      return acc
    }, {} as Record<string, typeof currentPlanTeams>)
  }, [currentPlanTeams])

  const confirmedCount = currentPlanTeams.filter((m) => m.status === 'confirmed').length
  const totalSeconds = currentPlanItems.reduce((acc, i) => acc + (i.lengthSeconds || 0), 0)
  const totalMins = Math.round(totalSeconds / 60)

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[95vw] w-[1240px] h-[92vh] p-0 bg-[#161513] text-[#F1EFEA] border border-[#32302B] rounded-2xl overflow-hidden flex flex-col shadow-2xl"
      >
        <DialogTitle className="sr-only">Integrare Planning Center Services</DialogTitle>

        {/* ==================== HEADER BAR ==================== */}
        <div className="h-14 bg-[#1D1B18] border-b border-[#2E2C27] flex items-center justify-between px-4 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <MusicianAvatar size="sm" className="w-8 h-8 ring-1 ring-[#9BB099]/70" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-[#FAF9F6] truncate">
                  {orgName || 'Planning Center Services'}
                </span>
                {isConnected && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3E463D]/30 border border-[#9BB099]/40 text-[#9BB099] text-[11px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#9BB099]" />
                    Live API
                  </span>
                )}
              </div>
            </div>

            {isConnected && plans.length > 0 && (
              <select
                aria-label="Program"
                value={currentPlanId || ''}
                onChange={(e) => setCurrentPlan(e.target.value)}
                className="ml-2 max-w-[280px] sm:max-w-[360px] h-9 px-3 rounded-xl bg-[#272521] border border-[#3C3933] text-xs font-bold text-[#FAF9F6] focus:outline-none focus:border-[#8BA5BE] truncate"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.isPast ? '[Trecut] ' : ''}
                    {p.dates} — {p.serviceTypeName}
                    {p.title && p.title !== p.serviceTypeName ? ` (${p.title})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isConnected && (
              <>
                <Button
                  onClick={loadPlans}
                  disabled={isLoading}
                  variant="ghost"
                  className="h-8 px-2.5 text-xs text-[#B8B4AA] hover:text-white hover:bg-[#2A2824] rounded-xl"
                  title="Reîncarcă planurile din PCO"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
                </Button>
                <Button
                  onClick={() => setShowCustomForm(true)}
                  variant="ghost"
                  className="hidden md:inline-flex h-8 px-2.5 text-xs text-[#9C988F] hover:text-white hover:bg-[#2A2824] rounded-xl"
                >
                  Alt cont PCO
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={close}
              className="w-11 h-11 flex items-center justify-center rounded-xl bg-[#282622] hover:bg-[#36332D] text-[#B8B4AA] hover:text-white transition-colors"
              title="Închide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ==================== AUTH FORM (if not connected or switching account) ==================== */}
        {access === 'failed' || access === 'disabled' || (access === 'checking' && !isConnected && !showCustomForm) ? (
          <div role="status" className="flex flex-1 flex-col items-center justify-center bg-[#181714] p-6">
            <p className="max-w-[44ch] text-center text-[16px] leading-relaxed text-[#F1EFEA]">
              {access === 'failed' ? error || t.checking : t[access]}
            </p>
            {access === 'failed' && (
              <Button
                onClick={() => setAttempt((n) => n + 1)}
                className="mt-5 h-11 rounded-xl bg-[#354659] px-5 text-[14px] font-bold text-white hover:bg-[#40556D]"
              >
                {t.retry}
              </Button>
            )}
          </div>
        ) : !isConnected ? (
          <div className="flex-1 flex items-center justify-center bg-[#181714] p-4">
            <div className="max-w-md w-full bg-[#201E1A] p-7 rounded-2xl border border-[#33302A] shadow-xl">
              <h2 className="text-xl font-extrabold mb-1.5 text-[#FAF9F6]">
                Conectare Planning Center API
              </h2>
              <p className="text-[#9E9A90] text-xs mb-5 leading-relaxed">
                Introduceți <code className="text-[#D9CCA8]">Application ID</code> și{' '}
                <code className="text-[#D9CCA8]">Secret</code> din Personal Access Tokens
                (Planning Center Developer).
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-[12px] font-bold text-[#B8B4AA] uppercase tracking-wider">
                    Application ID
                  </label>
                  <Input
                    value={tempId}
                    onChange={(e) => setTempId(e.target.value)}
                    className="mt-1 bg-[#161513] border-[#38352F] text-white focus:border-[#9BB099] rounded-xl h-10 text-xs font-mono"
                    placeholder="ex: ca01eeca..."
                  />
                </div>
                <div>
                  <label className="text-[12px] font-bold text-[#B8B4AA] uppercase tracking-wider">
                    Secret
                  </label>
                  <Input
                    type="password"
                    value={tempSecret}
                    onChange={(e) => setTempSecret(e.target.value)}
                    className="mt-1 bg-[#161513] border-[#38352F] text-white focus:border-[#9BB099] rounded-xl h-10 text-xs font-mono"
                    placeholder="ex: pco_pat_..."
                  />
                </div>

                {error && (
                  <div className="p-3 bg-red-950/50 border border-red-900/70 text-red-200 text-xs rounded-xl">
                    {error}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  {(serverConnected || hasServerKeys) && (
                    <Button
                      onClick={handleServerKeys}
                      variant="ghost"
                      className="flex-1 h-11 rounded-xl bg-[#2B2924] text-[#E6E3DC] hover:bg-[#38352F] text-xs font-bold"
                    >
                      {t.serverKeys}
                    </Button>
                  )}
                  <Button
                    onClick={handleConnectCustom}
                    disabled={!tempId.trim() || !tempSecret.trim()}
                    className="flex-1 bg-[#354659] hover:bg-[#40556D] text-white font-bold h-10 rounded-xl text-xs"
                  >
                    Conectează
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* ==================== LEFT SIDEBAR: REAL TEAMS ==================== */}
            <div className="w-full lg:w-72 max-h-48 lg:max-h-none bg-[#1B1A17] border-b lg:border-b-0 lg:border-r border-[#2D2B26] flex flex-col shrink-0 overflow-y-auto">
              {/* Role-Aware Mini Summary */}
              <div className="p-3.5 border-b border-[#2A2823] bg-[#211F1B]">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#D9CCA8] uppercase tracking-wider">
                    <RolePixelIcon role={userRole} className="w-4 h-4" />
                    {isMixerist ? 'Rezumat FOH / Canale' : 'Echipa Programată'}
                  </span>
                  <span className="text-[12px] font-mono font-bold text-[#9BB099]">
                    {confirmedCount}/{currentPlanTeams.length} OK
                  </span>
                </div>
                <p className="text-[12px] text-[#9E9A90] leading-snug">
                  {isMixerist
                    ? `${confirmedCount} membri confirmați — verifică instrumentele & vocile de mai jos pentru patch-list.`
                    : `${songItems.length} cântări • ~${totalMins} min durată totală`}
                </p>
              </div>

              <div className="p-3.5 space-y-5">
                {Object.keys(teamsGrouped).length === 0 ? (
                  <div className="text-xs text-[#7D7970] py-4 text-center">
                    Niciun membru programat încă pentru acest plan.
                  </div>
                ) : (
                  Object.entries(teamsGrouped).map(([teamName, members]) => {
                    const conf = members.filter((m) => m.status === 'confirmed').length
                    const pend = members.filter((m) => m.status !== 'confirmed').length
                    return (
                      <div key={teamName}>
                        <div className="flex items-center justify-between text-[#9E9A90] text-[11px] font-extrabold tracking-wider uppercase mb-2.5">
                          <span className="truncate">{teamName}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="flex items-center gap-0.5 text-[#9BB099]">
                              <CheckCircle2 className="w-3 h-3" /> {conf}
                            </span>
                            {pend > 0 && (
                              <span className="flex items-center gap-0.5 text-[#D9CCA8]">
                                <Circle className="w-3 h-3" /> {pend}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          {members.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-2.5 p-1.5 rounded-xl bg-[#22201C] border border-[#2D2B26]"
                            >
                              <div className="relative shrink-0">
                                {m.photoUrl ? (
                                  <img
                                    src={m.photoUrl}
                                    alt={m.name}
                                    className="w-7 h-7 rounded-full object-cover ring-1 ring-white/20"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-[#34322C] flex items-center justify-center text-[12px] font-bold text-[#E6E3DC]">
                                    {m.name.charAt(0)}
                                  </div>
                                )}
                                <span
                                  className={cn(
                                    'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#22201C]',
                                    m.status === 'confirmed'
                                      ? 'bg-[#73B566]'
                                      : m.status === 'declined'
                                      ? 'bg-[#B84A39]'
                                      : 'bg-[#D9CCA8]'
                                  )}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-[#F1EFEA] truncate">
                                  {m.name}
                                </div>
                                <div className="text-[11px] text-[#9E9A90] truncate">{m.role}</div>
                              </div>
                              {m.status === 'declined' && (
                                <XCircle className="w-3.5 h-3.5 text-[#A33E2F] shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* ==================== MAIN AREA: ORDER OF SERVICE + AI + IMPORT ==================== */}
            <div className="flex-1 flex flex-col bg-[#141311] overflow-hidden relative">
              {/* Top Action Bar */}
              <div className="min-h-12 px-4 py-2 border-b border-[#2A2823] bg-[#191815] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('order')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5',
                      activeMainTab === 'order'
                        ? 'bg-[#2B2924] text-[#FAF9F6]'
                        : 'text-[#9E9A90] hover:text-white'
                    )}
                  >
                    <Music className="w-3.5 h-3.5 text-[#8BA5BE]" />
                    Ordinea Serviciului ({currentPlanItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('notes')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5',
                      activeMainTab === 'notes'
                        ? 'bg-[#2B2924] text-[#FAF9F6]'
                        : 'text-[#9E9A90] hover:text-white'
                    )}
                  >
                    <FileText className="w-3.5 h-3.5 text-[#D9CCA8]" />
                    Note Plan ({currentPlanNotes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('catalog')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5',
                      activeMainTab === 'catalog'
                        ? 'bg-[#2B2924] text-[#FAF9F6]'
                        : 'text-[#9E9A90] hover:text-white'
                    )}
                  >
                    <Search className="w-3.5 h-3.5 text-[#9BB099]" />
                    Catalog PCO{catalogTotal ? ` (${catalogTotal})` : ''}
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={handleAnalyzeTransitions}
                    disabled={isAnalyzingAi || songItems.length === 0}
                    className="h-8 px-3 rounded-xl bg-[#2B2420] hover:bg-[#3A2F29] border border-[#354659]/45 text-[#FF9B85] text-xs font-bold flex items-center gap-1.5"
                  >
                    <Sparkles className={cn('w-3.5 h-3.5', isAnalyzingAi && 'animate-spin')} />
                    {isAnalyzingAi ? 'Analizez...' : 'Tranziții AI'}
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => {
                      setUploadTargetItem(songItems[0] || null)
                      setIsChordUploadOpen(true)
                    }}
                    disabled={!currentPlan}
                    className="h-8 px-3 rounded-xl bg-[#22272D] hover:bg-[#2A3038] border border-[#323A44] text-[#9BB4CC] text-xs font-bold flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Trimite Versuri PCO
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => void handleImport()}
                    disabled={!currentPlan}
                    // Not `disabled`, which would lose the focus; a second press does nothing anyway
                    aria-disabled={!!planImport.opening}
                    className="h-11 px-3.5 rounded-xl bg-[#354659] hover:bg-[#40556D] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5 text-[#D9CCA8]" />
                    {planImport.opening ? t.opening : t.bring}
                  </Button>
                </div>
              </div>

              {/* Status / Feedback Banners */}
              {(planImport.error || error) && (
                <div role="alert" className="mx-4 mt-3 p-3 rounded-xl bg-red-950/50 border border-red-900/70 text-red-200 text-xs">
                  {planImport.error || error}
                </div>
              )}

              {importedBanner && (
                <div className="mx-4 mt-3 p-3 rounded-xl bg-[#3E463D]/30 border border-[#9BB099]/50 text-[#D8ECD8] text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#9BB099]" />
                  {importedBanner}
                </div>
              )}

              {/* Collapsible AI Transitions Card */}
              {aiAnalysis && (
                <div className="mx-4 mt-3 p-4 rounded-2xl bg-[#201B18] border border-[#354659]/40 shadow-lg max-h-56 overflow-y-auto shrink-0">
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF9B85]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Ghid AI Tranziții — {currentPlan?.dates}
                    </span>
                    <button
                aria-label="Închide ghidul"
                      type="button"
                      onClick={() => setAiAnalysis(null)}
                      className="text-[#9E9A90] hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-xs text-[#E6E1D8] whitespace-pre-wrap leading-relaxed">
                    {aiAnalysis}
                  </div>
                </div>
              )}

              {/* Loading Overlay */}
              {isLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#141311]/70 backdrop-blur-xs">
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full border-2 border-[#9BB099] border-t-transparent animate-spin" />
                    <span className="text-xs font-semibold text-[#C4C0B6]">
                      Se încarcă datele live din Planning Center...
                    </span>
                  </div>
                </div>
              )}

              {/* Main Tab Content */}
              {activeMainTab === 'order' ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  {currentPlanItems.length === 0 && !isLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-[#8B877E] py-12">
                      <Music className="w-8 h-8 mb-2 opacity-40" />
                      <p className="text-sm font-bold text-[#C4C0B6]">
                        Acest plan nu are elemente încă.
                      </p>
                      <p className="text-xs mt-1">
                        Alege un alt plan din dropdown-ul de sus.
                      </p>
                    </div>
                  ) : (
                    currentPlanItems.map((item) => {
                      if (item.itemType === 'header') {
                        return (
                          <div
                            key={item.id}
                            className="mt-3 first:mt-0 px-3.5 py-2 rounded-xl bg-[#24221E] border border-[#34312B] text-[12px] font-extrabold uppercase tracking-widest text-[#D9CCA8]"
                          >
                            {item.title}
                          </div>
                        )
                      }

                      const isSong = item.itemType === 'song'

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            'group rounded-xl border px-3.5 py-2.5 transition-all',
                            isSong
                              ? 'bg-[#1C1B18] border-[#2E2C27] hover:border-[#49453D]'
                              : 'bg-[#171614] border-[#24231F]'
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 text-center font-mono text-[12px] text-[#8B877E] shrink-0">
                                {item.length}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={cn(
                                      'text-sm truncate',
                                      isSong
                                        ? 'font-extrabold text-[#FAF9F6]'
                                        : 'font-semibold text-[#C4C0B6]'
                                    )}
                                  >
                                    {item.title}
                                  </span>
                                  {item.chordChart && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#3E463D]/30 border border-[#9BB099]/40 text-[#9BB099] text-[11px] font-bold uppercase">
                                      Acorduri
                                    </span>
                                  )}
                                </div>
                                {(item.author || item.arrangementName || item.description) && (
                                  <div className="text-[12px] text-[#8F8B82] truncate mt-0.5">
                                    {[item.author, item.arrangementName, item.description]
                                      .filter(Boolean)
                                      .join(' • ')}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Song Musical Badges + Instant Studio Actions */}
                            {isSong && (
                              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                                {item.songKey && (
                                  <button
                                    type="button"
                                    onClick={() => handleAuditionKey(item)}
                                    title={`Ascultă tonalitatea ${item.songKey}`}
                                    className={cn(
                                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border transition-all active:scale-95',
                                      auditioningId === item.id
                                        ? 'bg-[#354659] border-[#8BA5BE] text-white'
                                        : 'bg-[#22272D] border-[#323A44] text-[#9BB4CC] hover:bg-[#2A3038]'
                                    )}
                                  >
                                    <Volume2 className="w-3 h-3" />
                                    {item.songKey}
                                  </button>
                                )}

                                {(item.bpm || item.meter) && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenInClick(item)}
                                    title="Deschide acest BPM & măsură direct în Generatorul de Click"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2A261B] hover:bg-[#3A3322] border border-[#5B4F30] text-[#D9CCA8] font-mono text-[12px] font-bold transition-all active:scale-95"
                                  >
                                    <Timer className="w-3 h-3" />
                                    {item.bpm ? `${item.bpm}` : ''}
                                    {item.bpm && item.meter ? ' • ' : ''}
                                    {item.meter || ''}
                                  </button>
                                )}

                                {hasBoard && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenItemInSmartChords(item)}
                                    title="Extrage versurile și deschide direct în Smart Acorduri"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#22272D] hover:bg-[#2A3038] border border-[#323A44] text-[#9BB4CC] text-[12px] font-bold transition-all active:scale-95"
                                  >
                                    <Wand2 className="w-3 h-3" />
                                    <span className="hidden xl:inline">Acorduri</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setUploadTargetItem(item)
                                    setIsChordUploadOpen(true)
                                  }}
                                  title="Trimite versuri/acorduri în format PCO ChordPro pentru această piesă"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#252420] hover:bg-[#33312B] border border-[#3C3932] text-[#C8C4BA] hover:text-white text-[12px] font-bold transition-all active:scale-95"
                                >
                                  <Upload className="w-3 h-3 text-[#9BB099]" />
                                  <span className="hidden xl:inline">Încarcă</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Item Notes (Band / Vocals / Sound FOH) */}
                          {item.notes && item.notes.length > 0 && (
                            <div className="mt-2 ml-13 flex flex-wrap gap-1.5">
                              {item.notes.map((n, idx) => {
                                const isFohNote = /sound|audio|foh|mixer|sunet|tech|prod/i.test(
                                  n.category
                                )
                                return (
                                  <div
                                    key={idx}
                                    className={cn(
                                      'px-2 py-0.5 rounded-lg text-[11px] border',
                                      isFohNote && isMixerist
                                        ? 'bg-[#354659]/25 border-[#8BA5BE] text-[#CBEBF4] font-bold'
                                        : 'bg-[#25231F] border-[#34312B] text-[#B8B4AA]'
                                    )}
                                  >
                                    <span className="font-bold text-[#E6C086]">{n.category}:</span>{' '}
                                    {n.content}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              ) : activeMainTab === 'notes' ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {currentPlanNotes.length === 0 ? (
                    <div className="text-center text-xs text-[#8B877E] py-12">
                      Nu există note generale atașate acestui plan în Planning Center.
                    </div>
                  ) : (
                    currentPlanNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3.5 rounded-xl bg-[#1D1C19] border border-[#2E2C27]"
                      >
                        <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#D9CCA8] mb-1">
                          {note.category}
                        </div>
                        <div className="text-xs text-[#E6E1D8] whitespace-pre-wrap leading-relaxed">
                          {note.content}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col overflow-hidden p-4 space-y-3">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B877E]" />
                      <input aria-label="Caută în catalogul bisericii"
                        autoFocus
                        value={catalogQuery}
                        onChange={(e) => setCatalogQuery(e.target.value)}
                        placeholder={`Caută orice piesă din catalogul bisericii (${catalogTotal || '300+'} piese)...`}
                        className="w-full h-10 pl-9 pr-4 rounded-xl bg-[#1E1D1A] border border-[#34322C] text-xs font-semibold text-[#FAF9F6] placeholder:text-[#8B877E] focus:outline-none focus:border-[#9BB099]"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                    {isLoadingCatalog ? (
                      <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#9BB099]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Se caută în catalogul Planning Center...
                      </div>
                    ) : catalogSongs.length === 0 ? (
                      <div className="text-center text-xs text-[#8B877E] py-12">
                        Nicio piesă găsită pentru „{catalogQuery}”.
                      </div>
                    ) : (
                      catalogSongs.map((s) => {
                        const busy = importingCatalogId === s.id
                        return (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#1C1B18] border border-[#2E2C27] hover:border-[#49453D] transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#FAF9F6] truncate">
                                {s.title}
                              </div>
                              {s.author && (
                                <div className="text-[12px] text-[#8F8B82] truncate">
                                  {s.author}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleImportCatalogSong(s, false)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#272621] hover:bg-[#35332C] border border-[#3E3C35] text-[#E6E3DC] text-[12px] font-bold transition-all active:scale-95"
                              >
                                {busy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3 text-[#9BB099]" />
                                )}
                                Extrage în Bibliotecă
                              </button>

                              {hasBoard && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleImportCatalogSong(s, true)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#22272D] hover:bg-[#2A3038] border border-[#323A44] text-[#9BB4CC] text-[12px] font-bold transition-all active:scale-95"
                                >
                                  <Wand2 className="w-3 h-3" />
                                  Smart Acorduri
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>

      <PcoChordUploadModal
        open={isChordUploadOpen}
        onOpenChange={setIsChordUploadOpen}
        initialPlanId={currentPlanId}
        initialItem={uploadTargetItem}
      />
    </Dialog>
  )
}
