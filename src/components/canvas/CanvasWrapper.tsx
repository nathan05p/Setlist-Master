'use client'

import React, { useCallback, useMemo, useRef, useState } from 'react'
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
import { AudioStudioModal } from '@/components/audio/AudioStudioModal'
import { AiStudioPanel } from '@/components/ai/AiStudioPanel'
import { SmartChordStudioModal } from '@/components/ui-custom/SmartChordStudioModal'
import { CanvasBoard } from './LazyBoard'
import { LiveStage } from './LiveStage'
import { PagesSwitch } from './PagesSwitch'
import { BoardUpdatesBar } from './BoardUpdatesBar'
import { AskKeyDialog, type AskKey } from './AskKeyDialog'
import { stepsOf, transposeTo, type KeyTarget } from '@/data/songKey'
import { useBoardProgram } from '@/hooks/use-board-program'
import { applySongClick } from '@/lib/click/songClick'
import { rowOfLive, toLayoutItem, type LiveSong } from '@/lib/boardSongs'
import { fitBounds, getLayersBounds } from '@/lib/boardGeometry'
import { moveStageTo } from '@/lib/stageMotion'
import { buildBoardSongDropLayers } from '@/lib/smartChords'
import { cn } from '@/lib/utils'
import {
  Hand,
  MousePointer2,
  Maximize2,
  FileText,
  Music,
  StickyNote,
  Sparkles,
  Keyboard,
} from 'lucide-react'

interface CanvasWrapperProps {
  onExitLive: () => void
}

