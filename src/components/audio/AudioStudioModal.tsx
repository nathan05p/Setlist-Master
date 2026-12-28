'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  X,
  Mic,
  UploadCloud,
  Play,
  Pause,
  Square,
  RotateCcw,
  Trash2,
  Check,
  AlertTriangle,
  Headphones,
  Scissors,
  Sparkles,
  Library,
  Plus,
  Loader2,
  HardDrive,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { StudioAudioRecorder, RecorderMeterData } from '@/lib/audio/audioRecorder'
import {
  decodeBlobToAudioBuffer,
  extractWaveformPeaks,
  processAudioEditsToWav,
  formatAudioTime,
} from '@/lib/audio/waveform'
import {
  saveAudioClip,
  listAudioClips,
  deleteAudioClip,
  getRecoveryRecording,
  clearRecoveryRecording,
  getStorageUsageInfo,
  StoredAudioClip,
} from '@/lib/audio/audioStorage'
import { formatFileSize } from '@/lib/click/wavEncoder'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'

interface AudioStudioModalProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: 'record' | 'upload' | 'library'
}

type RecordPhase = 'idle' | 'countdown' | 'recording' | 'paused'

const COLOR_TAGS = [
  { hex: '#E85A3C', label: 'Coral' },
  { hex: '#2E8FA8', label: 'Sky' },
  { hex: '#566246', label: 'Sage' },
  { hex: '#D4A20A', label: 'Amber' },
  { hex: '#4A4A48', label: 'Charcoal' },
]

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024 // 100MB safety cap
const DEVICE_STORAGE_KEY = 'setlistmaster-last-mic-id'

function defaultClipName() {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const min = String(now.getMinutes()).padStart(2, '0')
  return `Înregistrare ${yyyy}-${mm}-${dd} ${hh}:${min}`
}

