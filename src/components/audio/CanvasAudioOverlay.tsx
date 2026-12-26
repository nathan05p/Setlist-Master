'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Square,
  Repeat,
  Volume2,
  VolumeX,
  Lock,
  Unlock,
  Trash2,
  Copy,
  GripHorizontal,
  AlertCircle,
  UploadCloud,
  Layers,
  Timer,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { CanvasLayer, AudioLayerContent } from '@/types/canvas'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useClickStore } from '@/store/useClickStore'
import { getAudioClip, saveAudioClip } from '@/lib/audio/audioStorage'
import { decodeBlobToAudioBuffer, extractWaveformPeaks, formatAudioTime } from '@/lib/audio/waveform'
import { audioPlayerManager } from '@/lib/audio/audioPlayerManager'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'

interface CanvasAudioOverlayProps {
  isDarkSurface?: boolean
}

const SPEED_OPTIONS = [0.75, 0.85, 1, 1.15, 1.25]

export function CanvasAudioOverlay({ isDarkSurface }: CanvasAudioOverlayProps) {
  const {
    layers: allLayers,
    stagePosition,
    stageScale,
    selectedLayerIds,
    selectLayers,
    updateLayer,
    removeLayer,
    duplicateLayers,
    gridSnap,
    currentTool,
  } = useCanvasStore()

  const { mode, currentBoardId, currentSetlistId, currentSongId, liveTheme } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const audioLayers = allLayers.filter(
    (l) => l.song_id === activeBoardId && l.type === 'AUDIO'
  )

  if (audioLayers.length === 0) return null

  const isDark =
    isDarkSurface !== undefined ? isDarkSurface : mode === 'LIVE' ? liveTheme === 'dark' : false
  const isViewPan = mode === 'LIVE' || currentTool === 'hand'

  return (
    <div className="absolute inset-0 pointer-events-none z-25 overflow-hidden">
      {audioLayers.map((layer) => (
        <AudioCanvasCard
          key={layer.id}
          layer={layer}
          stagePosition={stagePosition}
          stageScale={stageScale}
          isSelected={selectedLayerIds.includes(layer.id)}
          isLive={mode === 'LIVE'}
          isViewPan={isViewPan}
          isDark={isDark}
          gridSnap={gridSnap}
          onSelect={() => selectLayers([layer.id])}
          onMove={(x, y) => updateLayer(layer.id, { x, y })}
          onResize={(width) => updateLayer(layer.id, { width })}
          onUpdateContent={(partial) =>
            updateLayer(layer.id, { content: { ...layer.content, ...partial } })
          }
          onToggleLock={() => updateLayer(layer.id, { is_locked: !layer.is_locked })}
          onDuplicate={() => duplicateLayers([layer.id])}
          onDelete={() => removeLayer(layer.id)}
        />
      ))}
    </div>
  )
}

interface AudioCanvasCardProps {
  layer: CanvasLayer
  stagePosition: { x: number; y: number }
  stageScale: number
  isSelected: boolean
  isLive: boolean
  isViewPan: boolean
  isDark: boolean
  gridSnap: boolean
  onSelect: () => void
  onMove: (x: number, y: number) => void
  onResize: (width: number) => void
  onUpdateContent: (partial: Partial<AudioLayerContent>) => void
  onToggleLock: () => void
  onDuplicate: () => void
  onDelete: () => void
}

