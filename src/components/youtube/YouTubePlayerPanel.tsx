'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  X,
  Play,
  Square,
  Minimize2,
  Maximize2,
  PictureInPicture2,
  GripHorizontal,
  Repeat,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  Clock,
  Trash2,
  Settings,
  AlertCircle,
  Link2,
  Music2,
  PlaySquare,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useYouTubeStore } from '@/store/useYouTubeStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import {
  buildYouTubeEmbedUrl,
  buildYouTubeSearchUrl,
  buildYouTubeWatchUrl,
  extractYouTubeVideoId,
  getYouTubeThumbnail,
  type YouTubeVideo,
} from '@/lib/youtube'

type PanelTab = 'results' | 'recent'

const EDGE_MARGIN = 12

function clampPosition(
  pos: { x: number; y: number },
  width: number,
  height: number
): { x: number; y: number } {
  if (typeof window === 'undefined') return pos
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - width - EDGE_MARGIN)
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - height - EDGE_MARGIN)
  return {
    x: Math.max(EDGE_MARGIN, Math.min(maxX, pos.x)),
    y: Math.max(EDGE_MARGIN, Math.min(maxY, pos.y)),
  }
}

export function YouTubePlayerPanel() {
  const {
    isOpen,
    viewMode,
    activeVideo,
    isLooping,
    searchQuery,
    recentVideos,
    linkedBySong,
    customApiKey,
    position,
    closePlayer,
    setViewMode,
    playVideo,
    updateActiveVideoMeta,
    stopVideo,
    toggleLoop,
    setSearchQuery,
    linkVideoToSong,
    unlinkSongVideo,
    removeRecent,
    clearRecents,
    setCustomApiKey,
    setPosition,
  } = useYouTubeStore()

  const { currentSongId, mode, liveTheme, currentView } = useWorkspaceStore()
  const { songs } = useLibraryStore()
  const { backgroundStyle } = useCanvasStore()

  const activeSong = useMemo(
    () => songs.find((s) => s.id === currentSongId) || null,
    [songs, currentSongId]
  )
  const linkedForActiveSong = activeSong ? linkedBySong[activeSong.id] || null : null
  const isActiveVideoLinked = Boolean(
    activeSong && activeVideo && linkedBySong[activeSong.id]?.videoId === activeVideo.videoId
  )

  const isDark =
    currentView === 'canvas' &&
    (mode === 'LIVE'
      ? liveTheme === 'dark'
      : backgroundStyle === 'dark' || backgroundStyle === 'blueprint')

  const [activeTab, setActiveTab] = useState<PanelTab>('results')
  const [results, setResults] = useState<YouTubeVideo[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sourceInfo, setSourceInfo] = useState<string | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [apiKeyDraft, setApiKeyDraft] = useState(customApiKey)
  const [isDragging, setIsDragging] = useState(false)
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null)
  const [viewportWidth, setViewportWidth] = useState(1024)

  const panelRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const dragStartRef = useRef<{
    pointerX: number
    pointerY: number
    originX: number
    originY: number
  } | null>(null)

  useEffect(() => {
    setApiKeyDraft(customApiKey)
  }, [customApiKey])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const updateSize = () => setViewportWidth(window.innerWidth)
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Keep panel inside visible bounds after tablet orientation change or view mode resize
  useEffect(() => {
    if (!isOpen || !position || !panelRef.current) return
    const rect = panelRef.current.getBoundingClientRect()
    const clamped = clampPosition(position, rect.width, rect.height)
    if (clamped.x !== position.x || clamped.y !== position.y) {
      setPosition(clamped)
    }
  }, [isOpen, viewMode, viewportWidth, position, setPosition])

  // Pointer dragging (touch & Apple Pencil safe)
  useEffect(() => {
    if (!isDragging) return

    const handleMove = (e: PointerEvent) => {
      if (!dragStartRef.current || !panelRef.current) return
      const rect = panelRef.current.getBoundingClientRect()
      const dx = e.clientX - dragStartRef.current.pointerX
      const dy = e.clientY - dragStartRef.current.pointerY
      setLivePos(
        clampPosition(
          {
            x: dragStartRef.current.originX + dx,
            y: dragStartRef.current.originY + dy,
          },
          rect.width,
          rect.height
        )
      )
    }

    const handleUp = () => {
      setIsDragging(false)
      setLivePos((current) => {
        if (current) setPosition(current)
        return null
      })
      dragStartRef.current = null
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [isDragging, setPosition])

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, input, a')) return
    const el = panelRef.current
    if (!el) return
    e.preventDefault()
    const rect = el.getBoundingClientRect()
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    }
    setLivePos({ x: rect.left, y: rect.top })
    setIsDragging(true)
  }

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim()
      if (!q) {
        setError('Scrie un nume de piesă/artist sau lipește un link YouTube.')
        return
      }

      setSearchQuery(q)
      setError(null)
      setSourceInfo(null)

      // Direct YouTube URL / video ID: start playing immediately with zero wait!
      const directId = extractYouTubeVideoId(q)
      if (directId) {
        const placeholder: YouTubeVideo = {
          videoId: directId,
          title: `Clip YouTube (${directId})`,
          channel: 'Se încarcă detaliile...',
          thumbnail: getYouTubeThumbnail(directId),
        }
        playVideo(placeholder)
        setResults([placeholder])
        setActiveTab('results')
        setSourceInfo('Link direct')

        try {
          const res = await fetch(`/api/youtube?videoId=${encodeURIComponent(directId)}`)
          if (res.ok) {
            const data = await res.json()
            const resolved: YouTubeVideo | undefined = data?.videos?.[0]
            if (resolved) {
              updateActiveVideoMeta(directId, resolved)
              setResults([resolved])
            }
          }
        } catch {
          updateActiveVideoMeta(directId, { channel: 'YouTube' })
        }
        return
      }

      setIsLoading(true)
      setActiveTab('results')
      try {
        const headers: Record<string, string> = {}
        if (customApiKey.trim()) {
          headers['x-youtube-api-key'] = customApiKey.trim()
        }
        const res = await fetch(`/api/youtube?q=${encodeURIComponent(q)}&max=12`, {
          headers,
          cache: 'no-store',
        })
        const data = await res.json().catch(() => ({}))
        const list: YouTubeVideo[] = Array.isArray(data?.videos) ? data.videos : []

        if (!res.ok || list.length === 0) {
          setResults([])
          setError(
            data?.error ||
              'Nu am găsit rezultate pentru această căutare. Încearcă alt termen sau lipește direct linkul YouTube.'
          )
          return
        }

        setResults(list)
        setSourceInfo(
          data.source === 'api'
            ? 'YouTube API'
            : data.source === 'direct'
            ? 'Link direct'
            : 'YouTube'
        )
      } catch {
        setResults([])
        setError(
          'Conexiunea cu căutarea YouTube a eșuat. Poți lipi direct un link YouTube (youtu.be / youtube.com) pentru redare imediată.'
        )
      } finally {
        setIsLoading(false)
      }
    },
    [customApiKey, playVideo, setSearchQuery, updateActiveVideoMeta]
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    inputRef.current?.blur()
    runSearch(searchQuery)
  }

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text') || ''
    if (extractYouTubeVideoId(pasted)) {
      e.preventDefault()
      setSearchQuery(pasted.trim())
      runSearch(pasted.trim())
    }
  }

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault()
    setCustomApiKey(apiKeyDraft.trim())
    setShowSettings(false)
  }

  const handleToggleSongLink = () => {
    if (!activeSong || !activeVideo) return
    if (isActiveVideoLinked) {
      unlinkSongVideo(activeSong.id)
    } else {
      linkVideoToSong(activeSong.id, activeVideo)
    }
  }

  const embedUrl = useMemo(() => {
    if (!activeVideo) return null
    return buildYouTubeEmbedUrl(activeVideo.videoId, { autoplay: true, loop: isLooping })
  }, [activeVideo, isLooping])

  // Don't render when closed (also stops audio playback on explicit close)
  if (!isOpen) return null

  const isMobileNarrow = viewportWidth < 640
  const isExpanded = viewMode === 'expanded'
  const isPip = viewMode === 'pip'
  const isMini = viewMode === 'mini'

  const effectivePos = livePos || position
  const positionStyle: React.CSSProperties = effectivePos
    ? { left: `${effectivePos.x}px`, top: `${effectivePos.y}px` }
    : isMobileNarrow
    ? { left: '12px', right: '12px', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 74px)' }
    : { right: '20px', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }

  const surfaceClass = isDark
    ? 'bg-[#1B1B19]/96 border-[#30302C] text-[#F2F1EC] shadow-[0_24px_64px_rgba(0,0,0,0.62)]'
    : 'bg-[#FDFCFA]/96 border-[#DFDDD5] text-[#1A1A18] shadow-[0_20px_60px_rgba(26,26,24,0.2)]'

  const subtleBg = isDark ? 'bg-white/[0.06] border-white/10' : 'bg-[#F2F0EA] border-[#E2E0D8]'
  const mutedText = isDark ? 'text-[#A09D94]' : 'text-[#706E67]'

  const panelWidthClass = isExpanded
    ? isMobileNarrow
      ? 'w-auto max-h-[82dvh]'
      : 'w-[410px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-210px)]'
    : isPip
    ? isMobileNarrow
      ? 'w-[270px]'
      : 'w-[300px]'
    : 'w-[286px]'

  return (
    <div
      ref={panelRef}
      style={positionStyle}
      className={cn(
        'fixed z-[60] flex flex-col rounded-[22px] border backdrop-blur-2xl overflow-hidden',
        panelWidthClass,
        surfaceClass,
        !isDragging && 'transition-[width,box-shadow] duration-200 ease-out'
      )}
    >
      {/* Top Drag Header */}
      <div
        onPointerDown={startDrag}
        className={cn(
          'flex items-center justify-between gap-2 px-3 select-none cursor-grab active:cursor-grabbing touch-none shrink-0',
          isExpanded ? 'h-12 border-b' : 'h-10 border-b',
          isDark ? 'border-white/10 bg-[#232320]/70' : 'border-[#EAE8E1] bg-[#F6F4EF]/85'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className={cn('w-4 h-4 shrink-0 opacity-50', mutedText)} />
          <span className="w-6 h-6 rounded-lg bg-[#9E473E] text-white flex items-center justify-center shrink-0 shadow-xs">
            <PlaySquare className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-extrabold tracking-tight truncate leading-tight">
              {isExpanded ? 'YouTube Player' : activeVideo?.title || 'YouTube Player'}
            </p>
            {isExpanded && (
              <p className={cn('text-[10px] font-semibold truncate leading-tight', mutedText)}>
                {activeVideo ? activeVideo.channel : 'Caută și ascultă direct pe tabletă'}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {isExpanded && (
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              title="Setări API YouTube (opțional)"
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
                showSettings
                  ? 'bg-[#354659] text-white'
                  : isDark
                  ? 'hover:bg-white/10 text-[#A8A59B]'
                  : 'hover:bg-[#E7E4DC] text-[#5C5A54]'
              )}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}

          {!isMini && (
            <button
              type="button"
              onClick={() => setViewMode('mini')}
              title="Mod Mini (redă continuu în colț)"
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
                isDark ? 'hover:bg-white/10 text-[#A8A59B]' : 'hover:bg-[#E7E4DC] text-[#5C5A54]'
              )}
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isPip && (
            <button
              type="button"
              onClick={() => setViewMode('pip')}
              title="Mod PiP plutitor"
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
                isDark ? 'hover:bg-white/10 text-[#A8A59B]' : 'hover:bg-[#E7E4DC] text-[#5C5A54]'
              )}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isExpanded && (
            <button
              type="button"
              onClick={() => setViewMode('expanded')}
              title="Extinde căutarea"
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
                isDark ? 'hover:bg-white/10 text-[#A8A59B]' : 'hover:bg-[#E7E4DC] text-[#5C5A54]'
              )}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={closePlayer}
            title="Închide YouTube Player"
            className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
              isDark ? 'hover:bg-red-500/20 text-[#D8D5CA]' : 'hover:bg-[#F2E7E4] text-[#9E473E]'
            )}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional API Key Settings (collapsed by default) */}
      {isExpanded && showSettings && (
        <form
          onSubmit={handleSaveApiKey}
          className={cn(
            'p-3 border-b space-y-2 shrink-0',
            isDark ? 'border-white/10 bg-[#232320]' : 'border-[#E2E0D8] bg-[#F4F2EC]'
          )}
        >
          <p className="text-[11px] font-bold">Cheie YouTube Data API v3 (opțional)</p>
          <p className={cn('text-[10.5px] leading-snug', mutedText)}>
            Căutarea funcționează automat fără cheie. Poți adăuga o cheie proprie dacă dorești
            stabilitate maximă prin API-ul oficial Google.
          </p>
          <div className="flex gap-1.5">
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIzaSy..."
              className={cn(
                'flex-1 h-9 px-3 rounded-xl border text-xs font-mono outline-none',
                isDark
                  ? 'bg-black/30 border-white/15 text-white focus:border-[#8BA5BE]'
                  : 'bg-white border-[#D6D3C9] text-[#1A1A18] focus:border-[#354659]'
              )}
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-xl bg-[#1F1F1D] text-[#FAF9F6] text-[11px] font-bold active:scale-95"
            >
              Salvează
            </button>
          </div>
        </form>
      )}

      {/* Search Bar & Quick Song Chips (Expanded mode only) */}
      {isExpanded && (
        <div className="px-3 pt-3 pb-2 space-y-2 shrink-0">
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className={cn(
                  'w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none',
                  mutedText
                )}
              />
              <input
                ref={inputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onPaste={handleInputPaste}
                placeholder="Caută piesă pe YouTube sau lipește link..."
                className={cn(
                  'w-full h-11 pl-9 pr-8 rounded-xl border text-[13px] font-medium outline-none transition-colors',
                  isDark
                    ? 'bg-black/30 border-white/15 text-[#F2F1EC] placeholder:text-[#8E8B82] focus:border-[#9E473E]'
                    : 'bg-white border-[#D8D5CB] text-[#1A1A18] placeholder:text-[#8A877E] focus:border-[#1F1F1D]'
                )}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    inputRef.current?.focus()
                  }}
                  aria-label="Șterge căutarea"
                  className={cn(
                    'w-6 h-6 rounded-full absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center',
                    isDark ? 'hover:bg-white/15 text-[#A8A59B]' : 'hover:bg-[#ECE9E2] text-[#706E67]'
                  )}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="h-11 px-4 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12px] font-bold shrink-0 flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Caută'}
            </button>
          </form>

          {/* 1-tap Song Quick Search / Linked Clip */}
          {activeSong && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {linkedForActiveSong && (
                <button
                  type="button"
                  onClick={() => playVideo(linkedForActiveSong)}
                  className="shrink-0 h-7 px-2.5 rounded-lg bg-[#9E473E] hover:bg-[#893C34] text-white text-[11px] font-bold inline-flex items-center gap-1 active:scale-95"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Salvat: {activeSong.title.slice(0, 18)}
                </button>
              )}
              <button
                type="button"
                onClick={() => runSearch(activeSong.title)}
                className={cn(
                  'shrink-0 h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-colors',
                  isDark
                    ? 'bg-white/8 border-white/15 text-[#E8E6DE] hover:bg-white/15'
                    : 'bg-[#F0EDE6] border-[#DFDDD5] text-[#1A1A18] hover:bg-[#E5E2DA]'
                )}
              >
                <Music2 className="w-3 h-3 text-[#9E473E]" />
                {activeSong.title}
              </button>
              <button
                type="button"
                onClick={() => runSearch(`${activeSong.title} backing track`)}
                className={cn(
                  'shrink-0 h-7 px-2.5 rounded-lg border text-[11px] font-semibold active:scale-95',
                  isDark
                    ? 'bg-white/5 border-white/10 text-[#C8C5BA] hover:bg-white/10'
                    : 'bg-white border-[#DFDDD5] text-[#5C5A54] hover:bg-[#F5F3EE]'
                )}
              >
                + backing track
              </button>
              <button
                type="button"
                onClick={() => runSearch(`${activeSong.title} live`)}
                className={cn(
                  'shrink-0 h-7 px-2.5 rounded-lg border text-[11px] font-semibold active:scale-95',
                  isDark
                    ? 'bg-white/5 border-white/10 text-[#C8C5BA] hover:bg-white/10'
                    : 'bg-white border-[#DFDDD5] text-[#5C5A54] hover:bg-[#F5F3EE]'
                )}
              >
                + live
              </button>
            </div>
          )}
        </div>
      )}

      {/* Single Persistent Video Player Slot — NEVER unmounted across expanded/pip/mini */}
      {activeVideo && embedUrl && (
        <div
          className={cn(
            'shrink-0',
            isMini
              ? 'flex items-center gap-2.5 p-2'
              : isExpanded
              ? 'px-3 pb-2'
              : 'p-2'
          )}
        >
          <div
            className={cn(
              'relative overflow-hidden bg-black aspect-video',
              isMini ? 'w-[120px] shrink-0 rounded-lg' : 'w-full rounded-xl ring-1 ring-black/15'
            )}
          >
            <iframe
              key={`${activeVideo.videoId}-${isLooping ? 'loop' : 'once'}`}
              src={embedUrl}
              title={activeVideo.title}
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>

          {isMini && (
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-[11.5px] font-bold leading-snug line-clamp-2">
                {activeVideo.title}
              </p>
              <p className={cn('text-[10px] truncate', mutedText)}>{activeVideo.channel}</p>
              <div className="flex items-center gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={toggleLoop}
                  title={isLooping ? 'Oprește Loop' : 'Repetă continuu (Loop)'}
                  className={cn(
                    'w-6 h-6 rounded-md flex items-center justify-center transition-colors',
                    isLooping
                      ? 'bg-[#354659] text-white'
                      : isDark
                      ? 'bg-white/10 text-[#C8C5BA]'
                      : 'bg-[#ECE9E2] text-[#4A4944]'
                  )}
                >
                  <Repeat className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('expanded')}
                  className={cn(
                    'h-6 px-2 rounded-md text-[10px] font-bold',
                    isDark ? 'bg-white/10 text-white' : 'bg-[#ECE9E2] text-[#1A1A18]'
                  )}
                >
                  Caută
                </button>
                <button
                  type="button"
                  onClick={stopVideo}
                  title="Oprește"
                  className={cn(
                    'w-6 h-6 rounded-md flex items-center justify-center',
                    isDark ? 'bg-white/10 text-[#E0A19A]' : 'bg-[#F2E7E4] text-[#9E473E]'
                  )}
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                </button>
              </div>
            </div>
          )}

          {isExpanded && (
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-bold truncate">{activeVideo.title}</p>
                <p className={cn('text-[10.5px] truncate', mutedText)}>
                  {activeVideo.channel}
                  {activeVideo.duration ? ` · ${activeVideo.duration}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeSong && (
                  <button
                    type="button"
                    onClick={handleToggleSongLink}
                    title={
                      isActiveVideoLinked
                        ? `Scoate de la „${activeSong.title}”`
                        : `Salvează pentru „${activeSong.title}”`
                    }
                    className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center border transition-colors active:scale-95',
                      isActiveVideoLinked
                        ? 'bg-[#354659] border-[#354659] text-white'
                        : cn(subtleBg, 'hover:opacity-80')
                    )}
                  >
                    {isActiveVideoLinked ? (
                      <BookmarkCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleLoop}
                  title={isLooping ? 'Loop activ (click pentru oprire)' : 'Repetă clipul (Loop)'}
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center border transition-colors active:scale-95',
                    isLooping
                      ? 'bg-[#1F1F1D] border-[#1F1F1D] text-white'
                      : cn(subtleBg, 'hover:opacity-80')
                  )}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>

                <a
                  href={buildYouTubeWatchUrl(activeVideo.videoId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Deschide pe YouTube"
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center border transition-colors',
                    subtleBg,
                    'hover:opacity-80'
                  )}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={stopVideo}
                  title="Oprește clipul"
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center border transition-colors active:scale-95',
                    isDark
                      ? 'bg-[#9E473E]/20 border-[#9E473E]/40 text-[#E6A39B]'
                      : 'bg-[#F2E7E4] border-[#DFC7C1] text-[#9E473E]'
                  )}
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results / Recent Drawer Body (Expanded mode only) */}
      {isExpanded && (
        <>
          <div
            className={cn(
              'flex items-center justify-between px-3 py-1.5 border-y shrink-0',
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-[#EAE8E1] bg-[#F6F4EF]/70'
            )}
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('results')}
                className={cn(
                  'h-7 px-3 rounded-lg text-[11px] font-bold transition-colors',
                  activeTab === 'results'
                    ? 'bg-[#1F1F1D] text-[#FAF9F6]'
                    : cn(mutedText, isDark ? 'hover:bg-white/10' : 'hover:bg-[#E7E4DC]')
                )}
              >
                Rezultate{results.length > 0 ? ` (${results.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('recent')}
                className={cn(
                  'h-7 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors',
                  activeTab === 'recent'
                    ? 'bg-[#1F1F1D] text-[#FAF9F6]'
                    : cn(mutedText, isDark ? 'hover:bg-white/10' : 'hover:bg-[#E7E4DC]')
                )}
              >
                <Clock className="w-3 h-3" />
                Recente{recentVideos.length > 0 ? ` (${recentVideos.length})` : ''}
              </button>
            </div>

            {activeTab === 'results' && sourceInfo && (
              <span className={cn('text-[10px] font-semibold', mutedText)}>{sourceInfo}</span>
            )}
            {activeTab === 'recent' && recentVideos.length > 0 && (
              <button
                type="button"
                onClick={clearRecents}
                className={cn(
                  'text-[10px] font-bold inline-flex items-center gap-1 hover:underline',
                  isDark ? 'text-[#E6A39B]' : 'text-[#9E473E]'
                )}
              >
                <Trash2 className="w-3 h-3" />
                Șterge
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-2.5 space-y-1.5 min-h-[120px] max-h-[340px]">
            {activeTab === 'results' && (
              <>
                {isLoading && (
                  <div className="py-10 flex flex-col items-center justify-center gap-2 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#9E473E]" />
                    <p className={cn('text-xs font-semibold', mutedText)}>
                      Se caută clipuri pe YouTube...
                    </p>
                  </div>
                )}

                {!isLoading && error && (
                  <div
                    className={cn(
                      'p-3.5 rounded-2xl border space-y-2.5 text-xs',
                      isDark
                        ? 'bg-[#2C1E1C] border-[#9E473E]/40 text-[#F2D5D1]'
                        : 'bg-[#FBF1EF] border-[#E3C1BC] text-[#7D352E]'
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="leading-snug font-medium">{error}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {searchQuery.trim() && (
                        <a
                          href={buildYouTubeSearchUrl(searchQuery)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-lg bg-[#9E473E] text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Deschide căutarea pe YouTube
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => inputRef.current?.focus()}
                        className={cn(
                          'h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1',
                          isDark ? 'border-white/20 text-white' : 'border-[#D6B0AA] bg-white text-[#7D352E]'
                        )}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Lipește link YouTube
                      </button>
                    </div>
                  </div>
                )}

                {!isLoading && !error && results.length === 0 && (
                  <div className="py-8 px-4 text-center space-y-2">
                    <div
                      className={cn(
                        'w-11 h-11 rounded-2xl mx-auto flex items-center justify-center',
                        isDark ? 'bg-white/8 text-[#D8D5CA]' : 'bg-[#F0EDE6] text-[#5C5A54]'
                      )}
                    >
                      <Search className="w-5 h-5" />
                    </div>
                    <p className="text-[12.5px] font-bold">
                      Caută orice piesă sau backing track
                    </p>
                    <p className={cn('text-[11px] leading-relaxed', mutedText)}>
                      Scrie numele piesei mai sus sau lipește direct un link YouTube (youtube.com /
                      youtu.be) ca să asculți direct pe tabletă în timp ce urmărești acordurile.
                    </p>
                  </div>
                )}

                {!isLoading &&
                  results.map((video) => (
                    <VideoRow
                      key={video.videoId}
                      video={video}
                      isActive={activeVideo?.videoId === video.videoId}
                      isLinked={Boolean(
                        activeSong && linkedBySong[activeSong.id]?.videoId === video.videoId
                      )}
                      isDark={isDark}
                      onPlay={() => playVideo(video)}
                    />
                  ))}
              </>
            )}

            {activeTab === 'recent' && (
              <>
                {recentVideos.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className={cn('text-xs font-semibold', mutedText)}>
                      Nu ai redat încă niciun clip YouTube.
                    </p>
                  </div>
                ) : (
                  recentVideos.map((video) => (
                    <VideoRow
                      key={video.videoId}
                      video={video}
                      isActive={activeVideo?.videoId === video.videoId}
                      isLinked={Boolean(
                        activeSong && linkedBySong[activeSong.id]?.videoId === video.videoId
                      )}
                      isDark={isDark}
                      onPlay={() => playVideo(video)}
                      onRemove={() => removeRecent(video.videoId)}
                    />
                  ))
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Fallback message if user collapses to PiP/Mini with no video playing yet */}
      {!isExpanded && !activeVideo && (
        <div className="p-3 text-center space-y-2">
          <p className={cn('text-xs font-medium', mutedText)}>Niciun clip activ</p>
          <button
            type="button"
            onClick={() => setViewMode('expanded')}
            className="h-8 px-3.5 rounded-xl bg-[#1F1F1D] text-[#FAF9F6] text-[11px] font-bold"
          >
            Deschide căutarea
          </button>
        </div>
      )}
    </div>
  )
}

interface VideoRowProps {
  video: YouTubeVideo
  isActive: boolean
  isLinked: boolean
  isDark: boolean
  onPlay: () => void
  onRemove?: () => void
}

function VideoRow({ video, isActive, isLinked, isDark, onPlay, onRemove }: VideoRowProps) {
  return (
    <div
      className={cn(
        'group flex items-center gap-2.5 p-1.5 rounded-xl border transition-all',
        isActive
          ? isDark
            ? 'bg-[#9E473E]/20 border-[#9E473E]/55'
            : 'bg-[#FBF1EF] border-[#DFB9B3]'
          : isDark
          ? 'bg-white/[0.03] border-transparent hover:bg-white/[0.08] hover:border-white/10'
          : 'bg-white/80 border-transparent hover:bg-[#F4F2EC] hover:border-[#E2E0D8]'
      )}
    >
      <button
        type="button"
        onClick={onPlay}
        className="flex-1 flex items-center gap-2.5 text-left min-w-0 active:scale-[0.99]"
      >
        <div className="relative w-24 h-[54px] rounded-lg overflow-hidden bg-black/80 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={video.thumbnail}
            alt={video.title}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          {video.duration && (
            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-white text-[9.5px] font-mono font-bold leading-none">
              {video.duration}
            </span>
          )}
          <span
            className={cn(
              'absolute inset-0 flex items-center justify-center bg-black/35 transition-opacity',
              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            )}
          >
            <span className="w-7 h-7 rounded-full bg-[#9E473E] text-white flex items-center justify-center shadow">
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </span>
          </span>
        </div>

        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-[12px] font-bold leading-snug line-clamp-2">{video.title}</p>
          <p className={cn('text-[10.5px] truncate', isDark ? 'text-[#A09D94]' : 'text-[#706E67]')}>
            {video.channel}
            {video.viewsText ? ` · ${video.viewsText}` : ''}
          </p>
          {(isActive || isLinked) && (
            <div className="flex items-center gap-1 pt-0.5">
              {isActive && (
                <span className="px-1.5 py-0.5 rounded bg-[#9E473E] text-white text-[9px] font-extrabold uppercase tracking-wide">
                  Redare
                </span>
              )}
              {isLinked && (
                <span className="px-1.5 py-0.5 rounded bg-[#354659] text-white text-[9px] font-bold">
                  Salvat la piesă
                </span>
              )}
            </div>
          )}
        </div>
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          title="Elimină din recente"
          className={cn(
            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 opacity-60 hover:opacity-100 transition-colors',
            isDark ? 'hover:bg-white/10 text-[#C8C5BA]' : 'hover:bg-[#E7E4DC] text-[#706E67]'
          )}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}