export default function CanvasWrapper({ onExitLive }: CanvasWrapperProps) {
  const {
    mode,
    currentSongId,
    setCurrentSongId,
    liveTheme,
    isAiStudioOpen,
    setAiStudioOpen,
    isSoundPaletteOpen,
    setSoundPaletteOpen,
    isSmartChordsOpen,
    setSmartChordsOpen,
    isAudioStudioOpen,
    audioStudioTab,
    closeAudioStudio,
  } = useWorkspaceStore()

  const { songs, updateSong } = useLibraryStore()
  const {
    layers,
    backgroundStyle,
    currentTool,
    setCurrentTool,
    stageScale,
    stagePosition,
    resetView,
    addLayer,
    addLayers,
    boardTranspose,
    boardDisplayFormat,
    setBoardMusicSettings,
    placingSetlist,
  } = useCanvasStore()

  const wrapperRef = useRef<HTMLDivElement>(null)
  const [isQuickImportOpen, setIsQuickImportOpen] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [askKey, setAskKey] = useState<AskKey | null>(null)

  const {
    boardId: activeBoardId,
    program,
    rows,
    keyRows,
    layoutItems,
    currentRow,
    song: currentSong,
    title: boardTitle,
    buildProgram,
    addChords,
  } = useBoardProgram()
  const setActiveItem = useBoardSetlistStore((s) => s.setActiveItem)
  const boardLayers = layers.filter((l) => l.song_id === activeBoardId)
  const boardSetlist = useBoardSetlistStore(
    (s) => s.byBoard[activeBoardId] || DEFAULT_BOARD_SETLIST
  )

  const liveProgram = useMemo(
    () => (mode === 'LIVE' ? buildProgram() : null),
    // `layers` is read inside buildProgram, so it has to trigger a rebuild here
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, buildProgram, layers]
  )
  const handleLiveSongChange = useCallback(
    (song: LiveSong) => {
      const row = rows.find((r) => r.item.id === song.itemId)
      const songId = row?.song.id ?? song.songId
      if (row) setActiveItem(activeBoardId, row.item.id)
      if (songId) setCurrentSongId(songId)
      applySongClick(song)
    },
    [activeBoardId, rows, setActiveItem, setCurrentSongId]
  )

  const showWholeBoard = () => {
    const bounds = getLayersBounds(boardLayers)
    const el = wrapperRef.current
    if (!bounds || !el) {
      resetView()
      return
    }
    moveStageTo(
      fitBounds(bounds, {
        viewport: { width: el.clientWidth, height: el.clientHeight },
        inset: { top: 88, right: 40, bottom: 96, left: 40 },
      })
    )
  }

  const isDarkCanvas = backgroundStyle === 'dark' || backgroundStyle === 'blueprint'

  const getBgClass = () => {
    switch (backgroundStyle) {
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
    if (currentSong?.chart.trim()) {
      addLayers(
        buildBoardSongDropLayers(
          currentRow
            ? toLayoutItem(currentRow)
            : {
                title: currentSong.title,
                songKey: currentSong.original_key,
                bpm: currentSong.tempo,
                meter: currentSong.time_signature,
                chordChart: currentSong.chart,
                librarySongId: currentSong.id,
              },
          activeBoardId
        )
      )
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
    addChords(
      sample.map((ch, i) => ({
        id: `${Date.now()}-ch-${i}`,
        song_id: activeBoardId,
        type: 'CHORD',
        content: {
          chord: ch,
          fontSize: 24,
          fill: '#354659',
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

  /** Where Live changes the key of a song: in its row, or on the song when it has none here */
  const liveTarget = (song: LiveSong | undefined): KeyTarget | null => {
    const row = rowOfLive(song, keyRows)
    if (row) return { songId: row.songId, programId: program?.id, itemId: row.itemId }
    return songs.some((s) => s.id === song?.songId) ? { songId: song!.songId! } : null
  }

  const liveTranspose = (song: LiveSong | undefined) => {
    const target = liveTarget(song)
    return target ? stepsOf(target) : boardTranspose
  }

  const changeLiveTranspose = (song: LiveSong | undefined, delta: number) => {
    const target = liveTarget(song)
    if (!target) {
      setBoardMusicSettings({ boardTranspose: boardTranspose + delta })
      return
    }
    const { original_key, title } = songs.find((s) => s.id === target.songId)!
    if (original_key) transposeTo(target, stepsOf(target) + delta)
    else setAskKey({ target, title, delta })
  }

  // Notation is a reading preference, so it applies to the whole program at once
  const changeLiveFormat = (fmt: 'letters' | 'nashville' | 'solfege') => {
    setBoardMusicSettings({ boardDisplayFormat: fmt })
    liveProgram?.songs.forEach((s) => {
      if (s.songId) updateSong(s.songId, { display_format: fmt })
    })
  }

  return (
    <div className="flex h-full w-full relative">
      {mode === 'LIVE' && liveProgram ? (
        <LiveStage
          key={activeBoardId}
          title={boardTitle}
          program={liveProgram}
          songs={songs}
          rows={keyRows}
          initialItemId={currentRow?.item.id}
          initialSongId={currentSongId}
          transpose={liveTranspose}
          onTranspose={changeLiveTranspose}
          format={currentSong?.display_format || boardDisplayFormat}
          onFormatChange={changeLiveFormat}
          onSongChange={handleLiveSongChange}
          onExit={onExitLive}
        >
          <CanvasAudioOverlay isDarkSurface={liveTheme === 'dark'} />
        </LiveStage>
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

          <BoardUpdatesBar key={activeBoardId} isDarkSurface={isDarkCanvas} />

          {/* Flexible Draggable Smart Setlist Order Widget */}
          <CanvasSetlistWidget
            boardId={activeBoardId}
            isDarkSurface={isDarkCanvas}
            containerRef={wrapperRef}
          />

          {/* Warm Empty Board Onboarding Overlay */}
          {boardLayers.length === 0 &&
            !(boardSetlist.visible && rows.length > 0) &&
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
                      {program?.title || 'Tabla ta este pregătită'}
                    </h3>
                    <p className={cn('text-xs', isDarkCanvas ? 'text-[#9C9A91]' : 'text-[#706E67]')}>
                      Alege de unde vrei să începi.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    onClick={handleQuickAddActiveSong}
                    className={cn(
                      'group flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2 p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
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
                      <p className="text-[11px] opacity-80 mt-0.5 line-clamp-1">
                        {currentSong ? currentSong.title : 'Împărțit pe secțiuni'}
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={handleQuickAddChordRow}
                    className={cn(
                      'group flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2 p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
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
                      <p className="text-[11px] opacity-80 mt-0.5">G • D/F# • Em7 • Cadd9</p>
                    </div>
                  </button>

                  <button
                    onClick={handleQuickAddSticky}
                    className={cn(
                      'group flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2 p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-95',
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
                      <p className="text-[11px] opacity-80 mt-0.5">Cue-uri pentru echipă</p>
                    </div>
                  </button>
                </div>

                {/* Placing the whole program at once */}
                {(() => {
                  if (layoutItems.length === 0) return null
                  const setlistLabel =
                    program?.title || 'Programul activ'

                  return (
                    <button
                      type="button"
                      onClick={() => {
                        useCanvasStore.getState().setPlacingSetlist({
                          setlistName: setlistLabel,
                          songs: layoutItems,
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
                            Așază tot programul pe tablă
                          </p>
                          <p className="text-[11px] text-[#C8C5BA] truncate">
                            {setlistLabel} • {layoutItems.length}{' '}
                            {layoutItems.length === 1 ? 'piesă' : 'piese'} (alegi direcția și poziția)
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-[#D9CCA8] text-[#141413] text-[11px] font-extrabold shrink-0">
                        Plasează →
                      </span>
                    </button>
                  )
                })()}

                <div
                  className={cn(
                    'mt-4 pt-3 border-t hidden sm:flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold',
                    isDarkCanvas ? 'border-white/10 text-[#A4A8A0]' : 'border-[#DFDDD5] text-[#6C6961]'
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
            // Below lg the dock spans the full width, so these controls sit above it
            className="absolute right-5 z-30 flex items-center gap-1.5 pointer-events-auto bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
          >
            {showShortcuts && (
              <div
                className={cn(
                  'absolute bottom-full right-0 mb-3 w-64 p-4 rounded-2xl border backdrop-blur-2xl shadow-xl animate-dock-pop text-xs space-y-2',
                  isDarkCanvas
                    ? 'bg-[#262823]/95 border-[#3B3E36] text-[#F2F1EC]'
                    : 'bg-[#FAF9F6]/96 border-[#DFDDD5] text-[#1A1A18]'
                )}
              >
                <p className="text-[12px] font-extrabold uppercase tracking-wider opacity-80 mb-2">
                  Scurtături Tastatură
                </p>
                {[
                  ['V', 'Selectează elemente'],
                  ['H / Space', 'Mod Vizualizare (Mută tabla)'],
                  ['P / M / E', 'Creion / Marker / Radieră'],
                  ['C', 'Ștampilă acord'],
                  ['Ctrl + Z / Y', 'Undo / Redo'],
                  ['Ctrl + D', 'Duplică selecția'],
                  ['Ctrl + A', 'Selectează tot de pe tablă'],
                  ['Ctrl + 0', 'Resetează zoom 100%'],
                  ['Del / Backspace', 'Șterge selecția'],
                ].map(([k, desc]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="opacity-80">{desc}</span>
                    <kbd className="px-1.5 py-0.5 rounded-md bg-current/10 font-mono text-[11px] font-bold">
                      {k}
                    </kbd>
                  </div>
                ))}
              </div>
            )}

            <PagesSwitch key={activeBoardId} isDarkSurface={isDarkCanvas} />

            <div
              className={cn(
                'flex items-center gap-1 p-1 rounded-2xl border backdrop-blur-xl shadow-sm',
                isDarkCanvas
                  ? 'bg-[#262823]/88 border-[#3B3E36] text-[#F2F1EC]'
                  : 'bg-[#FAF9F6]/92 border-[#DFDDD5] text-[#4A4944]'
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
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-bold transition-all active:scale-95',
                  currentTool === 'hand'
                    ? 'bg-[#3E463D] text-[#F2F1EC] shadow-sm'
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
                onClick={showWholeBoard}
                title="Încadrează toată tabla"
                className="p-1.5 rounded-xl hover:bg-current/10 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowShortcuts(!showShortcuts)}
                title="Scurtături tastatură"
                className={cn(
                  'p-1.5 rounded-xl transition-colors',
                  showShortcuts ? 'bg-[#1F1F1D] text-white' : 'hover:bg-current/10'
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
      <AskKeyDialog ask={askKey} onClose={() => setAskKey(null)} />

      {/* Integrated Studio Drawers & Modals (preserve canvas/editor position) */}
      <SoundPaletteDrawer
        isOpen={isSoundPaletteOpen}
        onClose={() => setSoundPaletteOpen(false)}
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