function AudioCanvasCard({
  layer,
  stagePosition,
  stageScale,
  isSelected,
  isLive,
  isViewPan,
  isDark,
  gridSnap,
  onSelect,
  onMove,
  onResize,
  onUpdateContent,
  onToggleLock,
  onDuplicate,
  onDelete,
}: AudioCanvasCardProps) {
  const content = layer.content as AudioLayerContent
  const accent = content.color || '#2E8FA8'

  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [missingFile, setMissingFile] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(content.duration || 0)
  const [muted, setMuted] = useState(false)
  const [syncWithClick, setSyncWithClick] = useState(false)
  const [allowSimultaneous, setAllowSimultaneous] = useState(audioPlayerManager.getAllowSimultaneous())
  const [isDragging, setIsDragging] = useState(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const reloadInputRef = useRef<HTMLInputElement>(null)

  // Subscribe to global simultaneous toggle
  useEffect(() => {
    return audioPlayerManager.subscribe(() => {
      setAllowSimultaneous(audioPlayerManager.getAllowSimultaneous())
    })
  }, [])

  // Register pause handler with exclusive playback coordinator
  useEffect(() => {
    const audioEl = audioRef
    audioPlayerManager.register(layer.id, () => {
      if (audioEl.current && !audioEl.current.paused) {
        audioEl.current.pause()
        setIsPlaying(false)
      }
    })
    return () => {
      audioPlayerManager.unregister(layer.id)
      const currentAudio = audioEl.current
      if (currentAudio) {
        currentAudio.pause()
      }
    }
  }, [layer.id])

  // Lazy load Blob URL from IndexedDB
  const ensureAudioLoaded = async (): Promise<string | null> => {
    if (audioUrl) return audioUrl
    const clip = await getAudioClip(content.audioId)
    if (!clip) {
      setMissingFile(true)
      return null
    }
    const url = URL.createObjectURL(clip.blob)
    setAudioUrl(url)
    setMissingFile(false)
    return url
  }

  // Check presence softly on mount without forcing heavy decoding
  useEffect(() => {
    let active = true
    getAudioClip(content.audioId).then((clip) => {
      if (!active) return
      if (!clip) {
        setMissingFile(true)
      } else {
        setMissingFile(false)
      }
    })
    return () => {
      active = false
    }
  }, [content.audioId])

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  // Keep volume & playbackRate (with preservesPitch) synced
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.volume = muted ? 0 : content.volume ?? 0.9
    el.loop = Boolean(content.loop)
    el.playbackRate = content.playbackRate ?? 1
    if ('preservesPitch' in el) {
      ;(el as any).preservesPitch = true
    }
  }, [muted, content.volume, content.loop, content.playbackRate, audioUrl])

  const handleTogglePlay = async () => {
    if (isPlaying) {
      audioRef.current?.pause()
      setIsPlaying(false)
      if (syncWithClick) clickLiveScheduler.stop()
      return
    }

    const url = await ensureAudioLoaded()
    if (!url) return

    audioPlayerManager.notifyStarted(layer.id)

    // Wait one microtask if src was just attached
    requestAnimationFrame(() => {
      const el = audioRef.current
      if (!el) return
      if (el.src !== url) el.src = url
      el.volume = muted ? 0 : content.volume ?? 0.9
      el.loop = Boolean(content.loop)
      el.playbackRate = content.playbackRate ?? 1
      if ('preservesPitch' in el) {
        ;(el as any).preservesPitch = true
      }
      el.play()
        .then(() => {
          setIsPlaying(true)
          if (syncWithClick) {
            clickLiveScheduler.start(useClickStore.getState().config)
          }
        })
        .catch(() => {})
    })
  }

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setCurrentTime(0)
    setIsPlaying(false)
    if (syncWithClick) clickLiveScheduler.stop()
  }

  // Spacebar shortcut when this audio card is selected in Edit mode
  useEffect(() => {
    if (!isSelected || isLive) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') {
        e.preventDefault()
        e.stopPropagation()
        handleTogglePlay()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSelected, isLive, isPlaying, audioUrl])

  // Dragging the card smoothly on canvas in Edit mode
  const handlePointerDragStart = (e: React.PointerEvent) => {
    if (isLive || isViewPan || layer.is_locked) return
    e.preventDefault()
    e.stopPropagation()
    onSelect()

    const startMouseX = e.clientX
    const startMouseY = e.clientY
    const startLayerX = layer.x
    const startLayerY = layer.y
    setIsDragging(true)

    const onPointerMove = (ev: PointerEvent) => {
      let nextX = startLayerX + (ev.clientX - startMouseX) / stageScale
      let nextY = startLayerY + (ev.clientY - startMouseY) / stageScale
      if (gridSnap) {
        nextX = Math.round(nextX / 20) * 20
        nextY = Math.round(nextY / 20) * 20
      }
      onMove(nextX, nextY)
    }

    const onPointerUp = () => {
      setIsDragging(false)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  // Horizontal resize handle
  const handleResizeStart = (e: React.PointerEvent) => {
    if (isLive || layer.is_locked) return
    e.preventDefault()
    e.stopPropagation()
    const startMouseX = e.clientX
    const startW = layer.width || 340

    const onPointerMove = (ev: PointerEvent) => {
      const nextW = Math.max(280, Math.min(620, startW + (ev.clientX - startMouseX) / stageScale))
      onResize(nextW)
    }
    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  // Reload missing file recovery
  const handleReloadFile = async (file: File) => {
    try {
      const buf = await decodeBlobToAudioBuffer(file)
      const peaks = extractWaveformPeaks(buf, 88)
      await saveAudioClip({
        id: content.audioId,
        name: content.name || file.name,
        blob: file,
        mimeType: file.type || 'audio/wav',
        duration: buf.duration,
        peaks,
        sizeBytes: file.size,
        color: accent,
        songId: content.songId || null,
        createdAt: new Date().toISOString(),
        offlineCached: true,
      })
      const url = URL.createObjectURL(file)
      setAudioUrl(url)
      setDuration(buf.duration)
      onUpdateContent({ duration: buf.duration, peaks })
      setMissingFile(false)
    } catch {
      // ignore invalid reload
    }
  }

  const screenX = layer.x * stageScale + stagePosition.x
  const screenY = layer.y * stageScale + stagePosition.y
  const cardWidth = layer.width || 340
  const peaks = content.peaks?.length ? content.peaks : Array(48).fill(0.35)
  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0

  return (
    <div
      style={{
        position: 'absolute',
        left: `${screenX}px`,
        top: `${screenY}px`,
        width: `${cardWidth}px`,
        transform: `scale(${stageScale})`,
        transformOrigin: 'top left',
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (!isLive && !isViewPan) onSelect()
      }}
      className={cn(
        'pointer-events-auto rounded-3xl border shadow-pill backdrop-blur-2xl select-none transition-shadow',
        isDark
          ? 'bg-[#262823]/94 border-[#3B3E36] text-[#F1F2EB]'
          : 'bg-[#FAF9F6]/96 border-[#D8DAD3] text-[#2F312E]',
        !isLive && isSelected && 'ring-2 ring-[#E85A3C]',
        isDragging && 'shadow-2xl opacity-95'
      )}
    >
      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration)
          }
        }}
        onEnded={() => {
          if (!content.loop) {
            setIsPlaying(false)
            setCurrentTime(0)
            if (syncWithClick) clickLiveScheduler.stop()
          }
        }}
      />

      <input
        ref={reloadInputRef}
        type="file"
        accept="audio/*,video/mp4"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleReloadFile(f)
          e.target.value = ''
        }}
      />

      {/* Top Header Bar (Drag handle in Edit Mode; clean title bar in Live Mode) */}
      <div
        onPointerDown={handlePointerDragStart}
        className={cn(
          'flex items-center justify-between gap-2 px-3.5 py-2 border-b',
          isDark ? 'border-white/10' : 'border-[#E5E6DF]',
          !isLive && !layer.is_locked && !isViewPan ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-default'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isLive && <GripHorizontal className="w-3.5 h-3.5 opacity-45 flex-shrink-0" />}
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: accent }} />
          <span className="text-xs font-extrabold truncate">{content.name}</span>
        </div>

        {/* Edit-mode quick controls (strictly hidden in LIVE mode!) */}
        {!isLive && (
          <div className="flex items-center gap-0.5 flex-shrink-0" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={onToggleLock}
              title={layer.is_locked ? 'Deblochează poziția' : 'Blochează poziția'}
              className={cn(
                'p-1 rounded-lg transition-colors',
                layer.is_locked ? 'text-[#D4A20A] bg-[#FEF6CE]/60' : 'opacity-55 hover:opacity-100 hover:bg-current/10'
              )}
            >
              {layer.is_locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              title="Duplică"
              className="p-1 rounded-lg opacity-55 hover:opacity-100 hover:bg-current/10 transition-colors"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                handleStop()
                onDelete()
              }}
              title="Șterge de pe tablă"
              className="p-1 rounded-lg opacity-55 hover:opacity-100 hover:text-[#E85A3C] hover:bg-[#FDECE8]/40 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Main Player Body */}
      <div className="p-3.5 space-y-2.5">
        {missingFile ? (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FDECE8] text-[#B93822] text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> Fișierul audio lipsește local
            </span>
            <button
              type="button"
              onClick={() => reloadInputRef.current?.click()}
              className="px-2.5 py-1 rounded-xl bg-[#E85A3C] text-white text-[11px] font-bold flex items-center gap-1 flex-shrink-0"
            >
              <UploadCloud className="w-3 h-3" /> Reîncarcă
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              {/* Big Touch-Friendly Play / Pause Button (extra large in LIVE mode!) */}
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pauză' : 'Redă audio'}
                style={{ backgroundColor: accent }}
                className={cn(
                  'rounded-2xl text-white flex items-center justify-center flex-shrink-0 shadow-sm hover:brightness-110 active:scale-95 transition-all',
                  isLive ? 'w-14 h-14' : 'w-11 h-11'
                )}
              >
                {isPlaying ? (
                  <Pause className={cn('fill-current', isLive ? 'w-6 h-6' : 'w-5 h-5')} />
                ) : (
                  <Play className={cn('fill-current ml-0.5', isLive ? 'w-6 h-6' : 'w-5 h-5')} />
                )}
              </button>

              {/* Clickable Seekable Waveform */}
              <div className="flex-1 min-w-0 space-y-1">
                <div
                  role="slider"
                  aria-label="Poziție redare"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(currentTime)}
                  tabIndex={0}
                  onClick={async (e) => {
                    e.stopPropagation()
                    const rect = e.currentTarget.getBoundingClientRect()
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                    await ensureAudioLoaded()
                    const target = ratio * duration
                    if (audioRef.current) audioRef.current.currentTime = target
                    setCurrentTime(target)
                  }}
                  className={cn(
                    'h-11 rounded-xl px-1.5 py-1.5 flex items-center gap-[2px] cursor-pointer',
                    isDark ? 'bg-[#1C1D1A]' : 'bg-[#ECECE4]'
                  )}
                >
                  {peaks.map((p, idx) => {
                    const barRatio = idx / peaks.length
                    const played = barRatio <= progressRatio
                    return (
                      <div
                        key={idx}
                        className="flex-1 rounded-full transition-colors"
                        style={{
                          height: `${Math.max(12, p * 100)}%`,
                          backgroundColor: played ? accent : isDark ? '#4A4E44' : '#C2C5BC',
                        }}
                      />
                    )
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono font-bold opacity-65 px-0.5">
                  <span>{formatAudioTime(currentTime)}</span>
                  <span>{formatAudioTime(duration)}</span>
                </div>
              </div>
            </div>

            {/* Secondary Controls Strip */}
            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-current/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop (înapoi la început)"
                  className="p-1.5 rounded-lg hover:bg-current/10 opacity-75 hover:opacity-100 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateContent({ loop: !content.loop })}
                  title="Loop (Repetare)"
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    content.loop
                      ? 'bg-[#2E8FA8] text-white'
                      : 'hover:bg-current/10 opacity-65 hover:opacity-100'
                  )}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setMuted(!muted)}
                  title={muted ? 'Activează volum' : 'Mut'}
                  className="p-1.5 rounded-lg hover:bg-current/10 opacity-75 hover:opacity-100"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-[#E85A3C]" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>

                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round((content.volume ?? 0.9) * 100)}
                  onChange={(e) => {
                    setMuted(false)
                    onUpdateContent({ volume: Number(e.target.value) / 100 })
                  }}
                  aria-label="Volum audio"
                  className="w-14 accent-[#566246] cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-1">
                {/* Playback Speed (pitch preserved!) */}
                <button
                  type="button"
                  onClick={() => {
                    const cur = content.playbackRate ?? 1
                    const nextIdx = (SPEED_OPTIONS.indexOf(cur) + 1) % SPEED_OPTIONS.length
                    onUpdateContent({ playbackRate: SPEED_OPTIONS[nextIdx] })
                  }}
                  title="Viteză de redare (păstrează tonalitatea)"
                  className="px-1.5 py-1 rounded-lg bg-current/10 hover:bg-current/15 font-mono text-[10px] font-extrabold"
                >
                  {content.playbackRate ?? 1}x
                </button>

                {/* Sync with Click Generator */}
                <button
                  type="button"
                  onClick={() => setSyncWithClick(!syncWithClick)}
                  title="Sincronizează pornirea cu Generatorul de Click"
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    syncWithClick
                      ? 'bg-[#E85A3C] text-white'
                      : 'hover:bg-current/10 opacity-60 hover:opacity-100'
                  )}
                >
                  <Timer className="w-3.5 h-3.5" />
                </button>

                {/* Simultaneous Playback toggle */}
                <button
                  type="button"
                  onClick={() => audioPlayerManager.setAllowSimultaneous(!allowSimultaneous)}
                  title={
                    allowSimultaneous
                      ? 'Redare simultană activă (mai multe piste odată)'
                      : 'Redare exclusivă (pornește unul = oprește celelalte)'
                  }
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    allowSimultaneous
                      ? 'bg-[#566246] text-[#F1F2EB]'
                      : 'hover:bg-current/10 opacity-60 hover:opacity-100'
                  )}
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right-Edge Resize Handle in Edit Mode */}
      {!isLive && !layer.is_locked && (
        <div
          onPointerDown={handleResizeStart}
          title="Trage pentru a redimensiona"
          className="absolute top-1/2 -right-2 -translate-y-1/2 w-4 h-12 rounded-full bg-[#D8DAD3] hover:bg-[#E85A3C] cursor-ew-resize opacity-60 lg:opacity-0 lg:hover:opacity-100 transition-all touch-none"
        />
      )}
    </div>
  )
}
