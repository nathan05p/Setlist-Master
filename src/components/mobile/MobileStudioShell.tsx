'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ListMusic,
  Radio,
  Music2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Play,
  Pause,
  Search,
  Camera,
  Sparkles,
  Timer,
  Mic,
  Volume2,
  CalendarCheck2,
  LayoutGrid,
  Sun,
  Moon,
  ArrowDown,
  X,
  Check,
  User,
  PlaySquare,
} from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useYouTubeStore } from '@/store/useYouTubeStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePcoStore } from '@/store/usePcoStore'
import { useProfileStore } from '@/store/useProfileStore'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { SoundPaletteDrawer } from '@/components/audio/SoundPaletteDrawer'
import { ClickGeneratorModal } from '@/components/click/ClickGeneratorModal'
import { AudioStudioModal } from '@/components/audio/AudioStudioModal'
import { AiStudioPanel } from '@/components/ai/AiStudioPanel'
import { BrandMark } from '@/components/landing/LandingMotion'
import { formatChord, parseChord } from '@/lib/chordEngine'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { playMetronomeTick } from '@/lib/landingSetlist'
import { cn } from '@/lib/utils'

type MobileTab = 'setlist' | 'play' | 'songs' | 'tools'

const CHROMATIC_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

function transposeKeyName(baseKey: string, steps: number): string {
  const parsed = parseChord(baseKey)
  if (!parsed) return baseKey
  return CHROMATIC_KEYS[(parsed.rootIndex + steps + 120) % 12] + (parsed.quality || '')
}

interface MobileStudioShellProps {
  onSwitchToCanvas: () => void
}

