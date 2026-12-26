'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuthStore } from '@/store/useAuthStore'
import { useWorkspaceStore, type HubTab } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useHubStore, type SharedAttachment } from '@/store/useHubStore'
import { getInitials } from '@/store/useProfileStore'
import { BrandMark } from '@/components/landing/LandingMotion'
import { CreateBoardModal } from '@/components/ui-custom/CreateBoardModal'
import { MessagesHub } from './MessagesHub'
import { StudioDaw } from '@/components/daw/StudioDaw'
import { playMetronomeTick } from '@/lib/landingSetlist'
import { cn } from '@/lib/utils'
import {
  LayoutGrid,
  FileText,
  Music,
  FileMusic,
  AlignLeft,
  MessageSquare,
  Sliders,
  Plus,
  Search,
  LogOut,
  ArrowUpRight,
  Trash2,
  Upload,
  Play,
  Square,
  Sparkles,
  Lock,
  Users,
  Check,
} from 'lucide-react'

const NAV_ITEMS: { id: HubTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string }[] = [
  { id: 'boards', label: 'Table', icon: LayoutGrid },
  { id: 'documents', label: 'Documente', icon: FileText },
  { id: 'audio', label: 'Audio & Stems', icon: Music },
  { id: 'scores', label: 'Partituri', icon: FileMusic },
  { id: 'lyrics', label: 'Versuri', icon: AlignLeft },
  { id: 'messages', label: 'Mesaje', icon: MessageSquare },
  { id: 'daw', label: 'OpenDAW', icon: Sliders, badge: 'VIP' },
]

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function StudioHub() {
  const { currentAccount, signOut, toggleVip } = useAuthStore()
  const {
    hubTab,
    setHubTab,
    openCanvas,
    openLanding,
    openAuthModal,
    setCurrentBoardId,
    setCurrentSetlistId,
    setCurrentSongId,
    setMode,
  } = useWorkspaceStore()
  const { boards, folders, songs, updateSong } = useLibraryStore()
  const {
    documents,
    audioAssets,
    scores,
    addDocument,
    removeDocument,
    addAudioAsset,
    removeAudioAsset,
    addScore,
    removeScore,
  } = useHubStore()

  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Documents local state
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id || '')
  const [newDocTitle, setNewDocTitle] = useState('')

  // Audio preview player
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null)
  const audioElRef = useRef<HTMLAudioElement | null>(null)
  const clickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const audioInputRef = useRef<HTMLInputElement | null>(null)

  // Scores local state
  const [selectedScoreId, setSelectedScoreId] = useState<string>(scores[0]?.id || '')
  const [newScoreTitle, setNewScoreTitle] = useState('')

  // Lyrics local state
  const [selectedLyricSongId, setSelectedLyricSongId] = useState<string>(songs[0]?.id || '')
  const [lyricFontSize, setLyricFontSize] = useState<'md' | 'lg'>('md')
  const [savedLyricToast, setSavedLyricToast] = useState(false)
  const savedToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const allSetlists = useMemo(
    () => folders.flatMap((f) => (f.setlists || []).map((sl) => ({ ...sl, folderName: f.name }))),
    [folders]
  )

  const stopAudioPreview = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause()
      audioElRef.current = null
    }
    if (clickTimerRef.current) {
      clearInterval(clickTimerRef.current)
      clickTimerRef.current = null
    }
    setPlayingAudioId(null)
  }, [])

  useEffect(() => {
    return () => {
      stopAudioPreview()
      if (savedToastTimerRef.current) {
        clearTimeout(savedToastTimerRef.current)
        savedToastTimerRef.current = null
      }
    }
  }, [stopAudioPreview])

  const toggleAudioPreview = (id: string, dataUrl?: string, bpm = 96) => {
    if (playingAudioId === id) {
      stopAudioPreview()
      return
    }
    stopAudioPreview()
    setPlayingAudioId(id)
    if (dataUrl) {
      const audio = new Audio(dataUrl)
      audioElRef.current = audio
      audio.play().catch(() => {})
      audio.onended = () => setPlayingAudioId(null)
    } else {
      // Gentle rhythmic preview for sample library items
      let step = 0
      playMetronomeTick(true)
      clickTimerRef.current = setInterval(() => {
        step = (step + 1) % 4
        playMetronomeTick(step === 0)
      }, Math.max(280, Math.round(60000 / bpm)))
    }
  }

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    addAudioAsset({
      title: file.name.replace(/\.[^/.]+$/, ''),
      kind: 'stem',
      bpm: 120,
      songKey: 'G',
      durationSec: 180,
      instrument: 'Audio',
      dataUrl: url,
    })
    e.target.value = ''
  }

  const handleOpenBoard = (boardId: string) => {
    stopAudioPreview()
    setMode('EDIT')
    setCurrentBoardId(boardId)
    openCanvas()
  }

  const handleOpenSetlist = (setlistId: string) => {
    stopAudioPreview()
    setMode('EDIT')
    setCurrentSetlistId(setlistId)
    openCanvas()
  }

  const handleOpenAttachment = (att: SharedAttachment) => {
    if (att.type === 'board') {
      const isBoard = boards.some((b) => b.id === att.refId)
      if (isBoard) handleOpenBoard(att.refId)
      else handleOpenSetlist(att.refId)
    } else if (att.type === 'audio') {
      setHubTab('audio')
    } else if (att.type === 'score') {
      setSelectedScoreId(att.refId)
      setHubTab('scores')
    } else if (att.type === 'lyrics') {
      setSelectedLyricSongId(att.refId)
      setHubTab('lyrics')
    } else if (att.type === 'document') {
      setSelectedDocId(att.refId)
      setHubTab('documents')
    }
  }

  const handleSignOut = async () => {
    stopAudioPreview()
    await signOut()
    openLanding()
  }

  const activeDoc = documents.find((d) => d.id === selectedDocId) || documents[0]
  const activeScore = scores.find((s) => s.id === selectedScoreId) || scores[0]
  const activeSong = songs.find((s) => s.id === selectedLyricSongId) || songs[0]

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return songs
    return songs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.lyrics || '').toLowerCase().includes(q)
    )
  }, [songs, searchQuery])

  return (
    <div className="sl-studio-reveal fixed inset-0 z-[48] bg-[#F5F4F0] text-[#1A1A18] flex flex-col lg:flex-row overflow-hidden">
      {/* Left Studio Navigation Rail */}
      <aside className="lg:w-[252px] lg:min-w-[252px] lg:max-w-[252px] shrink-0 overflow-hidden bg-[#1F1F1D] text-[#FAF9F6] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          {/* Brand Header */}
          <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
            <button
              type="button"
              onClick={openLanding}
              className="flex items-center gap-2.5 group"
            >
              <BrandMark tone="light" className="w-8 h-6" />
              <div className="text-left">
                <span className="block text-[14px] font-extrabold tracking-[-0.02em] leading-none text-[#FAF9F6]">
                  SetlistMaster
                </span>
                <span className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#8BA5BE] mt-1">
                  Studio Hub
                </span>
              </div>
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = hubTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    stopAudioPreview()
                    setHubTab(item.id)
                  }}
                  className={cn(
                    'shrink-0 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-bold transition-all',
                    active
                      ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                      : 'text-[#C8C5BA] hover:bg-white/[0.08] hover:text-[#FAF9F6]'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-[0.06em]',
                        active
                          ? 'bg-[#8E7334] text-[#FAF9F6]'
                          : 'bg-[#8E7334]/25 text-[#D9CCA8]'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Active Account Panel */}
        <div className="hidden lg:block p-4 border-t border-white/10">
          {currentAccount ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-[12px] text-[#FAF9F6] shrink-0"
                  style={{ backgroundColor: currentAccount.avatarColor }}
                >
                  {getInitials(currentAccount.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[12.5px] font-bold truncate text-[#FAF9F6]">
                      {currentAccount.name}
                    </p>
                    {currentAccount.isVip && (
                      <span className="px-1.5 py-0.5 rounded bg-[#8E7334]/25 text-[#D9CCA8] text-[9px] font-mono font-bold">
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-[#A5A29A] truncate">
                    {currentAccount.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openAuthModal('accounts')}
                  className="flex-1 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[#FAF9F6] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  Schimbă
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Deconectare"
                  className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-[#9E473E]/30 text-[#C8C5BA] hover:text-white transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="w-full h-9 rounded-lg bg-[#FAF9F6] text-[#1F1F1D] text-[12px] font-bold"
            >
              Autentificare
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto min-w-0">
        {hubTab === 'daw' ? (
          currentAccount?.isVip ? (
            <StudioDaw />
          ) : (
            <div className="h-full flex items-center justify-center p-6 sm:p-10">
              <div className="max-w-[520px] rounded-[28px] bg-[#1F1F1D] text-[#FAF9F6] p-8 sm:p-10 border border-white/10 text-center shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-[#8E7334]/20 text-[#D9CCA8] flex items-center justify-center mx-auto mb-5">
                  <Lock className="w-5 h-5" />
                </div>
                <span className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#D9CCA8]">
                  Funcție Premium · VIP
                </span>
                <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em]">
                  OpenDAW Studio
                </h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[#C8C5BA]">
                  Mixer multitrack complet în browser, track-uri Audio & MIDI, Stem
                  Import, Piano Roll, înregistrare microfon live, Master Bus și
                  export WAV — totul într-o singură consolă minimalistă.
                </p>
                <button
                  type="button"
                  onClick={() => toggleVip(true)}
                  className="mt-7 inline-flex items-center gap-2 h-12 px-7 rounded-full bg-[#D9CCA8] hover:bg-[#FAF9F6] text-[#1F1F1D] text-[13.5px] font-bold transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Activează previzualizarea VIP</span>
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="max-w-[1180px] mx-auto px-5 sm:px-9 py-7 sm:py-9">
            {/* TAB: BOARDS (TABLE) */}
            {hubTab === 'boards' && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#706E67]">
                      Workspace · Tablele tale
                    </span>
                    <h1 className="text-[clamp(1.8rem,3vw,2.5rem)] font-extrabold tracking-[-0.035em] mt-1">
                      Bine ai venit, {currentAccount?.name?.split(' ')[0] || 'Director'}
                    </h1>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCreateBoardOpen(true)}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[13px] font-bold transition-colors self-start sm:self-end"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tablă nouă</span>
                  </button>
                </div>

                {/* Rounded-Square Minimalist Board Previews Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {/* New Board Card */}
                  <button
                    type="button"
                    onClick={() => setIsCreateBoardOpen(true)}
                    className="group rounded-[26px] border-2 border-dashed border-[#DFDDD5] hover:border-[#1F1F1D] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6] aspect-[4/3] p-6 flex flex-col items-center justify-center text-center transition-all"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#ECE9E2] group-hover:bg-[#1F1F1D] text-[#1A1A18] group-hover:text-[#FAF9F6] flex items-center justify-center transition-colors mb-3">
                      <Plus className="w-5 h-5" />
                    </div>
                    <p className="text-[15px] font-extrabold text-[#1A1A18]">
                      Creează o tablă nouă
                    </p>
                    <p className="text-[12px] text-[#6C6961] mt-1">
                      Intri direct pe canvas-ul virtual
                    </p>
                  </button>

                  {/* Saved Custom Boards */}
                  {boards.map((board) => (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => handleOpenBoard(board.id)}
                      className="group rounded-[26px] border border-[#DFDDD5] hover:border-[#354659] bg-[#FAF9F6] aspect-[4/3] p-4 flex flex-col text-left transition-all shadow-[0_14px_34px_-26px_rgba(26,26,24,0.28)] hover:-translate-y-0.5"
                    >
                      {/* Minimalist Graphic Wireframe Preview */}
                      <div className="flex-1 rounded-[18px] bg-[#1F1F1D] p-4 relative overflow-hidden flex flex-col justify-between">
                        <div
                          className="absolute inset-0 opacity-[0.08]"
                          style={{
                            backgroundImage:
                              'radial-gradient(#FAF9F6 0.8px, transparent 0.8px)',
                            backgroundSize: '18px 18px',
                          }}
                        />
                        <div className="relative flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#354659] text-[#FAF9F6] font-mono text-[9px] font-bold">
                            TABLĂ
                          </span>
                          <span className="w-8 h-1.5 rounded-full bg-white/15" />
                        </div>
                        <div className="relative grid grid-cols-3 gap-2 my-auto">
                          <div className="h-9 rounded-lg bg-white/[0.08] border border-white/10" />
                          <div className="h-9 rounded-lg bg-[#354659]/45 border border-[#8BA5BE]/30" />
                          <div className="h-9 rounded-lg bg-[#8E7334]/25 border border-[#D9CCA8]/30" />
                        </div>
                        <div className="relative flex justify-end">
                          <span className="w-6 h-6 rounded-full bg-white/10 group-hover:bg-[#FAF9F6] text-[#FAF9F6] group-hover:text-[#1F1F1D] flex items-center justify-center transition-colors">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                      <div className="pt-3 px-1">
                        <p className="text-[15px] font-extrabold text-[#1A1A18] truncate">
                          {board.name}
                        </p>
                        <p className="text-[11.5px] text-[#6C6961] truncate mt-0.5">
                          {board.details || 'Tablă personalizată · Click pentru editare'}
                        </p>
                      </div>
                    </button>
                  ))}

                  {/* Saved Setlist Boards */}
                  {allSetlists.map((sl, idx) => {
                    const count = (sl.songIds || []).length
                    return (
                      <button
                        key={sl.id}
                        type="button"
                        onClick={() => handleOpenSetlist(sl.id)}
                        className="group rounded-[26px] border border-[#DFDDD5] hover:border-[#354659] bg-[#FAF9F6] aspect-[4/3] p-4 flex flex-col text-left transition-all shadow-[0_14px_34px_-26px_rgba(26,26,24,0.28)] hover:-translate-y-0.5"
                      >
                        <div
                          className={cn(
                            'flex-1 rounded-[18px] p-4 relative overflow-hidden flex flex-col justify-between',
                            idx % 2 === 0 ? 'bg-[#ECE9E2]' : 'bg-[#354659] text-[#FAF9F6]'
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase',
                                idx % 2 === 0
                                  ? 'bg-[#1F1F1D] text-[#FAF9F6]'
                                  : 'bg-white/15 text-[#FAF9F6]'
                              )}
                            >
                              {count} {count === 1 ? 'piesă' : 'piese'}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          </div>
                          <div className="space-y-1.5 my-auto">
                            <div
                              className={cn(
                                'h-5 rounded-md px-2 flex items-center justify-between text-[9px] font-mono',
                                idx % 2 === 0
                                  ? 'bg-white/80 text-[#1A1A18]'
                                  : 'bg-white/10 text-[#FAF9F6]'
                              )}
                            >
                              <span className="w-2/3 h-1.5 rounded bg-current opacity-30" />
                              <span className="font-bold">G</span>
                            </div>
                            <div
                              className={cn(
                                'h-5 rounded-md px-2 flex items-center justify-between text-[9px] font-mono',
                                idx % 2 === 0
                                  ? 'bg-white/80 text-[#1A1A18]'
                                  : 'bg-white/10 text-[#FAF9F6]'
                              )}
                            >
                              <span className="w-1/2 h-1.5 rounded bg-current opacity-30" />
                              <span className="font-bold">D</span>
                            </div>
                          </div>
                        </div>
                        <div className="pt-3 px-1">
                          <p className="text-[15px] font-extrabold text-[#1A1A18] truncate">
                            {sl.name}
                          </p>
                          <p className="text-[11.5px] text-[#6C6961] truncate mt-0.5">
                            {sl.details || sl.folderName}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* TAB: DOCUMENTS */}
            {hubTab === 'documents' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#706E67]">
                      Arhivă Studio
                    </span>
                    <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">
                      Documente & Notițe
                    </h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      placeholder="Titlu document nou..."
                      className="h-10 px-3.5 rounded-full bg-[#FAF9F6] border border-[#DFDDD5] text-[13px] focus:outline-none focus:border-[#354659]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const title = newDocTitle.trim() || 'Notițe repetiție'
                        const id = addDocument({
                          title,
                          category: 'Notițe',
                          content: 'Scrie aici notițele pentru echipă...',
                          author: currentAccount?.name || 'Director',
                        })
                        setSelectedDocId(id)
                        setNewDocTitle('')
                      }}
                      className="h-10 px-4 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12.5px] font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adaugă
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-4 space-y-2">
                    {documents.map((d) => (
                      <div
                        key={d.id}
                        className={cn(
                          'flex items-center justify-between gap-2 p-4 rounded-2xl border cursor-pointer transition-colors',
                          activeDoc?.id === d.id
                            ? 'bg-[#1F1F1D] border-[#1F1F1D] text-[#FAF9F6]'
                            : 'bg-[#FAF9F6] border-[#DFDDD5] hover:border-[#354659]'
                        )}
                        onClick={() => setSelectedDocId(d.id)}
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase opacity-65">
                            {d.category}
                          </span>
                          <p className="text-[13.5px] font-bold truncate">{d.title}</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeDocument(d.id)
                          }}
                          className="p-1.5 rounded-lg opacity-50 hover:opacity-100 hover:bg-white/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="lg:col-span-8 rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-6 sm:p-8 min-h-[380px]">
                    {activeDoc ? (
                      <>
                        <div className="flex items-center justify-between pb-4 border-b border-[#DFDDD5]">
                          <div>
                            <span className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#8E7334]">
                              {activeDoc.category} · {activeDoc.author}
                            </span>
                            <h2 className="text-[22px] font-extrabold tracking-[-0.02em] mt-1">
                              {activeDoc.title}
                            </h2>
                          </div>
                        </div>
                        <pre className="mt-5 whitespace-pre-wrap font-sans text-[14.5px] leading-[1.7] text-[#33322E]">
                          {activeDoc.content}
                        </pre>
                      </>
                    ) : (
                      <p className="text-[#706E67]">Selectează un document.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: AUDIO & STEMS */}
            {hubTab === 'audio' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#706E67]">
                      Bibliotecă Audio
                    </span>
                    <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">
                      Fișiere Audio & Stems
                    </h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      onChange={handleAudioUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      className="h-10 px-4 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12.5px] font-bold inline-flex items-center gap-2"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Importă audio / stem
                    </button>
                    <button
                      type="button"
                      onClick={() => setHubTab('daw')}
                      className="h-10 px-4 rounded-full bg-[#ECE9E2] hover:bg-[#D9CCA8] text-[#1A1A18] text-[12.5px] font-bold inline-flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      OpenDAW
                    </button>
                  </div>
                </div>

                <div className="rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] overflow-hidden divide-y divide-[#DFDDD5]">
                  {audioAssets.map((asset) => {
                    const playing = playingAudioId === asset.id
                    return (
                      <div
                        key={asset.id}
                        className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#F5F4F0] transition-colors"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              toggleAudioPreview(asset.id, asset.dataUrl, asset.bpm)
                            }
                            className={cn(
                              'w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors',
                              playing
                                ? 'bg-[#8E7334] text-[#FAF9F6]'
                                : 'bg-[#1F1F1D] text-[#FAF9F6] hover:bg-[#354659]'
                            )}
                          >
                            {playing ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-bold text-[#1A1A18] truncate">
                              {asset.title}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] font-mono text-[#706E67] mt-0.5">
                              <span className="uppercase">{asset.kind}</span>
                              <span>·</span>
                              <span>{asset.bpm} BPM</span>
                              <span>·</span>
                              <span>Key {asset.songKey}</span>
                              <span>·</span>
                              <span>{formatDuration(asset.durationSec)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setHubTab('daw')}
                            className="hidden sm:inline-flex px-3 py-1.5 rounded-full bg-[#ECE9E2] hover:bg-[#354659] hover:text-[#FAF9F6] text-[11.5px] font-bold transition-colors"
                          >
                            Deschide în DAW
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (playingAudioId === asset.id) stopAudioPreview()
                              if (asset.dataUrl?.startsWith('blob:')) {
                                URL.revokeObjectURL(asset.dataUrl)
                              }
                              removeAudioAsset(asset.id)
                            }}
                            className="p-2 rounded-full text-[#A5A29A] hover:text-[#9E473E]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* TAB: SCORES (PARTITURI) */}
            {hubTab === 'scores' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#706E67]">
                      ChordPro & Partituri
                    </span>
                    <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">
                      Partituri
                    </h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newScoreTitle}
                      onChange={(e) => setNewScoreTitle(e.target.value)}
                      placeholder="Titlu partitură..."
                      className="h-10 px-3.5 rounded-full bg-[#FAF9F6] border border-[#DFDDD5] text-[13px] focus:outline-none focus:border-[#354659]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const title = newScoreTitle.trim() || 'Partitură nouă'
                        const id = addScore({
                          title,
                          songKey: 'G',
                          bpm: 80,
                          meter: '4/4',
                          chordPro: `{title: ${title}}\n{key: G}\n\n[Verse]\n[G]Introduce acordurile [Em7]aici\n[C]Structură curată [D]pentru trupă`,
                        })
                        setSelectedScoreId(id)
                        setNewScoreTitle('')
                      }}
                      className="h-10 px-4 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12.5px] font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nou
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-4 space-y-2">
                    {scores.map((s) => (
                      <div
                        key={s.id}
                        onClick={() => setSelectedScoreId(s.id)}
                        className={cn(
                          'p-4 rounded-2xl border cursor-pointer flex items-center justify-between gap-2 transition-colors',
                          activeScore?.id === s.id
                            ? 'bg-[#354659] border-[#354659] text-[#FAF9F6]'
                            : 'bg-[#FAF9F6] border-[#DFDDD5] hover:border-[#354659]'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold truncate">{s.title}</p>
                          <p className="text-[11px] font-mono opacity-75 mt-0.5">
                            Key {s.songKey} · {s.bpm} BPM · {s.meter}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeScore(s.id)
                          }}
                          className="p-1.5 opacity-60 hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="lg:col-span-8 rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-6 sm:p-8 min-h-[380px]">
                    {activeScore ? (
                      <>
                        <div className="flex items-center justify-between pb-4 border-b border-[#DFDDD5]">
                          <div>
                            <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">
                              {activeScore.title}
                            </h2>
                            <p className="text-[12px] font-mono text-[#354659] mt-0.5">
                              Key {activeScore.songKey} · {activeScore.bpm} BPM ·{' '}
                              {activeScore.meter}
                            </p>
                          </div>
                        </div>
                        <pre className="mt-5 whitespace-pre-wrap font-mono text-[13.5px] leading-[1.85] text-[#1A1A18]">
                          {activeScore.chordPro}
                        </pre>
                      </>
                    ) : (
                      <p className="text-[#706E67]">Selectează o partitură.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: LYRICS (VERSURI) */}
            {hubTab === 'lyrics' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#706E67]">
                      Bibliotecă de versuri
                    </span>
                    <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">
                      Versuri
                    </h1>
                  </div>
                  <div className="relative w-full sm:w-[260px]">
                    <Search className="w-3.5 h-3.5 text-[#706E67] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Caută după titlu sau vers..."
                      className="w-full h-10 pl-9 pr-3.5 rounded-full bg-[#FAF9F6] border border-[#DFDDD5] text-[13px] focus:outline-none focus:border-[#354659]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-y-auto pr-1">
                    {filteredSongs.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedLyricSongId(s.id)}
                        className={cn(
                          'w-full p-4 rounded-2xl border text-left transition-colors',
                          activeSong?.id === s.id
                            ? 'bg-[#1F1F1D] border-[#1F1F1D] text-[#FAF9F6]'
                            : 'bg-[#FAF9F6] border-[#DFDDD5] hover:border-[#354659]'
                        )}
                      >
                        <p className="text-[14px] font-bold truncate">{s.title}</p>
                        <p className="text-[11px] font-mono opacity-70 mt-0.5">
                          Key {s.original_key || 'G'} · {s.tempo || '—'} BPM
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-8 rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-6 sm:p-8 flex flex-col min-h-[420px]">
                    {activeSong ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DFDDD5]">
                          <div>
                            <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">
                              {activeSong.title}
                            </h2>
                            <p className="text-[12px] font-mono text-[#706E67] mt-0.5">
                              Key {activeSong.original_key || 'G'} ·{' '}
                              {activeSong.tempo || '—'} BPM ·{' '}
                              {activeSong.theme || 'Repertoriu'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setLyricFontSize((sz) => (sz === 'md' ? 'lg' : 'md'))
                              }
                              className="px-3 py-1.5 rounded-full bg-[#ECE9E2] text-[11px] font-bold"
                            >
                              {lyricFontSize === 'md' ? 'A+' : 'A−'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentSongId(activeSong.id)
                                openCanvas()
                              }}
                              className="px-3.5 py-1.5 rounded-full bg-[#1F1F1D] text-[#FAF9F6] text-[11.5px] font-bold inline-flex items-center gap-1"
                            >
                              Pe tablă
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <textarea
                          value={activeSong.lyrics || ''}
                          onChange={(e) => {
                            updateSong(activeSong.id, { lyrics: e.target.value })
                            setSavedLyricToast(true)
                            if (savedToastTimerRef.current) {
                              clearTimeout(savedToastTimerRef.current)
                            }
                            savedToastTimerRef.current = setTimeout(() => {
                              setSavedLyricToast(false)
                            }, 1200)
                          }}
                          className={cn(
                            'flex-1 mt-5 w-full resize-none bg-transparent focus:outline-none leading-[1.85] text-[#1A1A18]',
                            lyricFontSize === 'lg' ? 'text-[18px]' : 'text-[15px]'
                          )}
                          placeholder="Adaugă versurile piesei..."
                        />

                        {savedLyricToast && (
                          <div className="pt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#3E463D]">
                            <Check className="w-3.5 h-3.5" />
                            Salvat automat local
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[#706E67]">Selectează o piesă.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: MESSAGES & GROUPS */}
            {hubTab === 'messages' && (
              <MessagesHub onOpenAttachment={handleOpenAttachment} />
            )}
          </div>
        )}
      </main>

      <CreateBoardModal
        open={isCreateBoardOpen}
        onOpenChange={setIsCreateBoardOpen}
        onCreated={() => openCanvas()}
      />
    </div>
  )
}