export function AudioStudioModal({ isOpen, onClose, initialTab = 'record' }: AudioStudioModalProps) {
  const [tab, setTab] = useState<'record' | 'upload' | 'library'>(initialTab)
  const [phase, setPhase] = useState<RecordPhase>('idle')
  const [countdownEnabled, setCountdownEnabled] = useState(true)
  const [countdownNum, setCountdownNum] = useState(3)
  const [elapsedSec, setElapsedSec] = useState(0)

  // Mic & Quality settings
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState('')
  const [voiceProcessing, setVoiceProcessing] = useState(false) // OFF by default for guitars/instruments!
  const [monitorEnabled, setMonitorEnabled] = useState(false)
  const [meter, setMeter] = useState<RecorderMeterData>({ rms: 0, peak: 0, clipping: false })
  const [liveWave, setLiveWave] = useState<number[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Upload state
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  // Finalize / Edit screen state
  const [draftBuffer, setDraftBuffer] = useState<AudioBuffer | null>(null)
  const [draftBlob, setDraftBlob] = useState<Blob | null>(null)
  const [draftPeaks, setDraftPeaks] = useState<number[]>([])
  const [draftName, setDraftName] = useState('')
  const [draftColor, setDraftColor] = useState('#2E8FA8')
  const [draftSongId, setDraftSongId] = useState<string>('')
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [fadeInOut, setFadeInOut] = useState(false)
  const [normalize, setNormalize] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Preview audio player in Finalize screen
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewPlaying, setPreviewPlaying] = useState(false)
  const [previewTime, setPreviewTime] = useState(0)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  // Library & Crash recovery
  const [savedClips, setSavedClips] = useState<StoredAudioClip[]>([])
  const [recoveryData, setRecoveryData] = useState<{ blob: Blob; savedAt: string } | null>(null)
  const [storageInfo, setStorageInfo] = useState<{ usedMB: number; quotaMB: number } | null>(null)

  const recorderRef = useRef<StudioAudioRecorder | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { addLayer, stagePosition, stageScale, layers, setCurrentTool } = useCanvasStore()
  const { currentBoardId, currentSetlistId, currentSongId } = useWorkspaceStore()
  const { songs } = useLibraryStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  useEffect(() => {
    if (!isOpen) return
    setTab(initialTab)
    setErrorMsg(null)

    const savedMic = localStorage.getItem(DEVICE_STORAGE_KEY) || ''
    setSelectedDeviceId(savedMic)

    const rec = new StudioAudioRecorder()
    recorderRef.current = rec
    rec.listInputDevices().then(setDevices).catch(() => {})

    listAudioClips().then(setSavedClips)
    getRecoveryRecording().then(setRecoveryData)
    getStorageUsageInfo().then(setStorageInfo)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      recorderRef.current?.cancel()
      recorderRef.current = null
    }
  }, [isOpen, initialTab])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  if (!isOpen) return null

  const loadBlobIntoDraft = async (blob: Blob, name: string) => {
    setErrorMsg(null)
    setUploadProgress(45)
    try {
      const audioBuf = await decodeBlobToAudioBuffer(blob)
      setUploadProgress(80)
      const peaks = extractWaveformPeaks(audioBuf, 88)

      if (previewUrl) URL.revokeObjectURL(previewUrl)
      const url = URL.createObjectURL(blob)

      setDraftBuffer(audioBuf)
      setDraftBlob(blob)
      setDraftPeaks(peaks)
      setDraftName(name)
      setDraftSongId(currentSongId || '')
      setTrimStart(0)
      setTrimEnd(audioBuf.duration)
      setFadeInOut(false)
      setNormalize(false)
      setPreviewUrl(url)
      setPreviewTime(0)
      setPreviewPlaying(false)
      setUploadProgress(null)
    } catch {
      setUploadProgress(null)
      setErrorMsg('Fișierul nu conține audio valid sau formatul nu este suportat de browser (încearcă WAV, MP3, M4A, MP4).')
    }
  }

  const beginActualRecording = async () => {
    if (!recorderRef.current) return
    setErrorMsg(null)
    setLiveWave([])
    setElapsedSec(0)

    try {
      await recorderRef.current.start({
        deviceId: selectedDeviceId || undefined,
        voiceProcessing,
        monitor: monitorEnabled,
        onMeter: (m) => setMeter(m),
        onWaveSample: (amp) => setLiveWave((prev) => [...prev.slice(-79), amp]),
      })

      // Refresh device labels once permission is granted
      recorderRef.current.listInputDevices().then(setDevices).catch(() => {})

      setPhase('recording')
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 0.1)
      }, 100)
    } catch (err: any) {
      setPhase('idle')
      setErrorMsg(err?.message || 'Nu am putut accesa microfonul.')
    }
  }

  const handleStartRecordClick = () => {
    setErrorMsg(null)
    if (countdownEnabled) {
      setPhase('countdown')
      setCountdownNum(3)
      let c = 3
      const cd = setInterval(() => {
        c -= 1
        if (c <= 0) {
          clearInterval(cd)
          beginActualRecording()
        } else {
          setCountdownNum(c)
        }
      }, 700)
    } else {
      beginActualRecording()
    }
  }

  const handlePauseResume = () => {
    if (!recorderRef.current) return
    if (phase === 'recording') {
      recorderRef.current.pause()
      if (timerRef.current) clearInterval(timerRef.current)
      setPhase('paused')
    } else if (phase === 'paused') {
      recorderRef.current.resume()
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 0.1)
      }, 100)
      setPhase('recording')
    }
  }

  const handleStopRecording = async () => {
    if (!recorderRef.current) return
    if (timerRef.current) clearInterval(timerRef.current)
    setPhase('idle')
    setMeter({ rms: 0, peak: 0, clipping: false })
    try {
      const blob = await recorderRef.current.stop()
      await clearRecoveryRecording()
      setRecoveryData(null)
      await loadBlobIntoDraft(blob, defaultClipName())
    } catch (err: any) {
      setErrorMsg(err?.message || 'Eroare la oprirea înregistrării.')
    }
  }

  const handleCancelRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    recorderRef.current?.cancel()
    setPhase('idle')
    setElapsedSec(0)
    setLiveWave([])
    setMeter({ rms: 0, peak: 0, clipping: false })
  }

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null)
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(`Fișierul depășește limita de 100 MB (${formatFileSize(file.size)}).`)
      return
    }
    const validExt = /\.(wav|mp3|m4a|mp4|ogg|flac|webm|aac)$/i.test(file.name)
    if (!file.type.startsWith('audio/') && !file.type.startsWith('video/mp4') && !validExt) {
      setErrorMsg('Format nesuportat. Încarcă WAV, MP3, M4A, MP4, OGG sau FLAC.')
      return
    }
    const baseName = file.name.replace(/\.[^.]+$/, '')
    await loadBlobIntoDraft(file, baseName)
  }

  const clearDraft = () => {
    previewAudioRef.current?.pause()
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setDraftBuffer(null)
    setDraftBlob(null)
    setDraftPeaks([])
    setPreviewUrl(null)
    setPreviewPlaying(false)
  }

  const placeClipOnBoard = (clip: StoredAudioClip) => {
    const cx = -stagePosition.x / stageScale + 160
    const cy = -stagePosition.y / stageScale + 140
    addLayer({
      id: `${Date.now()}-audio-${Math.random().toString(36).substring(2, 6)}`,
      song_id: activeBoardId,
      type: 'AUDIO',
      x: cx,
      y: cy,
      width: 340,
      height: 146,
      rotation: 0,
      z_index: layers.length + 15,
      is_locked: false,
      content: {
        audioId: clip.id,
        name: clip.name,
        duration: clip.duration,
        peaks: clip.peaks,
        color: clip.color,
        songId: clip.songId,
        loop: false,
        volume: 0.9,
        playbackRate: 1,
        mimeType: clip.mimeType,
        fileSize: clip.sizeBytes,
        offlineCached: true,
      },
    })
    setCurrentTool('pointer')
    onClose()
  }

  const handleSaveDraft = async (addToBoard: boolean) => {
    if (!draftBuffer || !draftBlob) return
    setIsSaving(true)
    setErrorMsg(null)

    try {
      const needsProcessing =
        trimStart > 0.05 ||
        trimEnd < draftBuffer.duration - 0.05 ||
        fadeInOut ||
        normalize

      let finalBlob = draftBlob
      let finalDuration = draftBuffer.duration
      let finalPeaks = draftPeaks

      if (needsProcessing) {
        const processed = processAudioEditsToWav(draftBuffer, {
          trimStartSec: trimStart,
          trimEndSec: trimEnd,
          fadeInSec: fadeInOut ? 0.6 : 0,
          fadeOutSec: fadeInOut ? 0.8 : 0,
          normalize,
        })
        finalBlob = processed.blob
        finalDuration = processed.duration
        finalPeaks = processed.peaks
      }

      const clip: StoredAudioClip = {
        id: `clip-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: draftName.trim() || defaultClipName(),
        blob: finalBlob,
        mimeType: finalBlob.type || 'audio/wav',
        duration: finalDuration,
        peaks: finalPeaks,
        sizeBytes: finalBlob.size,
        color: draftColor,
        songId: draftSongId || null,
        createdAt: new Date().toISOString(),
        offlineCached: true,
      }

      await saveAudioClip(clip)
      const updatedList = await listAudioClips()
      setSavedClips(updatedList)
      clearDraft()

      if (addToBoard) {
        placeClipOnBoard(clip)
      } else {
        setTab('library')
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Eroare la salvarea audio.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleTogglePreviewPlay = () => {
    const audio = previewAudioRef.current
    if (!audio) return
    if (previewPlaying) {
      audio.pause()
      setPreviewPlaying(false)
    } else {
      if (audio.currentTime < trimStart || audio.currentTime >= trimEnd) {
        audio.currentTime = trimStart
      }
      audio.play().catch(() => {})
      setPreviewPlaying(true)
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Audio Studio — Înregistrează sau încarcă audio pe tablă"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1C1D1A]/55 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => {
        handleCancelRecording()
        onClose()
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] rounded-[30px] bg-[#FAF9F6] border border-[#DFDDD5] shadow-apple-card flex flex-col overflow-hidden animate-dock-pop text-[#1A1A18]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFDDD5] bg-[#F5F4F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#1F1F1D] text-white flex items-center justify-center shadow-glow-accent">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">Audio pe tablă</h2>
              <p className="text-[12px] text-[#6C6961]">
                Înregistrează chitară/voce sau încarcă un track și plasează-l oriunde pe tablă
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              handleCancelRecording()
              onClose()
            }}
            aria-label="Închide Audio Studio"
            className="p-2.5 min-w-[44px] min-h-[44px] rounded-full hover:bg-[#ECE9E2] text-[#6C6961] hover:text-[#1A1A18] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recovery Banner if previous recording was interrupted */}
        {recoveryData && !draftBuffer && (
          <div className="mx-5 mt-4 p-3 rounded-2xl bg-[#F4EFDE] border border-[#D9CCA8] flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-[#5A4814]">
              Am găsit o înregistrare neterminată salvată local. Vrei să o recuperezi?
            </span>
            <div className="flex gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const blob = recoveryData.blob
                  await clearRecoveryRecording()
                  setRecoveryData(null)
                  await loadBlobIntoDraft(blob, `${defaultClipName()} (Recuperată)`)
                }}
                className="px-3 py-1.5 rounded-xl bg-[#1F1F1D] text-[#FAF9F6] font-bold"
              >
                Recuperează
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearRecoveryRecording()
                  setRecoveryData(null)
                }}
                className="px-2.5 py-1.5 rounded-xl hover:bg-black/10 font-bold text-[#5A4814]"
              >
                Ignoră
              </button>
            </div>
          </div>
        )}

        {/* Tabs (hidden while in Finalize/Edit draft view) */}
        {!draftBuffer && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#ECE9E2] border border-[#DFDDD5]">
              <button
                type="button"
                onClick={() => setTab('record')}
                className={cn(
                  'min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all',
                  tab === 'record' ? 'bg-[#FAF9F6] text-[#A33E2F] shadow-xs' : 'text-[#6C6961]'
                )}
              >
                <Mic className="w-3.5 h-3.5" /> Înregistrează
              </button>
              <button
                type="button"
                onClick={() => setTab('upload')}
                className={cn(
                  'min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all',
                  tab === 'upload' ? 'bg-[#FAF9F6] text-[#354659] shadow-xs' : 'text-[#6C6961]'
                )}
              >
                <UploadCloud className="w-3.5 h-3.5" /> Adaugă Fișier
              </button>
              <button
                type="button"
                onClick={() => setTab('library')}
                className={cn(
                  'min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all',
                  tab === 'library' ? 'bg-[#FAF9F6] text-[#4A4944] shadow-xs' : 'text-[#6C6961]'
                )}
              >
                <Library className="w-3.5 h-3.5" /> Bibliotecă ({savedClips.length})
              </button>
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-[#F7E9E5] border border-[#A33E2F]/40 text-xs font-semibold text-[#8A3226] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ==================== FINALIZE / EDIT SCREEN ==================== */}
          {draftBuffer && previewUrl ? (
            <div className="space-y-4">
              <audio
                ref={previewAudioRef}
                src={previewUrl}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime
                  setPreviewTime(t)
                  if (t >= trimEnd) {
                    e.currentTarget.pause()
                    setPreviewPlaying(false)
                  }
                }}
                onEnded={() => setPreviewPlaying(false)}
              />

              {/* Waveform with Visual Trim Overlay */}
              <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5] space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleTogglePreviewPlay}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#354659] hover:bg-[#28384A] text-white font-bold text-xs flex items-center gap-2 transition-all active:scale-95"
                  >
                    {previewPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    {previewPlaying ? 'Pauză' : 'Ascultă Previzualizare'}
                  </button>
                  <span className="font-mono text-xs font-bold text-[#4A4944]">
                    {formatAudioTime(previewTime)} / {formatAudioTime(trimEnd - trimStart)}
                  </span>
                </div>

                {/* Clickable Waveform Bars */}
                <div
                  className="relative h-20 w-full rounded-xl bg-white border border-[#DFDDD5] px-2 py-2 flex items-center gap-[2px] cursor-pointer overflow-hidden"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                    const targetTime = ratio * draftBuffer.duration
                    if (previewAudioRef.current) {
                      previewAudioRef.current.currentTime = targetTime
                      setPreviewTime(targetTime)
                    }
                  }}
                >
                  {draftPeaks.map((p, idx) => {
                    const barSec = (idx / draftPeaks.length) * draftBuffer.duration
                    const inTrim = barSec >= trimStart && barSec <= trimEnd
                    const passed = barSec <= previewTime
                    return (
                      <div
                        key={idx}
                        className="flex-1 rounded-full transition-colors"
                        style={{
                          height: `${Math.max(10, p * 100)}%`,
                          backgroundColor: !inTrim
                            ? '#D8DAD3'
                            : passed
                            ? draftColor
                            : `${draftColor}66`,
                        }}
                      />
                    )
                  })}
                </div>

                {/* Non-Destructive Trim Sliders */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[12px] font-bold text-[#4A4944]">
                      <span className="flex items-center gap-1">
                        <Scissors className="w-3 h-3" /> Start (Trim)
                      </span>
                      <span className="font-mono">{formatAudioTime(trimStart)}</span>
                    </div>
                    <input
                aria-label="Începutul decupajului"
                      type="range"
                      min={0}
                      max={Math.max(0, trimEnd - 0.5)}
                      step={0.1}
                      value={trimStart}
                      onChange={(e) => setTrimStart(Number(e.target.value))}
                      className="w-full accent-[#354659]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[12px] font-bold text-[#4A4944]">
                      <span className="flex items-center gap-1">
                        <Scissors className="w-3 h-3" /> Final (Trim)
                      </span>
                      <span className="font-mono">{formatAudioTime(trimEnd)}</span>
                    </div>
                    <input
                aria-label="Sfârșitul decupajului"
                      type="range"
                      min={Math.min(draftBuffer.duration, trimStart + 0.5)}
                      max={draftBuffer.duration}
                      step={0.1}
                      value={trimEnd}
                      onChange={(e) => setTrimEnd(Number(e.target.value))}
                      className="w-full accent-[#354659]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fadeInOut}
                      onChange={(e) => setFadeInOut(e.target.checked)}
                      className="w-4 h-4 accent-[#3E463D]"
                    />
                    Fade In / Fade Out
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={normalize}
                      onChange={(e) => setNormalize(e.target.checked)}
                      className="w-4 h-4 accent-[#3E463D]"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-[#8E7334]" /> Normalizare volum (-1 dB)
                  </label>
                </div>
              </div>

              {/* Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#4A4944]">Nume Audio</label>
                  <input
                aria-label="Numele înregistrării"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFDDD5] text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#4A4944]">Asociază cu o piesă (opțional)</label>
                  <select
                aria-label="Asociază cu o piesă"
                    value={draftSongId}
                    onChange={(e) => setDraftSongId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFDDD5] text-xs font-semibold"
                  >
                    <option value="">Fără asociere</option>
                    {songs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Color Tags */}
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-[#6C6961]">Culoare card:</span>
                {COLOR_TAGS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setDraftColor(c.hex)}
                    title={c.label}
                    className={cn(
                      'w-7 h-7 rounded-full border-2 transition-transform',
                      draftColor === c.hex ? 'scale-115 border-[#1F1F1D] ring-2 ring-offset-1 ring-[#DFDDD5]' : 'border-white'
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>

              {/* Finalize Actions */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#DFDDD5]">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveDraft(true)}
                  className="col-span-2 min-h-[46px] rounded-2xl bg-[#1F1F1D] hover:bg-[#354659] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-glow-accent active:scale-95"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Adaugă pe Tablă
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveDraft(false)}
                  className="min-h-[46px] rounded-2xl bg-[#1F1F1D] hover:bg-[#354659] text-[#F2F1EC] font-bold text-xs flex items-center justify-center gap-1"
                >
                  <Check className="w-4 h-4" /> Bibliotecă
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearDraft()
                    setTab('record')
                  }}
                  className="min-h-[46px] rounded-2xl bg-[#ECE9E2] hover:bg-[#E2DFD7] text-[#4A4944] font-bold text-xs flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Refă
                </button>
              </div>
            </div>
          ) : tab === 'record' ? (
            /* ==================== RECORD TAB ==================== */
            <div className="space-y-4">
              {/* Mic Selector + Musical Quality Toggle */}
              <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#4A4944]">
                      Intrare audio
                    </label>
                    <select
                aria-label="Dispozitiv de intrare"
                      value={selectedDeviceId}
                      disabled={phase !== 'idle'}
                      onChange={(e) => {
                        setSelectedDeviceId(e.target.value)
                        localStorage.setItem(DEVICE_STORAGE_KEY, e.target.value)
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFDDD5] text-xs font-semibold"
                    >
                      <option value="">Microfon Implicit Sistem</option>
                      {devices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Microfon ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col justify-end gap-2">
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#DFDDD5] cursor-pointer text-xs font-bold">
                      <span>Mod Voce (Echo/Noise Filter)</span>
                      <input
                        type="checkbox"
                        disabled={phase !== 'idle'}
                        checked={voiceProcessing}
                        onChange={(e) => setVoiceProcessing(e.target.checked)}
                        className="w-4 h-4 accent-[#354659]"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6C6961]">
                  <span>
                    {voiceProcessing
                      ? 'Filtru de voce activ (ideal pentru vorbire).'
                      : 'Calitate muzicală pură (echo/AGC dezactivate — ideal pentru chitară & instrumente).'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DFDDD5]/80">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={phase !== 'idle'}
                      checked={countdownEnabled}
                      onChange={(e) => setCountdownEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#354659]"
                    />
                    Numărătoare inversă (3-2-1)
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={monitorEnabled}
                      onChange={(e) => {
                        setMonitorEnabled(e.target.checked)
                        recorderRef.current?.setMonitoring(e.target.checked)
                      }}
                      className="w-4 h-4 accent-[#354659]"
                    />
                    <Headphones className="w-3.5 h-3.5 text-[#A33E2F]" />
                    Monitorizare (doar cu căști!)
                  </label>
                </div>

                {monitorEnabled && (
                  <p className="text-[12px] font-semibold text-[#8A3226] bg-[#F7E9E5] px-3 py-1.5 rounded-xl">
                    Atenție: folosește căști când monitorizarea e activă pentru a evita microfonia (Larsen)!
                  </p>
                )}
              </div>

              {/* VU Meter + Live Waveform Display */}
              <div className="p-5 rounded-3xl bg-[#1C1D1A] text-[#F2F1EC] border border-[#3B3E36] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full',
                        phase === 'recording'
                          ? 'bg-[#A33E2F] animate-pulse'
                          : phase === 'paused'
                          ? 'bg-[#D9CCA8]'
                          : 'bg-[#9BB099]'
                      )}
                    />
                    {phase === 'idle' && 'Gata de înregistrare'}
                    {phase === 'countdown' && `Pregătește-te... ${countdownNum}`}
                    {phase === 'recording' && 'Înregistrează (PCM WAV)'}
                    {phase === 'paused' && 'Pauză'}
                  </span>
                  <span className="font-mono text-lg font-extrabold text-[#D9CCA8]">
                    {formatAudioTime(elapsedSec)}
                  </span>
                </div>

                {/* Live Waveform Bars */}
                <div className="h-24 rounded-2xl bg-[#262823] border border-[#3B3E36] px-3 py-2 flex items-center justify-end gap-[3px] overflow-hidden">
                  {phase === 'countdown' ? (
                    <div className="w-full text-center text-5xl font-mono font-extrabold text-[#D9CCA8] animate-pulse">
                      {countdownNum}
                    </div>
                  ) : liveWave.length === 0 ? (
                    <div className="w-full text-center text-xs text-[#A4A8A0]">
                      Apasă butonul roșu Record pentru a începe captarea audio
                    </div>
                  ) : (
                    liveWave.map((amp, i) => (
                      <div
                        key={i}
                        className="w-1.5 rounded-full bg-[#8BA5BE] transition-all duration-75"
                        style={{ height: `${Math.max(8, amp * 100)}%` }}
                      />
                    ))
                  )}
                </div>

                {/* VU Level Bar + Clipping LED */}
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono font-bold text-[#A4A8A0]">VU</span>
                  <div className="flex-1 h-2.5 rounded-full bg-[#262823] overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-75',
                        meter.clipping
                          ? 'bg-[#A33E2F]'
                          : meter.rms > 0.65
                          ? 'bg-[#D9CCA8]'
                          : 'bg-[#9BB099]'
                      )}
                      style={{ width: `${Math.round(meter.rms * 100)}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[11px] font-mono font-extrabold',
                      meter.clipping
                        ? 'bg-[#A33E2F] text-white'
                        : 'bg-[#262823] text-[#A5A29A]'
                    )}
                  >
                    CLIP
                  </span>
                </div>

                {/* Transport Buttons */}
                <div className="flex items-center justify-center gap-3 pt-1">
                  {phase === 'idle' ? (
                    <button
                      type="button"
                      onClick={handleStartRecordClick}
                      className="min-h-[54px] px-8 rounded-full bg-[#A33E2F] hover:bg-[#8A3226] text-white font-extrabold text-sm flex items-center gap-2.5 shadow-glow-accent active:scale-95 transition-all"
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white" />
                      Înregistrează
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handlePauseResume}
                        disabled={phase === 'countdown'}
                        className="min-h-[50px] px-5 rounded-full bg-[#D9CCA8] hover:bg-[#C9B98C] text-[#1A1A18] font-extrabold text-xs flex items-center gap-2 active:scale-95"
                      >
                        {phase === 'paused' ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
                        {phase === 'paused' ? 'Continuă' : 'Pauză'}
                      </button>

                      <button
                        type="button"
                        onClick={handleStopRecording}
                        disabled={phase === 'countdown'}
                        className="min-h-[50px] px-6 rounded-full bg-[#FAF9F6] hover:bg-white text-[#1A1A18] font-extrabold text-xs flex items-center gap-2 active:scale-95"
                      >
                        <Square className="w-4 h-4 fill-current text-[#A33E2F]" />
                        Stop & Editează
                      </button>

                      <button
                        type="button"
                        onClick={handleCancelRecording}
                        className="min-h-[50px] px-4 rounded-full bg-white/10 hover:bg-white/20 text-[#D8D5CA] font-bold text-xs"
                      >
                        Anulează
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : tab === 'upload' ? (
            /* ==================== UPLOAD FILE TAB ==================== */
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/mp4,.wav,.mp3,.m4a,.mp4,.ogg,.flac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileSelected(f)
                  e.target.value = ''
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDraggingFile(true)
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDraggingFile(false)
                  const f = e.dataTransfer.files?.[0]
                  if (f) handleFileSelected(f)
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  fileInputRef.current?.click()
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'p-10 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all',
                  isDraggingFile
                    ? 'border-[#354659] bg-[#EFF1F4] scale-[1.01]'
                    : 'border-[#DFDDD5] bg-[#F5F4F0] hover:border-[#354659] hover:bg-[#FAF9F6]'
                )}
              >
                <div className="w-14 h-14 rounded-2xl bg-[#EFF1F4] text-[#354659] flex items-center justify-center">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#1A1A18]">
                    Trage un fișier audio aici sau apasă pentru a alege
                  </p>
                  <p className="text-xs text-[#6C6961] mt-1">
                    Suportă WAV, MP3, M4A/AAC, MP4 (extrage pista audio), OGG, FLAC • Max 100 MB
                  </p>
                </div>
              </div>

              {uploadProgress !== null && (
                <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#354659]" />
                      Se decodează și se generează waveform-ul...
                    </span>
                    <span className="font-mono">{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#DFDDD5] overflow-hidden">
                    <div className="h-full bg-[#354659] transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ==================== SAVED AUDIO LIBRARY TAB ==================== */
            <div className="space-y-3">
              {storageInfo && (
                <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#F5F4F0] border border-[#DFDDD5] text-[12px] font-semibold text-[#4A4944]">
                  <span className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5" /> Stocare Offline (IndexedDB)
                  </span>
                  <span className="font-mono">
                    {storageInfo.usedMB} MB folosiți
                  </span>
                </div>
              )}

              {savedClips.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5] text-center space-y-2">
                  <Library className="w-8 h-8 text-[#A4A8A0] mx-auto" />
                  <p className="text-sm font-bold">Biblioteca audio este goală</p>
                  <p className="text-xs text-[#6C6961]">
                    Înregistrează o idee sau încarcă un fișier audio și îl vei găsi aici disponibil offline.
                  </p>
                </div>
              ) : (
                savedClips.map((clip) => (
                  <div
                    key={clip.id}
                    className="p-3.5 rounded-2xl bg-white border border-[#DFDDD5] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3 h-10 rounded-full flex-shrink-0"
                        style={{ backgroundColor: clip.color || '#2E8FA8' }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{clip.name}</p>
                        <p className="text-[12px] text-[#6C6961] font-mono">
                          {formatAudioTime(clip.duration)} • {formatFileSize(clip.sizeBytes)} • Offline ✓
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => placeClipOnBoard(clip)}
                        className="px-3 py-2 rounded-xl bg-[#354659] hover:bg-[#28384A] text-white text-xs font-bold flex items-center gap-1 active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" /> Pe Tablă
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAudioClip(clip.id)
                          setSavedClips((prev) => prev.filter((c) => c.id !== clip.id))
                        }}
                        className="p-2 rounded-xl hover:bg-[#F7E9E5] text-[#6C6961] hover:text-[#A33E2F]"
                        title="Șterge din bibliotecă"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