export function MobileStudioShell({ onSwitchToCanvas }: MobileStudioShellProps) {
  const {
    showWelcome,
    currentSetlistId,
    setCurrentSetlistId,
    currentSongId,
    setCurrentSongId,
    isAiStudioOpen,
    setAiStudioOpen,
    isSoundPaletteOpen,
    setSoundPaletteOpen,
    isClickModalOpen,
    setClickModalOpen,
    isAudioStudioOpen,
    audioStudioTab,
    openAudioStudio,
    closeAudioStudio,
    liveTheme,
    setLiveTheme,
  } = useWorkspaceStore()

  const { songs, folders, addSong, addSongToSetlist } = useLibraryStore()
  const { orgName, serverConnected, appId, appSecret, plans, currentPlanItems } = usePcoStore()
  const { name: profileName } = useProfileStore()
  const { isOpen: isYouTubeOpen, activeVideo: activeYouTubeVideo, togglePlayer: toggleYouTubePlayer } =
    useYouTubeStore()
  const isPcoConnected = serverConnected || !!(appId && appSecret)

  const [activeTab, setActiveTab] = useState<MobileTab>('setlist')
  const [searchQuery, setSearchQuery] = useState('')
  const [transpose, setTranspose] = useState(0)
  const [fontScale, setFontScale] = useState(1)
  const [autoScroll, setAutoScroll] = useState(false)
  const [isClickPlaying, setIsClickPlaying] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isPcoOpen, setIsPcoOpen] = useState(false)
  const [isAddSongOpen, setIsAddSongOpen] = useState(false)

  // Quick add song state
  const [newTitle, setNewTitle] = useState('')
  const [newKey, setNewKey] = useState('G')
  const [newBpm, setNewBpm] = useState('76')
  const [newLyrics, setNewLyrics] = useState('')

  const playScrollRef = useRef<HTMLDivElement | null>(null)
  const beatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const allSetlists = useMemo(
    () => folders.flatMap((f) => (f.setlists || []).map((sl) => ({ ...sl, folderName: f.name }))),
    [folders]
  )

  const activeSetlist = useMemo(
    () => allSetlists.find((sl) => sl.id === currentSetlistId) || allSetlists[0] || null,
    [allSetlists, currentSetlistId]
  )

  const setlistSongs = useMemo(() => {
    if (!activeSetlist) return []
    return (activeSetlist.songIds || [])
      .map((id) => songs.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
  }, [activeSetlist, songs])

  const activeSongIndex = Math.max(
    0,
    setlistSongs.findIndex((s) => s.id === currentSongId)
  )
  const activeSong =
    songs.find((s) => s.id === currentSongId) || setlistSongs[0] || songs[0] || null

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return songs
    return songs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.original_key || '').toLowerCase().includes(q) ||
        (s.theme || '').toLowerCase().includes(q)
    )
  }, [songs, searchQuery])

  // Stop click & reset transpose when song changes
  useEffect(() => {
    setTranspose(0)
    setAutoScroll(false)
    setIsClickPlaying(false)
    setCurrentBeat(0)
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current)
      beatTimerRef.current = null
    }
  }, [activeSong?.id])

  // Metronome playback synced to active song BPM
  useEffect(() => {
    if (!isClickPlaying || !activeSong?.tempo) {
      if (beatTimerRef.current) {
        clearInterval(beatTimerRef.current)
        beatTimerRef.current = null
      }
      return
    }
    const beatsPerBar = parseInt((activeSong.time_signature || '4/4').split('/')[0], 10) || 4
    const intervalMs = Math.max(240, Math.round(60000 / activeSong.tempo))
    let step = 0
    setCurrentBeat(1)
    playMetronomeTick(true)
    beatTimerRef.current = setInterval(() => {
      step = (step + 1) % beatsPerBar
      setCurrentBeat(step + 1)
      playMetronomeTick(step === 0)
    }, intervalMs)
    return () => {
      if (beatTimerRef.current) {
        clearInterval(beatTimerRef.current)
        beatTimerRef.current = null
      }
    }
  }, [isClickPlaying, activeSong?.tempo, activeSong?.time_signature])

  // Gentle hands-free auto-scroll in Play mode
  useEffect(() => {
    if (!autoScroll || activeTab !== 'play') return
    const id = setInterval(() => {
      if (playScrollRef.current) {
        playScrollRef.current.scrollTop += 1
      }
    }, 55)
    return () => clearInterval(id)
  }, [autoScroll, activeTab])

  const openSongToPlay = (songId: string) => {
    setCurrentSongId(songId)
    setActiveTab('play')
  }

  const goPrevSong = () => {
    if (setlistSongs.length === 0) return
    const nextIdx = (activeSongIndex - 1 + setlistSongs.length) % setlistSongs.length
    setCurrentSongId(setlistSongs[nextIdx].id)
  }

  const goNextSong = () => {
    if (setlistSongs.length === 0) return
    const nextIdx = (activeSongIndex + 1) % setlistSongs.length
    setCurrentSongId(setlistSongs[nextIdx].id)
  }

  const handleCreateQuickSong = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    const bpmNum = parseInt(newBpm, 10)
    const id = addSong(
      {
        user_id: 'local',
        title: newTitle.trim(),
        original_key: newKey.trim() || 'G',
        tempo: Number.isFinite(bpmNum) && bpmNum >= 30 && bpmNum <= 240 ? bpmNum : null,
        time_signature: '4/4',
        lyrics: newLyrics.trim() || null,
        structure: null,
        has_track: false,
        track_url: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      activeSetlist?.id
    )
    setNewTitle('')
    setNewLyrics('')
    setIsAddSongOpen(false)
    setCurrentSongId(id)
    setActiveTab('play')
  }

  const isDarkStage = activeTab === 'play' && liveTheme === 'dark'
  const effectiveKey = activeSong ? transposeKeyName(activeSong.original_key || 'G', transpose) : 'G'
  const beatsTotal = activeSong
    ? parseInt((activeSong.time_signature || '4/4').split('/')[0], 10) || 4
    : 4

  const pcoSongCount = currentPlanItems.filter((it) => it.itemType === 'song').length

  return (
    <div
      className={cn(
        'fixed inset-0 z-30 flex flex-col overflow-hidden transition-colors duration-150',
        isDarkStage ? 'bg-[#2A2A2A] text-[#E6EBEF]' : 'bg-[#E6EBEF] text-[#2E3440]'
      )}
    >
      {/* Compact Single-Row Mobile Top Bar */}
      <header
        className={cn(
          'flex items-center justify-between gap-2 px-4 h-14 shrink-0 border-b transition-colors duration-150',
          isDarkStage
            ? 'bg-[#232425] border-[#8FB3C8]/18 text-[#E6EBEF]'
            : 'bg-[#F2F5F7] border-[#C9D3DC] text-[#2E3440]'
        )}
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <button
          type="button"
          onClick={showWelcome}
          className="flex items-center gap-2 min-w-0"
          title="Înapoi la pagina principală"
        >
          <BrandMark className="w-7 h-7" />
          <div className="min-w-0 text-left">
            <p className="text-[13px] font-extrabold tracking-tight leading-none truncate">
              {activeTab === 'setlist'
                ? activeSetlist?.name || 'Program'
                : activeTab === 'play'
                ? activeSong?.title || 'Mod Cântă'
                : activeTab === 'songs'
                ? 'Librărie piese'
                : 'Unelte Studio'}
            </p>
            <p
              className={cn(
                'text-[10px] font-medium mt-0.5 truncate',
                isDarkStage ? 'text-[#8FB3C8]' : 'text-[#505B69]'
              )}
            >
              {activeTab === 'play' && activeSong
                ? `Gama ${effectiveKey}${activeSong.tempo ? ` · ${activeSong.tempo} BPM` : ''}`
                : 'SetlistMaster · Mobil'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === 'play' && (
            <button
              type="button"
              onClick={toggleYouTubePlayer}
              aria-label="YouTube Player"
              className={cn(
                'relative w-9 h-9 rounded-xl flex items-center justify-center border transition-colors',
                isYouTubeOpen
                  ? 'bg-[#9E473E] border-[#9E473E] text-white'
                  : isDarkStage
                  ? 'bg-white/[0.08] border-white/[0.1] text-[#E6A39B]'
                  : 'bg-white border-[#C9D3DC] text-[#9E473E]'
              )}
            >
              <PlaySquare className="w-4 h-4" />
              {activeYouTubeVideo && !isYouTubeOpen && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#9E473E]" />
              )}
            </button>
          )}

          {activeTab === 'play' && (
            <button
              type="button"
              onClick={() => setLiveTheme(isDarkStage ? 'light' : 'dark')}
              aria-label="Schimbă tema scenă"
              className={cn(
                'w-9 h-9 rounded-xl flex items-center justify-center border transition-colors',
                isDarkStage
                  ? 'bg-white/[0.08] border-white/[0.1] text-[#8FB3C8]'
                  : 'bg-white border-[#C9D3DC] text-[#2E3440]'
              )}
            >
              {isDarkStage ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setAiStudioOpen(true)}
            aria-label="AI Foto & OCR"
            className={cn(
              'h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-bold border transition-colors',
              isDarkStage
                ? 'bg-[#3A5A5E] border-[#8FB3C8]/30 text-[#E6EBEF]'
                : 'bg-[#3A5A5E] border-[#3A5A5E] text-[#E6EBEF]'
            )}
          >
            <Camera className="w-3.5 h-3.5 text-[#8FB3C8]" />
            <span>AI</span>
          </button>

          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            aria-label={`Profil ${profileName}`}
            className="rounded-full p-0.5 shrink-0"
          >
            <MusicianAvatar size="sm" className="w-8 h-8 ring-2 ring-[#C9D3DC]" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content Area */}
      <main
        ref={playScrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 100px)' }}
      >
        {/* ==================== TAB 1: PROGRAM (SETLIST) ==================== */}
        {activeTab === 'setlist' && (
          <>
            {/* Setlist Switcher Pills */}
            {allSetlists.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4">
                {allSetlists.map((sl) => {
                  const active = sl.id === activeSetlist?.id
                  return (
                    <button
                      key={sl.id}
                      type="button"
                      onClick={() => setCurrentSetlistId(sl.id)}
                      className={cn(
                        'shrink-0 px-3.5 py-2 rounded-xl text-[12px] font-bold border transition-all',
                        active
                          ? 'bg-[#2E3440] border-[#2E3440] text-[#E6EBEF]'
                          : 'bg-[#F2F5F7] border-[#C9D3DC] text-[#505B69]'
                      )}
                    >
                      {sl.name}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Active Program Summary Header */}
            <div className="rounded-2xl bg-[#2A2A2A] text-[#E6EBEF] p-5 border border-[#8FB3C8]/18">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#8FB3C8]">Program activ</p>
                  <h2 className="text-[22px] font-extrabold tracking-tight leading-tight mt-0.5 truncate">
                    {activeSetlist?.name || 'Niciun program selectat'}
                  </h2>
                  {activeSetlist?.details && (
                    <p className="text-[12px] text-[#B5C6D1] mt-1">{activeSetlist.details}</p>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#3A5A5E] text-[#E6EBEF]">
                  {setlistSongs.length} {setlistSongs.length === 1 ? 'piesă' : 'piese'}
                </span>
              </div>

              {setlistSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() => openSongToPlay(setlistSongs[0].id)}
                  className="mt-4 w-full h-11 rounded-xl bg-[#3A5A5E] hover:bg-[#466B70] text-[#E6EBEF] text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  <Radio className="w-4 h-4 text-[#8FB3C8]" />
                  Începe programul (Mod Cântă)
                </button>
              )}
            </div>

            {/* Song Order Cards */}
            <div className="space-y-2.5">
              {setlistSongs.length === 0 ? (
                <div className="rounded-2xl bg-[#F2F5F7] border border-dashed border-[#C9D3DC] p-6 text-center space-y-3">
                  <p className="text-[13px] font-semibold text-[#505B69]">
                    Acest program nu are încă piese.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddSongOpen(true)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#3A5A5E] text-[#E6EBEF] text-[12px] font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    Adaugă prima piesă
                  </button>
                </div>
              ) : (
                setlistSongs.map((song, idx) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => openSongToPlay(song.id)}
                    className="w-full rounded-2xl bg-[#F2F5F7] active:bg-white border border-[#C9D3DC] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#E6EBEF] text-[#2E3440] font-mono text-[12px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] font-bold text-[#2E3440] leading-snug line-clamp-2">
                          {song.title}
                        </p>
                        <p className="text-[11px] text-[#505B69] mt-0.5">
                          {song.theme ? `${song.theme} · ` : ''}
                          {song.time_signature || '4/4'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-[20px] font-bold text-[#3A5A5E] leading-none">
                        {song.original_key || 'G'}
                      </span>
                      <span className="font-mono text-[11px] font-semibold px-2 py-1 rounded-lg bg-[#E6EBEF] text-[#2E3440] tabular-nums">
                        {song.tempo ? `${song.tempo}` : '—'}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Quick Mobile Shortcuts */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsAddSongOpen(true)}
                className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] text-[12px] font-bold active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-[#3A5A5E]" />
                Piesă nouă
              </button>
              <button
                type="button"
                onClick={() => setAiStudioOpen(true)}
                className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-[#2E3440] text-[#E6EBEF] text-[12px] font-bold active:scale-[0.98]"
              >
                <Camera className="w-4 h-4 text-[#8FB3C8]" />
                Scanează poză AI
              </button>
            </div>

            {/* Optional PCO Status Pill */}
            {isPcoConnected && (
              <button
                type="button"
                onClick={() => setIsPcoOpen(true)}
                className="w-full rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] px-4 py-3 flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CalendarCheck2 className="w-4 h-4 text-[#3A5A5E] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold text-[#2E3440] truncate">
                      Planning Center{orgName ? ` · ${orgName}` : ''}
                    </p>
                    <p className="text-[11px] text-[#505B69]">
                      {plans.length} planuri · {pcoSongCount} piese în planul curent
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#505B69] shrink-0" />
              </button>
            )}
          </>
        )}

        {/* ==================== TAB 2: CÂNTĂ (STAGE READER) ==================== */}
        {activeTab === 'play' && (
          <>
            {!activeSong ? (
              <div className="rounded-2xl p-6 text-center border border-dashed border-[#C9D3DC]">
                <p className="text-sm font-semibold">Selectează o piesă din Program sau Librărie.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Song Nav + Key / Transpose Bar */}
                <div
                  className={cn(
                    'rounded-2xl p-4 border space-y-3.5',
                    isDarkStage
                      ? 'bg-[#232425] border-[#8FB3C8]/18'
                      : 'bg-[#F2F5F7] border-[#C9D3DC]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={goPrevSong}
                      disabled={setlistSongs.length <= 1}
                      aria-label="Piesa anterioară"
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 disabled:opacity-35',
                        isDarkStage
                          ? 'bg-white/[0.06] border-white/[0.1] text-[#E6EBEF]'
                          : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                      )}
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <div className="min-w-0 text-center flex-1">
                      <h2
                        className={cn(
                          'text-[17px] font-extrabold tracking-tight leading-tight line-clamp-2',
                          isDarkStage ? 'text-[#E6EBEF]' : 'text-[#2E3440]'
                        )}
                      >
                        {activeSong.title}
                      </h2>
                      <p
                        className={cn(
                          'text-[11px] font-medium mt-0.5',
                          isDarkStage ? 'text-[#8FB3C8]' : 'text-[#505B69]'
                        )}
                      >
                        {setlistSongs.length > 0
                          ? `Piesa ${activeSongIndex + 1} din ${setlistSongs.length}`
                          : activeSong.theme || 'Piesă din librărie'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={goNextSong}
                      disabled={setlistSongs.length <= 1}
                      aria-label="Piesa următoare"
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 disabled:opacity-35',
                        isDarkStage
                          ? 'bg-white/[0.06] border-white/[0.1] text-[#E6EBEF]'
                          : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                      )}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Key Transpose + Click Control */}
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={cn(
                        'flex items-center gap-1 rounded-xl p-1 border',
                        isDarkStage
                          ? 'bg-white/[0.05] border-white/[0.1]'
                          : 'bg-[#E6EBEF] border-[#C9D3DC]'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setTranspose((t) => t - 1)}
                        aria-label="Coboară un semiton"
                        className={cn(
                          'w-9 h-9 rounded-lg flex items-center justify-center font-bold',
                          isDarkStage ? 'bg-white/[0.08] text-[#E6EBEF]' : 'bg-white text-[#2E3440]'
                        )}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <div className="px-2.5 text-center min-w-[54px]">
                        <span
                          className={cn(
                            'font-mono text-[20px] font-bold leading-none block',
                            isDarkStage ? 'text-[#8FB3C8]' : 'text-[#3A5A5E]'
                          )}
                        >
                          {effectiveKey}
                        </span>
                        {transpose !== 0 && (
                          <span
                            className={cn(
                              'text-[10px] font-mono font-bold block mt-0.5',
                              isDarkStage ? 'text-[#B5C6D1]' : 'text-[#505B69]'
                            )}
                          >
                            {transpose > 0 ? `+${transpose}` : transpose} st
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setTranspose((t) => t + 1)}
                        aria-label="Urcă un semiton"
                        className={cn(
                          'w-9 h-9 rounded-lg flex items-center justify-center font-bold',
                          isDarkStage ? 'bg-white/[0.08] text-[#E6EBEF]' : 'bg-white text-[#2E3440]'
                        )}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Built-in Tempo Click Button */}
                    <button
                      type="button"
                      disabled={!activeSong.tempo}
                      onClick={() => setIsClickPlaying((p) => !p)}
                      className={cn(
                        'flex-1 h-11 rounded-xl px-3 flex items-center justify-between gap-2 font-bold text-[12px] transition-all disabled:opacity-40',
                        isClickPlaying
                          ? 'bg-[#8FB3C8] text-[#2E3440]'
                          : isDarkStage
                          ? 'bg-[#3A5A5E] text-[#E6EBEF]'
                          : 'bg-[#2E3440] text-[#E6EBEF]'
                      )}
                    >
                      <span className="flex items-center gap-1.5 font-mono tabular-nums">
                        {isClickPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current" />
                        )}
                        {activeSong.tempo ? `${activeSong.tempo} BPM` : 'Fără BPM'}
                      </span>

                      {activeSong.tempo && (
                        <div className="flex items-center gap-1">
                          {Array.from({ length: Math.min(beatsTotal, 6) }).map((_, i) => (
                            <span
                              key={i}
                              className={cn(
                                'w-1.5 h-3.5 rounded-full transition-colors duration-75',
                                isClickPlaying && currentBeat === i + 1
                                  ? i === 0
                                    ? 'bg-[#2E3440]'
                                    : isDarkStage
                                    ? 'bg-[#2E3440]/75'
                                    : 'bg-white'
                                  : isClickPlaying
                                  ? 'bg-[#2E3440]/25'
                                  : 'bg-[#8FB3C8]/35'
                              )}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  </div>

                  {/* Reader Controls: Font Size & Auto-Scroll */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFontScale((s) => Math.max(0.85, s - 0.1))}
                        className={cn(
                          'h-8 px-2.5 rounded-lg text-[11px] font-bold border',
                          isDarkStage
                            ? 'bg-white/[0.08] border-white/[0.12] text-[#E6EBEF]'
                            : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                        )}
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontScale((s) => Math.min(1.45, s + 0.1))}
                        className={cn(
                          'h-8 px-2.5 rounded-lg text-[11px] font-bold border',
                          isDarkStage
                            ? 'bg-white/[0.08] border-white/[0.12] text-[#E6EBEF]'
                            : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                        )}
                      >
                        A+
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAutoScroll((a) => !a)}
                      className={cn(
                        'h-8 px-3 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5',
                        autoScroll
                          ? 'bg-[#3A5A5E] border-[#3A5A5E] text-[#E6EBEF]'
                          : isDarkStage
                          ? 'bg-white/[0.06] border-white/[0.1] text-[#E6EBEF]'
                          : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                      )}
                    >
                      <ArrowDown className={cn('w-3.5 h-3.5', autoScroll && 'animate-bounce')} />
                      Auto-Scroll
                    </button>
                  </div>
                </div>

                {/* Transposable Chord Progressions */}
                {activeSong.structure && activeSong.structure.length > 0 && (
                  <div className="space-y-2">
                    {activeSong.structure.map((sec) => {
                      const chords = (sec.progression || '')
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((c) => {
                          const p = parseChord(c)
                          return p ? formatChord(p, transpose, effectiveKey, 'letters') : c
                        })
                      if (chords.length === 0) return null
                      return (
                        <div
                          key={sec.id}
                          className={cn(
                            'rounded-2xl p-3.5 border',
                            isDarkStage
                              ? 'bg-[#232425] border-[#8FB3C8]/16'
                              : 'bg-[#F2F5F7] border-[#C9D3DC]'
                          )}
                        >
                          <p
                            className={cn(
                              'text-[11px] font-bold mb-2',
                              isDarkStage ? 'text-[#8FB3C8]' : 'text-[#505B69]'
                            )}
                          >
                            {sec.name}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {chords.map((ch, idx) => (
                              <button
                                key={`${sec.id}-${idx}`}
                                type="button"
                                onClick={() => {
                                  try {
                                    auditionChordText(ch)
                                  } catch {}
                                }}
                                className={cn(
                                  'px-3 py-1.5 rounded-xl font-mono text-[14px] font-bold border active:scale-95 transition-transform',
                                  isDarkStage
                                    ? 'bg-[#2E3440] border-[#8FB3C8]/30 text-[#8FB3C8]'
                                    : 'bg-white border-[#C9D3DC] text-[#3A5A5E]'
                                )}
                              >
                                {ch}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Large Legible Lyrics */}
                <div
                  className={cn(
                    'rounded-2xl p-5 border whitespace-pre-wrap leading-[1.7] font-medium',
                    isDarkStage
                      ? 'bg-[#232425] border-[#8FB3C8]/16 text-[#E6EBEF]'
                      : 'bg-white border-[#C9D3DC] text-[#2E3440]'
                  )}
                  style={{ fontSize: `${Math.round(16 * fontScale)}px` }}
                >
                  {activeSong.lyrics?.trim()
                    ? activeSong.lyrics
                    : 'Această piesă nu are încă versuri salvate. Folosește butonul AI cu poză pentru a le transcrie rapid.'}
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 3: PIESE (LIBRARY) ==================== */}
        {activeTab === 'songs' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#505B69] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Caută piesă, gamă, temă..."
                  className="w-full h-11 pl-10 pr-4 rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[13px] font-medium text-[#2E3440] placeholder:text-[#505B69]/70 outline-none focus:border-[#3A5A5E]"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsAddSongOpen(true)}
                aria-label="Adaugă piesă nouă"
                className="w-11 h-11 rounded-2xl bg-[#3A5A5E] text-[#E6EBEF] flex items-center justify-center shrink-0 active:scale-95"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {filteredSongs.map((song) => {
                const inActiveSetlist = (activeSetlist?.songIds || []).includes(song.id)
                return (
                  <div
                    key={song.id}
                    className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => openSongToPlay(song.id)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p className="text-[14px] font-bold text-[#2E3440] truncate">{song.title}</p>
                      <p className="text-[11px] text-[#505B69] mt-0.5 font-mono">
                        {song.original_key || 'G'}
                        {song.tempo ? ` · ${song.tempo} BPM` : ''}
                        {song.time_signature ? ` · ${song.time_signature}` : ''}
                      </p>
                    </button>

                    {activeSetlist && (
                      <button
                        type="button"
                        disabled={inActiveSetlist}
                        onClick={() => addSongToSetlist(activeSetlist.id, song.id)}
                        className={cn(
                          'h-9 px-3 rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1',
                          inActiveSetlist
                            ? 'bg-[#E6EBEF] text-[#3A5A5E]'
                            : 'bg-[#2E3440] text-[#E6EBEF] active:scale-95'
                        )}
                      >
                        {inActiveSetlist ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> În program
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" /> Adaugă
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: UNELTE (TOOLS) ==================== */}
        {activeTab === 'tools' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAiStudioOpen(true)}
                className="rounded-2xl bg-[#2E3440] text-[#E6EBEF] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#3A5A5E] flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[#8FB3C8]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">AI + Foto OCR</p>
                  <p className="text-[11px] text-[#B5C6D1] mt-1">Scanează program sau versuri</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setClickModalOpen(true)}
                className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6EBEF] flex items-center justify-center">
                  <Timer className="w-5 h-5 text-[#3A5A5E]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">Click / Metronom</p>
                  <p className="text-[11px] text-[#505B69] mt-1">Live + export WAV/MP4</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => openAudioStudio('record')}
                className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6EBEF] flex items-center justify-center">
                  <Mic className="w-5 h-5 text-[#3A5A5E]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">Înregistrare</p>
                  <p className="text-[11px] text-[#505B69] mt-1">Idei audio rapide</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSoundPaletteOpen(true)}
                className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6EBEF] flex items-center justify-center">
                  <Volume2 className="w-5 h-5 text-[#3A5A5E]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">Pian & Acorduri</p>
                  <p className="text-[11px] text-[#505B69] mt-1">Ascultă tonalitatea</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleYouTubePlayer()}
                className="rounded-2xl bg-[#FBF1EF] border border-[#DFB9B3] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#9E473E] flex items-center justify-center">
                  <PlaySquare className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight text-[#7D352E]">YouTube Player</p>
                  <p className="text-[11px] text-[#9E473E]/85 mt-1">
                    {activeYouTubeVideo ? 'Clip activ · deschide' : 'Caută și ascultă clipuri'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsPcoOpen(true)}
                className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6EBEF] flex items-center justify-center">
                  <CalendarCheck2 className="w-5 h-5 text-[#3A5A5E]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">Planning Center</p>
                  <p className="text-[11px] text-[#505B69] mt-1">
                    {isPcoConnected ? orgName || 'Conectat' : 'Sincronizează planuri'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                className="rounded-2xl bg-[#F2F5F7] border border-[#C9D3DC] text-[#2E3440] p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E6EBEF] flex items-center justify-center">
                  <User className="w-5 h-5 text-[#3A5A5E]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold leading-tight">Profil</p>
                  <p className="text-[11px] text-[#505B69] mt-1 truncate">{profileName}</p>
                </div>
              </button>
            </div>

            {/* Optional Escape Hatch to Full Desktop Canvas */}
            <button
              type="button"
              onClick={onSwitchToCanvas}
              className="w-full rounded-2xl bg-transparent border border-[#C9D3DC] hover:bg-[#F2F5F7] px-4 py-3.5 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <LayoutGrid className="w-4 h-4 text-[#3A5A5E]" />
                <div>
                  <p className="text-[13px] font-bold text-[#2E3440]">Deschide tabla completă</p>
                  <p className="text-[11px] text-[#505B69]">
                    Modul vizual avansat (pan/zoom, desen, straturi)
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#505B69]" />
            </button>
          </div>
        )}
      </main>

      {/* Thumb-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="Navigare mobilă"
        className={cn(
          'fixed bottom-0 inset-x-0 z-40 border-t px-2 pt-1.5 flex items-center justify-around transition-colors duration-150',
          isDarkStage
            ? 'bg-[#232425] border-[#8FB3C8]/20'
            : 'bg-[#F2F5F7] border-[#C9D3DC]'
        )}
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)' }}
      >
        {(
          [
            { id: 'setlist', label: 'Program', icon: ListMusic },
            { id: 'play', label: 'Cântă', icon: Radio },
            { id: 'songs', label: 'Piese', icon: Music2 },
            { id: 'tools', label: 'Unelte', icon: SlidersHorizontal },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-1 min-w-[68px] py-1.5 px-3 rounded-xl transition-colors',
                active
                  ? isDarkStage
                    ? 'text-[#8FB3C8] bg-[#3A5A5E]/35'
                    : 'text-[#3A5A5E] bg-[#E6EBEF]'
                  : isDarkStage
                  ? 'text-[#B5C6D1]/70'
                  : 'text-[#505B69]'
              )}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
              <span className="text-[10px] font-bold leading-none">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Quick Add Song Bottom Sheet */}
      {isAddSongOpen && (
        <div className="fixed inset-0 z-[70] bg-[#1A1C20]/60 backdrop-blur-sm flex items-end">
          <form
            onSubmit={handleCreateQuickSong}
            className="w-full rounded-t-[28px] bg-[#F2F5F7] text-[#2E3440] p-5 space-y-3 border-t border-[#C9D3DC]"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 20px)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold">Piesă nouă</h3>
              <button
                type="button"
                onClick={() => setIsAddSongOpen(false)}
                className="w-8 h-8 rounded-full bg-[#E6EBEF] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titlul piesei"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#C9D3DC] text-[14px] font-medium outline-none focus:border-[#3A5A5E]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Gama (ex: G)"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#C9D3DC] text-[14px] font-mono font-bold outline-none focus:border-[#3A5A5E]"
              />
              <input
                type="number"
                value={newBpm}
                onChange={(e) => setNewBpm(e.target.value)}
                placeholder="BPM (ex: 76)"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#C9D3DC] text-[14px] font-mono font-bold outline-none focus:border-[#3A5A5E]"
              />
            </div>

            <textarea
              value={newLyrics}
              onChange={(e) => setNewLyrics(e.target.value)}
              placeholder="Versuri (opțional — sau folosește AI + poză)"
              rows={4}
              className="w-full p-3.5 rounded-xl bg-white border border-[#C9D3DC] text-[13px] outline-none focus:border-[#3A5A5E] resize-none"
            />

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#3A5A5E] text-[#E6EBEF] text-[14px] font-bold active:scale-[0.98]"
            >
              Salvează piesa
            </button>
          </form>
        </div>
      )}

      {/* Shared Studio Modals & AI Panel */}
      <AiStudioPanel isOpen={isAiStudioOpen} onClose={() => setAiStudioOpen(false)} />
      <SoundPaletteDrawer
        isOpen={isSoundPaletteOpen}
        onClose={() => setSoundPaletteOpen(false)}
      />
      <ClickGeneratorModal
        isOpen={isClickModalOpen}
        onClose={() => setClickModalOpen(false)}
      />
      <AudioStudioModal
        isOpen={isAudioStudioOpen}
        onClose={closeAudioStudio}
        initialTab={audioStudioTab}
      />
      <ProfileHubModal
        open={isProfileOpen}
        onOpenChange={setIsProfileOpen}
        onOpenPcoDashboard={() => setIsPcoOpen(true)}
      />
      <PlanningCenterDashboard open={isPcoOpen} onOpenChange={setIsPcoOpen} />
    </div>
  )
}
