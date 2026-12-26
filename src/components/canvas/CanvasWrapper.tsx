'use client'

import React, { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { FormatSidebar } from '@/components/ui/format-sidebar'
import { SmartDock } from './SmartDock'
import { DawTransportDock } from './DawTransportDock'
import { CanvasSetlistWidget } from './CanvasSetlistWidget'
import { LyricBlockModal } from './LyricBlockModal'
import { DEFAULT_BOARD_SETLIST, useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { CanvasAudioOverlay } from '@/components/audio/CanvasAudioOverlay'
import { SoundPaletteDrawer } from '@/components/audio/SoundPaletteDrawer'
import { ClickGeneratorModal } from '@/components/click/ClickGeneratorModal'
import { AudioStudioModal } from '@/components/audio/AudioStudioModal'
import { AiStudioPanel } from '@/components/ai/AiStudioPanel'
import { SmartChordStudioModal } from '@/components/ui-custom/SmartChordStudioModal'
import { useYouTubeStore } from '@/store/useYouTubeStore'
import { cn } from '@/lib/utils'
import {
  Hand,
  MousePointer2,
  Maximize2,
  FileText,
  Music,
  StickyNote,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Sun,
  Moon,
  Play,
  Pause,
  LogOut,
  Sparkles,
  Keyboard,
  PlaySquare,
} from 'lucide-react'

const CanvasBoard = dynamic(() => import('./CanvasBoard'), {
  ssr: false,
})

export default function CanvasWrapper() {
  const {
    mode,
    setMode,
    currentSongId,
    setCurrentSongId,
    currentSetlistId,
    currentBoardId,
    liveTheme,
    setLiveTheme,
    liveAutoScroll,
    setLiveAutoScroll,
    liveScrollSpeed,
    setLiveScrollSpeed,
    isAiStudioOpen,
    setAiStudioOpen,
    isSoundPaletteOpen,
    setSoundPaletteOpen,
    isClickModalOpen,
    setClickModalOpen,
    isSmartChordsOpen,
    setSmartChordsOpen,
    isAudioStudioOpen,
    audioStudioTab,
    closeAudioStudio,
  } = useWorkspaceStore()
  const { isOpen: isYouTubeOpen, activeVideo: activeYouTubeVideo, togglePlayer: toggleYouTubePlayer } =
    useYouTubeStore()

  const { folders, songs, boards, updateSong } = useLibraryStore()
  const {
    layers,
    backgroundStyle,
    currentTool,
    setCurrentTool,
    stageScale,
    stagePosition,
    setStageConfig,
    resetView,
    addLayer,
    addLayers,
    boardKey,
    boardTranspose,
    boardDisplayFormat,
    setBoardMusicSettings,
    placingSetlist,
  } = useCanvasStore()

  const wrapperRef = useRef<HTMLDivElement>(null)
  const [isQuickImportOpen, setIsQuickImportOpen] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)

  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'
  const boardLayers = layers.filter((l) => l.song_id === activeBoardId)
  const boardSetlist = useBoardSetlistStore(
    (s) => s.byBoard[activeBoardId] || DEFAULT_BOARD_SETLIST
  )

  const currentSetlist =
    folders.flatMap((f) => f.setlists || []).find((sl) => sl.id === currentSetlistId) ||
    folders.flatMap((f) => f.setlists || []).find((sl) => sl.songIds?.includes(currentSongId || ''))

  const currentBoard = boards.find((b) => b.id === currentBoardId)
  const currentSong = songs.find((s) => s.id === currentSongId)
  const setlistSongs = (currentSetlist?.songIds || [])
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)

  const currentSongIndex = setlistSongs.findIndex((s) => s?.id === currentSongId)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode === 'LIVE') {
        setMode('EDIT')
      }
      if (mode === 'LIVE' && setlistSongs.length > 1) {
        if (e.key === 'ArrowRight') {
          const next = setlistSongs[(currentSongIndex + 1) % setlistSongs.length]
          if (next) setCurrentSongId(next.id)
        } else if (e.key === 'ArrowLeft') {
          const prev = setlistSongs[(currentSongIndex - 1 + setlistSongs.length) % setlistSongs.length]
          if (prev) setCurrentSongId(prev.id)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode, setMode, setlistSongs, currentSongIndex, setCurrentSongId])

  useEffect(() => {
    if (mode !== 'LIVE' || !liveAutoScroll) return
    let rafId: number
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000
      lastTime = now
      const { stagePosition: pos, setStageConfig: setCfg } = useCanvasStore.getState()
      const pxPerSec = 28 * liveScrollSpeed
      setCfg({
        position: {
          x: pos.x,
          y: pos.y - pxPerSec * dt,
        },
      })
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [mode, liveAutoScroll, liveScrollSpeed])

  useEffect(() => {
    const { setAutosaveStatus } = useWorkspaceStore.getState()
    setAutosaveStatus('saving')
    const t = setTimeout(() => setAutosaveStatus('saved'), 650)
    return () => clearTimeout(t)
  }, [layers])

  const isDarkCanvas =
    mode === 'LIVE'
      ? liveTheme === 'dark'
      : backgroundStyle === 'dark' || backgroundStyle === 'blueprint'

  const getBgClass = () => {
    if (mode === 'LIVE') {
      return liveTheme === 'dark' ? 'bg-[#161615]' : 'bg-[#F5F4F0]'
    }
    switch (backgroundStyle) {
      case 'dot-grid':
        return 'bg-[#F5F4F0]'
      case 'minimal':
        return 'bg-[#F9F8F5]'
      case 'dark':
        return 'bg-[#161615]'
      case 'blueprint':
        return 'bg-[#1B2229]'
      default:
        return 'bg-[#F5F4F0]'
    }
  }

  const handleQuickAddActiveSong = () => {
    if (currentSong && currentSong.lyrics) {
      const blocks = currentSong.lyrics
        .split(/\n\n+/)
        .map((b) => b.trim())
        .filter(Boolean)

      const startX = 120
      let curY = 80
      const created: any[] = [
        {
          id: `${Date.now()}-title`,
          song_id: activeBoardId,
          type: 'TEXT',
          content: {
            text: `${currentSong.title}${currentSong.original_key ? `  (${currentSong.original_key})` : ''}`,
            fontSize: 26,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            fontStyle: 'bold',
          },
          x: startX,
          y: curY,
          rotation: 0,
          z_index: 1,
          is_locked: false,
        },
      ]
      curY += 54
      blocks.forEach((b, idx) => {
        created.push({
          id: `${Date.now()}-b-${idx}`,
          song_id: activeBoardId,
          type: 'TEXT',
          content: {
            text: b,
            fontSize: 18,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            lineHeight: 1.6,
          },
          x: startX,
          y: curY,
          rotation: 0,
          z_index: idx + 2,
          is_locked: false,
        })
        curY += b.split('\n').length * 29 + 42
      })
      addLayers(created)
    } else {
      setIsQuickImportOpen(true)
    }
  }

  const handleQuickAddSticky = () => {
    addLayer({
      id: `${Date.now()}-note`,
      song_id: activeBoardId,
      type: 'NOTE',
      content: { text: 'Notiță pentru trupă:\nIntro piano solo 4 măsuri', fill: '#FBE68B' },
      x: 160,
      y: 120,
      width: 210,
      height: 160,
      rotation: -1.5,
      z_index: 1,
      is_locked: false,
    })
  }

  const handleQuickAddChordRow = () => {
    const sample = ['G', 'D/F#', 'Em7', 'Cadd9']
    const gid = Math.random().toString(36).substring(2, 8)
    addLayers(
      sample.map((ch, i) => ({
        id: `${Date.now()}-ch-${i}`,
        song_id: activeBoardId,
        type: 'CHORD',
        content: {
          chord: ch,
          fontSize: 24,
          fill: '#2E8FA8',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
        x: 160 + i * 92,
        y: 130,
        rotation: 0,
        z_index: 10 + i,
        is_locked: false,
        groupId: gid,
      }))
    )
  }

  const activeTranspose = currentSong ? currentSong.transpose_steps || 0 : boardTranspose
  const activeFormat = currentSong?.display_format || boardDisplayFormat
  const activeKey = currentSong?.original_key || boardKey

  const changeLiveTranspose = (delta: number) => {
    if (currentSong) {
      updateSong(currentSong.id, { transpose_steps: (currentSong.transpose_steps || 0) + delta })
    } else {
      setBoardMusicSettings({ boardTranspose: boardTranspose + delta })
    }
  }

  const changeLiveFormat = (fmt: 'letters' | 'nashville' | 'solfege') => {
    if (currentSong) {
      updateSong(currentSong.id, { display_format: fmt })
    } else {
      setBoardMusicSettings({ boardDisplayFormat: fmt })
    }
  }

  return (
    <div className="flex h-full w-full relative">
      {mode === 'LIVE' ? (
        /* ==================== ESPRESSO & SAGE LIVE STAGE MODE ==================== */
        <div
          id="exportable-board-area"
          ref={wrapperRef}
          className={cn('flex-1 relative overflow-hidden transition-colors duration-300', getBgClass())}
        >
          {liveTheme === 'dark' && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(164, 194, 165, 0.1) 0%, transparent 70%)',
              }}
            />
          )}

          <div className="absolute inset-0 z-10 pointer-events-auto">
            <CanvasBoard isDarkSurface={liveTheme === 'dark'} />
          </div>

          {/* Interactive Audio Player Cards (Fixed & Touch-Safe in LIVE Mode) */}
          <CanvasAudioOverlay isDarkSurface={liveTheme === 'dark'} />

          {boardLayers.length === 0 && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6 text-center">
              <div
                className={cn(
                  'max-w-md p-8 rounded-3xl border backdrop-blur-xl pointer-events-auto',
                  liveTheme === 'dark'
                    ? 'bg-[#262823]/90 border-[#3B3E36] text-[#F1F2EB]'
                    : 'bg-[#FAF9F6]/95 border-[#D8DAD3] text-[#2F312E] shadow-apple-card'
                )}
              >
                <Music className="w-10 h-10 text-[#E85A3C] mx-auto mb-3" />
                <h3 className="text-lg font-bold">Tabla este goală în Modul Live</h3>
                <p className="text-sm opacity-70 mt-1.5">
                  Întoarce-te în modul Edit pentru a adăuga versuri, acorduri sau notițe pe această tablă.
                </p>
                <button
                  onClick={() => setMode('EDIT')}
                  className="mt-5 px-5 py-2.5 rounded-2xl bg-[#E85A3C] hover:bg-[#D94D2F] text-white text-sm font-bold transition-all active:scale-95"
                >
                  Înapoi la Editare
                </button>
              </div>
            </div>
          )}

          {/* Top Floating Stage HUD */}
          <div className="fixed top-5 left-5 right-5 z-50 flex items-center justify-between gap-3 pointer-events-none">
            <div
              className={cn(
                'pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-2xl border backdrop-blur-2xl shadow-xl',
                liveTheme === 'dark'
                  ? 'bg-[#262823]/90 border-[#3B3E36] text-[#F1F2EB]'
                  : 'bg-[#FAF9F6]/92 border-[#D8DAD3] text-[#2F312E]'
              )}
            >
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#F55D3E]/18 text-[#F55D3E] text-[10px] font-extrabold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F55D3E] animate-pulse" />
                LIVE
              </span>

              <div className="h-4 w-px bg-current opacity-15" />

              <div className="flex flex-col">
                <span className="text-xs font-bold leading-tight">
                  {currentBoard?.name || currentSetlist?.name || currentSong?.title || 'SetlistMaster'}
                </span>
                {currentSong && (
                  <span className="text-[11px] opacity-70 font-medium flex items-center gap-1.5">
                    <span>{currentSong.title}</span>
                    {activeKey && (
                      <span className="font-mono text-[#76BED0] font-bold">
                        • {activeKey}
                        {activeTranspose !== 0 && ` (${activeTranspose > 0 ? `+${activeTranspose}` : activeTranspose})`}
                      </span>
                    )}
                    {currentSong.tempo && <span className="text-[#F7CB15]">• {currentSong.tempo} BPM</span>}
                  </span>
                )}
              </div>

              {setlistSongs.length > 1 && (
                <div className="flex items-center gap-1 ml-2 pl-2 border-l border-current/15">
                  <button
                    onClick={() => {
                      const prev =
                        setlistSongs[(currentSongIndex - 1 + setlistSongs.length) % setlistSongs.length]
                      if (prev) setCurrentSongId(prev.id)
                    }}
                    className="p-1.5 rounded-xl hover:bg-current/10 transition-colors"
                    title="Piesa anterioară (←)"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-mono font-bold opacity-75 px-1">
                    {Math.max(1, currentSongIndex + 1)}/{setlistSongs.length}
                  </span>
                  <button
                    onClick={() => {
                      const next = setlistSongs[(currentSongIndex + 1) % setlistSongs.length]
                      if (next) setCurrentSongId(next.id)
                    }}
                    className="p-1.5 rounded-xl hover:bg-current/10 transition-colors"
                    title="Piesa următoare (→)"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Center: Quick Stage Transpose & Format */}
            <div
              className={cn(
                'pointer-events-auto hidden md:flex items-center gap-2 px-3 py-1.5 rounded-2xl border backdrop-blur-2xl shadow-xl',
                liveTheme === 'dark'
                  ? 'bg-[#262823]/90 border-[#3B3E36] text-[#F1F2EB]'
                  : 'bg-[#FAF9F6]/92 border-[#D8DAD3] text-[#2F312E]'
              )}
            >
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-55 mr-1">Transp.</span>
                <button
                  onClick={() => changeLiveTranspose(-1)}
                  className="p-1 rounded-lg hover:bg-current/10 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center font-mono text-xs font-bold">
                  {activeTranspose > 0 ? `+${activeTranspose}` : activeTranspose}
                </span>
                <button
                  onClick={() => changeLiveTranspose(1)}
                  className="p-1 rounded-lg hover:bg-current/10 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="h-4 w-px bg-current opacity-15" />

              <div className="flex items-center gap-0.5">
                {(['letters', 'nashville', 'solfege'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => changeLiveFormat(fmt)}
                    className={cn(
                      'px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all',
                      activeFormat === fmt
                        ? 'bg-[#2E8FA8] text-white shadow-sm'
                        : 'opacity-65 hover:opacity-100 hover:bg-current/10'
                    )}
                  >
                    {fmt === 'letters' ? 'Litere' : fmt === 'nashville' ? 'Nashville' : 'Solfegiu'}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: YouTube + Theme + Exit Live */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleYouTubePlayer}
                title="YouTube Player — Caută și ascultă clipul piesei"
                className={cn(
                  'relative p-2.5 rounded-2xl border backdrop-blur-2xl shadow-xl transition-all active:scale-95',
                  isYouTubeOpen
                    ? 'bg-[#9E473E] border-[#9E473E] text-white'
                    : liveTheme === 'dark'
                    ? 'bg-[#262823]/90 border-[#3B3E36] text-[#E6A39B] hover:bg-white/15'
                    : 'bg-[#FAF9F6]/92 border-[#D8DAD3] text-[#9E473E] hover:bg-[#F2E7E4]'
                )}
              >
                <PlaySquare className="w-4 h-4" />
                {activeYouTubeVideo && !isYouTubeOpen && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#9E473E] border border-white" />
                )}
              </button>

              <button
                onClick={() => setLiveTheme(liveTheme === 'dark' ? 'light' : 'dark')}
                title="Schimbă tema de scenă"
                className={cn(
                  'p-2.5 rounded-2xl border backdrop-blur-2xl shadow-xl transition-all active:scale-95',
                  liveTheme === 'dark'
                    ? 'bg-[#262823]/90 border-[#3B3E36] text-[#F7CB15] hover:bg-white/15'
                    : 'bg-[#FAF9F6]/92 border-[#D8DAD3] text-[#4A4A48] hover:bg-[#ECECE4]'
                )}
              >
                {liveTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setMode('EDIT')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E85A3C] hover:bg-[#D94D2F] text-white font-bold text-xs shadow-xl hover:scale-105 active:scale-95 transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>Ieși din Live</span>
                <kbd className="px-1.5 py-0.5 rounded-md bg-black/20 text-[10px] font-mono">ESC</kbd>
              </button>
            </div>
          </div>

          {/* Bottom Floating Stage Controls */}
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
            <div
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-full border backdrop-blur-2xl shadow-2xl',
                liveTheme === 'dark'
                  ? 'bg-[#262823]/92 border-[#3B3E36] text-[#F1F2EB]'
                  : 'bg-[#FAF9F6]/94 border-[#D8DAD3] text-[#2F312E]'
              )}
            >
              <button
                onClick={() => setLiveAutoScroll(!liveAutoScroll)}
                className={cn(
                  'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95',
                  liveAutoScroll
                    ? 'bg-[#566246] text-[#F1F2EB] shadow-sm'
                    : 'bg-current/10 hover:bg-current/15'
                )}
              >
                {liveAutoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>Auto-Scroll</span>
              </button>

              {liveAutoScroll && (
                <div className="flex items-center gap-1">
                  {[0.5, 1, 1.8].map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setLiveScrollSpeed(spd)}
                      className={cn(
                        'px-2 py-1 rounded-full text-[10px] font-mono font-bold transition-colors',
                        liveScrollSpeed === spd ? 'bg-[#E85A3C] text-white' : 'opacity-60 hover:opacity-100'
                      )}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              )}

              <div className="h-4 w-px bg-current opacity-15" />

              <button
                onClick={() => setStageConfig({ scale: stageScale - 0.12 })}
                className="p-1.5 rounded-full hover:bg-current/10 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={resetView}
                className="px-2 text-xs font-mono font-bold opacity-80 hover:opacity-100"
                title="Resetează vizualizarea"
              >
                {Math.round(stageScale * 100)}%
              </button>
              <button
                onClick={() => setStageConfig({ scale: stageScale + 0.12 })}
                className="p-1.5 rounded-full hover:bg-current/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== WARM STUDIO FUSION EDIT WORKSPACE ==================== */
        <div
          id="exportable-board-area"
          ref={wrapperRef}
          className={cn('flex-1 relative overflow-hidden transition-colors duration-300', getBgClass())}
        >
          {/* Warm Alabaster Dot Grid */}
          {backgroundStyle === 'dot-grid' && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(circle, rgba(26, 26, 24, 0.14) 1.15px, transparent 1.15px)',
                backgroundSize: `${28 * stageScale}px ${28 * stageScale}px`,
                backgroundPosition: `${stagePosition.x}px ${stagePosition.y}px`,
              }}
            />
          )}

          {/* Obsidian Studio Dark */}
          {backgroundStyle === 'dark' && (
            <>
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(circle, rgba(242, 241, 236, 0.12) 1.15px, transparent 1.15px)',
                  backgroundSize: `${28 * stageScale}px ${28 * stageScale}px`,
                  backgroundPosition: `${stagePosition.x}px ${stagePosition.y}px`,
                }}
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 50% 25%, rgba(255, 255, 255, 0.03) 0%, transparent 65%)',
                }}
              />
            </>
          )}

          {/* Studio Slate Blueprint */}
          {backgroundStyle === 'blueprint' && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(155, 180, 204, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(155, 180, 204, 0.1) 1px, transparent 1px)',
                backgroundSize: `${36 * stageScale}px ${36 * stageScale}px`,
                backgroundPosition: `${stagePosition.x}px ${stagePosition.y}px`,
              }}
            />
          )}

          <div className="absolute inset-0 pointer-events-auto">
            <CanvasBoard />
          </div>

          {/* Interactive Audio Player Cards on Canvas */}
          <CanvasAudioOverlay isDarkSurface={isDarkCanvas} />

          {/* DAW-Style Floating Transport Bar (1-Click Metronome, BPM, Tap, Meter, Key & Setlist Toggle) */}
          <DawTransportDock
            boardId={activeBoardId}
            isDarkSurface={isDarkCanvas}
            containerRef={wrapperRef}
          />

          {/* Flexible Draggable Smart Setlist Order Widget */}
          <CanvasSetlistWidget
            boardId={activeBoardId}
            isDarkSurface={isDarkCanvas}
            containerRef={wrapperRef}
          />

          {/* Warm Empty Board Onboarding Overlay */}
          {boardLayers.length === 0 &&
            !(boardSetlist.visible && boardSetlist.items.length > 0) &&
            !placingSetlist && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none px-6 pb-20">
              <div
                className={cn(
                  'pointer-events-auto max-w-lg w-full rounded-[28px] p-7 border backdrop-blur-xl transition-all animate-dock-pop',
                  isDarkCanvas
                    ? 'bg-[#1C1C1A]/90 border-[#2E2E2B] text-[#F2F1EC] shadow-2xl'
                    : 'bg-[#FDFCFA]/92 border-[#E2E0D8] text-[#1A1A18] shadow-apple-card'
                )}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#1F1F1D] text-[#FAF9F6] flex items-center justify-center shadow-glow-accent">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold tracking-tight">
                      {currentBoard?.name || currentSetlist?.name || 'Tabla ta este pregătită'}
                    </h3>
                    <p className={cn('text-xs', isDarkCanvas ? 'text-[#9C9A91]' : 'text-[#706E67]')}>
                      Alege de unde vrei să începi sau trage o piesă din stânga / din Setlist direct aici.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    onClick={handleQuickAddActiveSong}
                    className={cn(
                      'group flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
                      isDarkCanvas
                        ? 'bg-white/5 border-[#2E2E2B] hover:border-white/30 hover:bg-white/10'
                        : 'bg-[#F5F4F0] border-[#DFDDD5] hover:border-[#1F1F1D]/40 hover:bg-[#EFECE6]'
                    )}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#ECE9E2] text-[#1F1F1D] flex items-center justify-center group-hover:scale-110 transition-transform">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">
                        {currentSong ? 'Adaugă versuri' : 'Importă versuri'}
                      </p>
                      <p className="text-[10px] opacity-65 mt-0.5 line-clamp-1">
                        {currentSong ? currentSong.title : 'Împărțit pe secțiuni'}
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={handleQuickAddChordRow}
                    className={cn(
                      'group flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
                      isDarkCanvas
                        ? 'bg-white/5 border-[#2E2E2B] hover:border-[#9BB4CC]/50 hover:bg-[#9BB4CC]/10'
                        : 'bg-[#F5F4F0] border-[#DFDDD5] hover:border-[#354659]/40 hover:bg-[#EFF1F4]'
                    )}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#EFF1F4] text-[#354659] flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Music className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">Progresie acorduri</p>
                      <p className="text-[10px] opacity-65 mt-0.5">G • D/F# • Em7 • Cadd9</p>
                    </div>
                  </button>

                  <button
                    onClick={handleQuickAddSticky}
                    className={cn(
                      'group flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
                      isDarkCanvas
                        ? 'bg-white/5 border-[#2E2E2B] hover:border-white/30 hover:bg-white/10'
                        : 'bg-[#F5F4F0] border-[#DFDDD5] hover:border-[#8E7334]/45 hover:bg-[#F4F0E5]'
                    )}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#F4F0E5] text-[#7D6630] flex items-center justify-center group-hover:scale-110 transition-transform">
                      <StickyNote className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">Notiță rapidă</p>
                      <p className="text-[10px] opacity-65 mt-0.5">Cue-uri pentru echipă</p>
                    </div>
                  </button>
                </div>

                {/* Opt-in Structured Setlist Placement Banner (only when a setlist has songs) */}
                {(() => {
                  const candidateSongs =
                    boardSetlist.items.length > 0
                      ? boardSetlist.items.map((it) => {
                          const lib = it.librarySongId
                            ? songs.find((s) => s.id === it.librarySongId)
                            : songs.find(
                                (s) =>
                                  s.title.trim().toLowerCase() === it.title.trim().toLowerCase()
                              )
                          return {
                            id: it.id,
                            title: it.title,
                            songKey: it.songKey || lib?.original_key,
                            bpm: it.bpm ?? lib?.tempo ?? null,
                            meter: it.meter || lib?.time_signature || '4/4',
                            lyrics: it.lyrics || lib?.lyrics || undefined,
                            chordChart: it.chordChart || undefined,
                            structure: it.structure ?? lib?.structure ?? null,
                            note: it.note,
                            pcoSongId: it.pcoSongId,
                            librarySongId: lib?.id || it.librarySongId,
                            boardId: activeBoardId,
                            itemId: it.id,
                          }
                        })
                      : setlistSongs
                          .filter((s): s is NonNullable<typeof s> => Boolean(s))
                          .map((s) => ({
                            id: s.id,
                            librarySongId: s.id,
                            title: s.title,
                            songKey: s.original_key,
                            bpm: s.tempo,
                            meter: s.time_signature || '4/4',
                            lyrics: s.lyrics,
                            structure: s.structure,
                          }))

                  if (candidateSongs.length === 0) return null
                  const setlistLabel =
                    boardSetlist.sourceLabel || currentSetlist?.name || 'Setlist activ'

                  return (
                    <button
                      type="button"
                      onClick={() => {
                        useCanvasStore.getState().setPlacingSetlist({
                          setlistName: setlistLabel,
                          songs: candidateSongs,
                          direction: 'horizontal',
                          includeFrames: true,
                          includeConnectors: true,
                        })
                      }}
                      className={cn(
                        'mt-3 w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99]',
                        isDarkCanvas
                          ? 'bg-[#262A30] hover:bg-[#2F353D] border-[#8BA5BE]/35 text-[#FAF9F6]'
                          : 'bg-[#1F1F1D] hover:bg-[#354659] border-[#1F1F1D] text-[#FAF9F6] shadow-sm'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-white/12 text-[#D9CCA8] flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            Add Setlist Songs on Studio
                          </p>
                          <p className="text-[10.5px] text-[#C8C5BA] truncate">
                            {setlistLabel} • {candidateSongs.length}{' '}
                            {candidateSongs.length === 1 ? 'piesă' : 'piese'} (alegi direcția și poziția)
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-[#D9CCA8] text-[#141413] text-[10px] font-extrabold shrink-0">
                        Plasează →
                      </span>
                    </button>
                  )
                })()}

                <div
                  className={cn(
                    'mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold',
                    isDarkCanvas ? 'border-white/10 text-[#A4A8A0]' : 'border-[#D8DAD3] text-[#747A74]'
                  )}
                >
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-current/10 font-mono mr-1">Space</kbd>
                    Mută tabla liber
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-current/10 font-mono mr-1">Dublu-click</kbd>
                    Editează orice vers
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 rounded bg-current/10 font-mono mr-1">Ctrl+Scroll</kbd>
                    Zoom
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Layer 2: Draggable, Auto-Morphing SmartDock */}
          <SmartDock containerRef={wrapperRef} />

          {/* Bottom-Right Compact View / Shortcut Helper Pill */}
          <div
            className="absolute right-5 z-30 flex items-center gap-1.5 pointer-events-auto"
            style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {showShortcuts && (
              <div
                className={cn(
                  'absolute bottom-full right-0 mb-3 w-64 p-4 rounded-2xl border backdrop-blur-2xl shadow-xl animate-dock-pop text-xs space-y-2',
                  isDarkCanvas
                    ? 'bg-[#262823]/95 border-[#3B3E36] text-[#F1F2EB]'
                    : 'bg-[#FAF9F6]/96 border-[#D8DAD3] text-[#2F312E]'
                )}
              >
                <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-60 mb-2">
                  Scurtături Tastatură
                </p>
                {[
                  ['V', 'Selectează elemente'],
                  ['H / Space', 'Mod Vizualizare (Mută tabla)'],
                  ['P / M / E', 'Creion / Marker / Radieră'],
                  ['C', 'Ștampilă acord'],
                  ['Ctrl + Z / Y', 'Undo / Redo'],
                  ['Ctrl + D', 'Duplică selecția'],
                  ['Ctrl + 0', 'Resetează zoom 100%'],
                  ['Del / Backspace', 'Șterge selecția'],
                ].map(([k, desc]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="opacity-80">{desc}</span>
                    <kbd className="px-1.5 py-0.5 rounded-md bg-current/10 font-mono text-[10px] font-bold">
                      {k}
                    </kbd>
                  </div>
                ))}
              </div>
            )}

            <div
              className={cn(
                'flex items-center gap-1 p-1 rounded-2xl border backdrop-blur-xl shadow-sm',
                isDarkCanvas
                  ? 'bg-[#262823]/88 border-[#3B3E36] text-[#F1F2EB]'
                  : 'bg-[#FAF9F6]/92 border-[#D8DAD3] text-[#4A4A48]'
              )}
            >
              <button
                onClick={() => setCurrentTool(currentTool === 'hand' ? 'pointer' : 'hand')}
                title={
                  currentTool === 'hand'
                    ? 'Revino la Selectare (V)'
                    : 'Mod Vizualizare / Mută tabla fără să atingi elemente (H)'
                }
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all active:scale-95',
                  currentTool === 'hand'
                    ? 'bg-[#566246] text-[#F1F2EB] shadow-sm'
                    : 'hover:bg-current/10'
                )}
              >
                {currentTool === 'hand' ? (
                  <>
                    <Hand className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Vizualizare</span>
                  </>
                ) : (
                  <>
                    <MousePointer2 className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Editare</span>
                  </>
                )}
              </button>

              <button
                onClick={resetView}
                title="Resetează poziția & zoom (Ctrl+0)"
                className="p-1.5 rounded-xl hover:bg-current/10 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowShortcuts(!showShortcuts)}
                title="Scurtături tastatură"
                className={cn(
                  'p-1.5 rounded-xl transition-colors',
                  showShortcuts ? 'bg-[#E85A3C] text-white' : 'hover:bg-current/10'
                )}
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <LyricBlockModal isOpen={isQuickImportOpen} onClose={() => setIsQuickImportOpen(false)} />
        </div>
      )}

      <FormatSidebar />

      {/* Integrated Studio Drawers & Modals (preserve canvas/editor position) */}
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
      <AiStudioPanel
        isOpen={isAiStudioOpen}
        onClose={() => setAiStudioOpen(false)}
      />
      <SmartChordStudioModal
        open={isSmartChordsOpen}
        onOpenChange={setSmartChordsOpen}
      />
    </div>
  )
}
