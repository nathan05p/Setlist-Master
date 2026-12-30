'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  X,
  Play,
  Pause,
  Square,
  Download,
  Volume2,
  VolumeX,
  Hand,
  Minus,
  Plus,
  Bookmark,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Timer,
  Sliders,
  Moon,
  Sun,
} from 'lucide-react'
import { isKeyboardFocused } from '@/lib/keyboard'
import { cn } from '@/lib/utils'
import { useClickStore } from '@/store/useClickStore'
import {
  AccentLevel,
  SubdivisionType,
  TIME_SIGNATURE_PRESETS,
} from '@/lib/click/beatPlan'
import { SOUND_VOICE_OPTIONS } from '@/lib/click/clickSynth'
import { clickLiveScheduler, VisualBeatState } from '@/lib/click/liveScheduler'
import {
  ClickExportFormat,
  ClickExportOptions,
  ClickExportResult,
  estimateExportInfo,
  exportClickTrack,
  triggerAudioDownload,
} from '@/lib/click/clickExporter'
import { isMp4AacSupported } from '@/lib/click/mp4Encoder'
import { formatFileSize } from '@/lib/click/wavEncoder'

interface ClickGeneratorModalProps {
  isOpen: boolean
  onClose: () => void
}

const ACCENT_META: Record<AccentLevel, { label: string; height: string; activeColor: string; idleColor: string }> = {
  3: { label: 'Puternic', height: 'h-16', activeColor: 'bg-[#B84A39]', idleColor: 'bg-[#B84A39]/75' },
  2: { label: 'Mediu', height: 'h-11', activeColor: 'bg-[#D9CCA8]', idleColor: 'bg-[#D9CCA8]/80' },
  1: { label: 'Slab', height: 'h-7', activeColor: 'bg-[#354659]', idleColor: 'bg-[#8BA5BE]/75' },
  0: { label: 'Mut', height: 'h-2.5', activeColor: 'bg-[#6C6961]/40', idleColor: 'bg-[#DFDDD5]' },
}

export function ClickGeneratorModal({ isOpen, onClose }: ClickGeneratorModalProps) {
  const {
    config,
    presets,
    updateConfig,
    setNumerator,
    cycleAccent,
    applyAccentPreset,
    savePreset,
    loadPreset,
    deletePreset,
  } = useClickStore()

  const [darkModal, setDarkModal] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [activeBeat, setActiveBeat] = useState<VisualBeatState | null>(null)
  const [presetName, setPresetName] = useState('')

  // Export state
  const [exportOpts, setExportOpts] = useState<ClickExportOptions>({
    format: 'wav',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 1,
  })
  const [mp4Supported, setMp4Supported] = useState<boolean | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportResult, setExportResult] = useState<ClickExportResult | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const tapTimesRef = useRef<number[]>([])

  // Check MP4 WebCodecs AAC support once
  useEffect(() => {
    if (!isOpen) return
    isMp4AacSupported(exportOpts.sampleRate, exportOpts.channels).then(setMp4Supported)
  }, [isOpen, exportOpts.sampleRate, exportOpts.channels])

  // Sync scheduler callbacks and live config updates
  useEffect(() => {
    if (!isOpen) {
      clickLiveScheduler.stop()
      return
    }
    clickLiveScheduler.setCallbacks(
      (beatState) => setActiveBeat(beatState),
      (playing, paused) => {
        setIsPlaying(playing)
        setIsPaused(paused)
        if (!playing) setActiveBeat(null)
      }
    )
    return () => {
      clickLiveScheduler.stop()
      clickLiveScheduler.setCallbacks(null, null)
    }
  }, [isOpen])

  useEffect(() => {
    clickLiveScheduler.updateConfig(config)
  }, [config])

  // Revoke preview blob URL cleanly
  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url)
    }
  }, [exportResult])

  const handleTapTempo = () => {
    const now = Date.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2500)
    recent.push(now)
    tapTimesRef.current = recent.slice(-6)
    clickLiveScheduler.previewVoice(config.normalVoice, 0.5)
    if (recent.length >= 2) {
      const diffs = []
      for (let i = 1; i < recent.length; i++) diffs.push(recent[i] - recent[i - 1])
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length
      const nextBpm = Math.max(20, Math.min(300, Math.round(60000 / avg)))
      updateConfig({ bpm: nextBpm })
    }
  }

  // Keyboard shortcuts: Space = Play/Stop, Arrows = BPM, T = Tap Tempo
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (e.code === 'Space') {
        if (isKeyboardFocused(e.target)) return
        e.preventDefault()
        if (isPlaying && !isPaused) clickLiveScheduler.stop()
        else clickLiveScheduler.start(config)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        updateConfig({ bpm: Math.min(300, config.bpm + (e.shiftKey ? 5 : 1)) })
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        updateConfig({ bpm: Math.max(20, config.bpm - (e.shiftKey ? 5 : 1)) })
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault()
        handleTapTempo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isPlaying, isPaused, config])

  const exportEstimate = useMemo(
    () => estimateExportInfo(config, exportOpts),
    [config, exportOpts]
  )

  if (!isOpen) return null

  const handleGenerateExport = async () => {
    if (exportResult?.url) URL.revokeObjectURL(exportResult.url)
    setExportResult(null)
    setExportError(null)
    setIsExporting(true)
    setExportProgress(0)

    const ac = new AbortController()
    abortRef.current = ac

    try {
      const res = await exportClickTrack(
        config,
        exportOpts,
        (pct) => setExportProgress(Math.round(pct * 100)),
        ac.signal
      )
      setExportResult(res)
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setExportError(err?.message || 'Eroare la generarea fișierului audio.')
      }
    } finally {
      setIsExporting(false)
      abortRef.current = null
    }
  }

  const handleCancelExport = () => {
    abortRef.current?.abort()
    setIsExporting(false)
    setExportProgress(0)
  }

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = (sec % 60).toFixed(1)
    return m > 0 ? `${m}m ${s}s` : `${s}s`
  }

  const cardCls = darkModal
    ? 'bg-[#262823] border-[#3B3E36] text-[#F2F1EC]'
    : 'bg-[#F5F4F0] border-[#DFDDD5] text-[#1A1A18]'
  const subInputCls = darkModal
    ? 'bg-[#1C1D1A] border-[#3B3E36] text-[#F2F1EC]'
    : 'bg-white border-[#DFDDD5] text-[#1A1A18]'

  return (
    <div
      role="dialog"
      aria-label="Generator de Click și Metronom"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1C1D1A]/55 backdrop-blur-sm p-2 sm:p-5"
      onClick={() => {
        clickLiveScheduler.stop()
        onClose()
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'w-full max-w-5xl max-h-[92vh] rounded-[30px] border shadow-apple-card flex flex-col overflow-hidden animate-dock-pop transition-colors',
          darkModal
            ? 'bg-[#1C1D1A] border-[#3B3E36] text-[#F2F1EC]'
            : 'bg-[#FAF9F6] border-[#DFDDD5] text-[#1A1A18]'
        )}
      >
        {/* Modal Header */}
        <div
          className={cn(
            'px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-3 flex-shrink-0',
            darkModal ? 'bg-[#262823] border-[#3B3E36]' : 'bg-[#F5F4F0] border-[#DFDDD5]'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 rounded-2xl bg-[#1F1F1D] text-white flex items-center justify-center shadow-glow-accent">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                Generator de Click & Metronom
              </h2>
              <p className="text-[12px] opacity-70">
                Lookahead Web Audio live + Export offline WAV (16/24-bit) & MP4/M4A
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDarkModal(!darkModal)}
              title="Comută tema"
              className={cn(
                'p-2.5 min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center transition-colors',
                darkModal
                  ? 'border-[#3B3E36] bg-[#1C1D1A] text-[#D9CCA8]'
                  : 'border-[#DFDDD5] bg-white text-[#4A4944]'
              )}
            >
              {darkModal ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                clickLiveScheduler.stop()
                onClose()
              }}
              aria-label="Închide generatorul de click"
              className="p-2.5 min-w-[44px] min-h-[44px] rounded-2xl hover:bg-current/10 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Two-Zone Responsive Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6">
          {/* LEFT ZONE: Controls (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Tempo Control Card */}
            <div className={cn('p-4 rounded-2xl border space-y-3', cardCls)}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">
                  Tempo (20 – 300 BPM)
                </span>
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F4EFDE] hover:bg-[#D9CCA8] text-[#5A4814] border border-[#D9CCA8]/70 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <Hand className="w-4 h-4" /> Tap Tempo (T)
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => updateConfig({ bpm: Math.max(20, config.bpm - 1) })}
                  aria-label="Scade BPM"
                  className={cn(
                    'min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center active:scale-95 transition-all',
                    subInputCls
                  )}
                >
                  <Minus className="w-5 h-5" />
                </button>

                <div className="flex-1 flex flex-col items-center">
                  <div className="flex items-baseline gap-1.5">
                    <input
                      type="number"
                      min={20}
                      max={300}
                      aria-label="Valoare BPM"
                      value={config.bpm}
                      onChange={(e) => {
                        const v = Math.max(20, Math.min(300, Number(e.target.value) || 20))
                        updateConfig({ bpm: v })
                      }}
                      className="w-24 text-center text-4xl font-mono font-extrabold bg-transparent outline-none"
                    />
                    <span className="text-xs font-extrabold opacity-80">BPM</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateConfig({ bpm: Math.min(300, config.bpm + 1) })}
                  aria-label="Crește BPM"
                  className={cn(
                    'min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center active:scale-95 transition-all',
                    subInputCls
                  )}
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <input aria-label="Tempo"
                type="range"
                min={20}
                max={300}
                value={config.bpm}
                onChange={(e) => updateConfig({ bpm: Number(e.target.value) })}
                className="w-full accent-[#354659] cursor-pointer h-2"
              />

              {/* Accelerando / Ritardando Ramp */}
              <div className="pt-2 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.rampEnabled}
                    onChange={(e) => updateConfig({ rampEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#354659]"
                  />
                  <span>Accelerando / Ritardando gradual</span>
                </label>
                {config.rampEnabled && (
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="opacity-80">Până la:</span>
                    <input
                aria-label="Tempo final"
                      type="number"
                      min={20}
                      max={300}
                      value={config.rampEndBpm}
                      onChange={(e) =>
                        updateConfig({ rampEndBpm: Math.max(20, Math.min(300, Number(e.target.value) || 120)) })
                      }
                      className={cn('w-20 h-9 px-2 rounded-xl border font-mono text-center font-bold', subInputCls)}
                    />
                    <span className="opacity-80">BPM</span>
                  </div>
                )}
              </div>
            </div>

            {/* Time Signature & Subdivisions */}
            <div className={cn('p-4 rounded-2xl border space-y-3.5', cardCls)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">
                  Măsură (Time Signature)
                </span>
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                  <select
                    aria-label="Numărător"
                    value={config.numerator}
                    onChange={(e) => setNumerator(Number(e.target.value))}
                    className={cn('h-8 px-2 rounded-lg border', subInputCls)}
                  >
                    {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <span>/</span>
                  <select
                    aria-label="Numitor"
                    value={config.denominator}
                    onChange={(e) => updateConfig({ denominator: Number(e.target.value) as 2 | 4 | 8 | 16 })}
                    className={cn('h-8 px-2 rounded-lg border', subInputCls)}
                  >
                    {[2, 4, 8, 16].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {TIME_SIGNATURE_PRESETS.map((ts) => {
                  const isSel =
                    config.numerator === ts.numerator && config.denominator === ts.denominator
                  return (
                    <button
                      key={ts.label}
                      type="button"
                      onClick={() => {
                        updateConfig({ denominator: ts.denominator })
                        setNumerator(ts.numerator, ts.defaultAccents)
                      }}
                      className={cn(
                        'min-h-[40px] px-3.5 rounded-xl font-mono text-xs font-extrabold transition-all active:scale-95',
                        isSel
                          ? 'bg-[#354659] text-white shadow-xs'
                          : cn('border hover:border-[#8BA5BE]', subInputCls)
                      )}
                    >
                      {ts.label}
                    </button>
                  )
                })}
              </div>

              {/* Subdivisions + Swing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-current/10">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                    Subdiviziuni
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { v: 1, l: '♩ 1x' },
                        { v: 2, l: '♫ 2x' },
                        { v: 3, l: '³ 3x' },
                        { v: 4, l: '♬ 4x' },
                      ] as { v: SubdivisionType; l: string }[]
                    ).map((s) => (
                      <button
                        key={s.v}
                        type="button"
                        onClick={() => updateConfig({ subdivision: s.v })}
                        className={cn(
                          'min-h-[38px] rounded-xl text-xs font-bold transition-all',
                          config.subdivision === s.v
                            ? 'bg-[#3E463D] text-[#F2F1EC]'
                            : cn('border', subInputCls)
                        )}
                      >
                        {s.l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                    <span>Swing</span>
                    <span className="font-mono">{Math.round(config.swing * 100)}%</span>
                  </div>
                  <input
                aria-label="Swing"
                    type="range"
                    min={0}
                    max={75}
                    value={Math.round(config.swing * 100)}
                    disabled={config.subdivision !== 2 && config.subdivision !== 4}
                    onChange={(e) => updateConfig({ swing: Number(e.target.value) / 100 })}
                    className="w-full accent-[#3E463D] disabled:opacity-35 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Interactive Per-Beat Accent Editor */}
            <div className={cn('p-4 rounded-2xl border space-y-3', cardCls)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-extrabold uppercase tracking-wider opacity-80">
                  Accente pe Timp (tap pentru a schimba)
                </span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      applyAccentPreset(
                        Array.from({ length: config.numerator }, (_, i) => (i === 0 ? 3 : 1))
                      )
                    }
                    className={cn('px-2 py-1 rounded-lg text-[11px] font-bold border', subInputCls)}
                  >
                    Doar 1
                  </button>
                  {config.numerator >= 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        applyAccentPreset(
                          Array.from({ length: config.numerator }, (_, i) =>
                            i === 0 ? 3 : i === 2 ? 2 : 1
                          )
                        )
                      }
                      className={cn('px-2 py-1 rounded-lg text-[11px] font-bold border', subInputCls)}
                    >
                      1 & 3
                    </button>
                  )}
                  {config.numerator === 7 && (
                    <button
                      type="button"
                      onClick={() => applyAccentPreset([3, 1, 2, 1, 2, 1, 1])}
                      className={cn('px-2 py-1 rounded-lg text-[11px] font-bold border', subInputCls)}
                    >
                      7/8: 2+2+3
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(config.numerator, 8)}, minmax(0, 1fr))` }}>
                {Array.from({ length: config.numerator }, (_, idx) => {
                  const level: AccentLevel = config.accents[idx] ?? (idx === 0 ? 3 : 1)
                  const meta = ACCENT_META[level]
                  const isCurrentBeat =
                    isPlaying && !isPaused && activeBeat && !activeBeat.isCountIn && activeBeat.beat === idx
                  return (
                    <button
                      key={`acc-${idx}`}
                      type="button"
                      onClick={() => {
                        const nextLvl = cycleAccent(idx)
                        if (nextLvl === 3) clickLiveScheduler.previewVoice(config.accentVoice, 1)
                        else if (nextLvl === 2) clickLiveScheduler.previewVoice(config.normalVoice, 0.85)
                        else if (nextLvl === 1) clickLiveScheduler.previewVoice(config.normalVoice, 0.5)
                      }}
                      aria-label={`Timp ${idx + 1}: ${meta.label}`}
                      className={cn(
                        'min-h-[84px] p-1.5 rounded-2xl border flex flex-col items-center justify-end gap-1.5 transition-all active:scale-95',
                        subInputCls,
                        isCurrentBeat && 'ring-2 ring-[#354659] scale-[1.03]'
                      )}
                    >
                      <div
                        className={cn(
                          'w-full rounded-lg transition-all duration-150',
                          meta.height,
                          isCurrentBeat ? meta.activeColor : meta.idleColor
                        )}
                      />
                      <span className="font-mono text-[11px] font-extrabold">{idx + 1}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Sound Voices (Accent vs Normal) */}
            <div className={cn('p-4 rounded-2xl border space-y-3', cardCls)}>
              <span className="text-[12px] font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" /> Sunete Sintetizate (Accent & Timp Normal)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Accent Voice */}
                <div className={cn('p-3 rounded-xl border space-y-2', subInputCls)}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#A33E2F]">Timp Accentuat</span>
                    <select
                aria-label="Sunetul timpului accentuat"
                      value={config.accentVoice.sound}
                      onChange={(e) => {
                        const next = { ...config.accentVoice, sound: e.target.value as any }
                        updateConfig({ accentVoice: next })
                        clickLiveScheduler.previewVoice(next, 1)
                      }}
                      className="text-xs font-bold bg-transparent outline-none cursor-pointer"
                    >
                      {SOUND_VOICE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id} className="text-black">
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] opacity-80 font-bold">
                      <span>Înălțime (Pitch)</span>
                      <span className="font-mono">{Math.round(config.accentVoice.pitch * 100)}%</span>
                    </div>
                    <input
                aria-label="Înălțimea timpului accentuat"
                      type="range"
                      min={50}
                      max={200}
                      value={Math.round(config.accentVoice.pitch * 100)}
                      onChange={(e) =>
                        updateConfig({
                          accentVoice: { ...config.accentVoice, pitch: Number(e.target.value) / 100 },
                        })
                      }
                      className="w-full accent-[#354659]"
                    />
                  </div>
                </div>

                {/* Normal Voice */}
                <div className={cn('p-3 rounded-xl border space-y-2', subInputCls)}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#354659]">Timp Normal</span>
                    <select
                aria-label="Sunetul timpului normal"
                      value={config.normalVoice.sound}
                      onChange={(e) => {
                        const next = { ...config.normalVoice, sound: e.target.value as any }
                        updateConfig({ normalVoice: next })
                        clickLiveScheduler.previewVoice(next, 0.8)
                      }}
                      className="text-xs font-bold bg-transparent outline-none cursor-pointer"
                    >
                      {SOUND_VOICE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id} className="text-black">
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] opacity-80 font-bold">
                      <span>Înălțime (Pitch)</span>
                      <span className="font-mono">{Math.round(config.normalVoice.pitch * 100)}%</span>
                    </div>
                    <input
                aria-label="Înălțimea timpului normal"
                      type="range"
                      min={50}
                      max={200}
                      value={Math.round(config.normalVoice.pitch * 100)}
                      onChange={(e) =>
                        updateConfig({
                          normalVoice: { ...config.normalVoice, pitch: Number(e.target.value) / 100 },
                        })
                      }
                      className="w-full accent-[#354659]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Length, Count-In, End Silence & Presets */}
            <div className={cn('p-4 rounded-2xl border space-y-3', cardCls)}>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'bars', label: 'Măsuri' },
                    { id: 'seconds', label: 'Durată (s)' },
                    { id: 'infinite', label: 'Infinit (Live)' },
                  ] as const
                ).map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => updateConfig({ lengthMode: lm.id })}
                    className={cn(
                      'min-h-[38px] rounded-xl text-xs font-bold transition-all',
                      config.lengthMode === lm.id
                        ? 'bg-[#1F1F1D] text-[#FAF9F6]'
                        : cn('border', subInputCls)
                    )}
                  >
                    {lm.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {config.lengthMode === 'bars' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold opacity-80 uppercase">Măsuri</label>
                    <input
                aria-label="Număr de măsuri"
                      type="number"
                      min={1}
                      max={999}
                      value={config.bars}
                      onChange={(e) => updateConfig({ bars: Math.max(1, Number(e.target.value) || 1) })}
                      className={cn('w-full h-10 px-3 rounded-xl border font-mono font-bold text-xs', subInputCls)}
                    />
                  </div>
                )}
                {config.lengthMode === 'seconds' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold opacity-80 uppercase">Secunde</label>
                    <input
                aria-label="Durata în secunde"
                      type="number"
                      min={2}
                      max={1800}
                      value={config.durationSeconds}
                      onChange={(e) =>
                        updateConfig({ durationSeconds: Math.max(2, Math.min(1800, Number(e.target.value) || 10)) })
                      }
                      className={cn('w-full h-10 px-3 rounded-xl border font-mono font-bold text-xs', subInputCls)}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-80 uppercase">Count-in (măs.)</label>
                  <select
                aria-label="Măsuri de numărătoare"
                    value={config.countInBars}
                    onChange={(e) => updateConfig({ countInBars: Number(e.target.value) })}
                    className={cn('w-full h-10 px-2.5 rounded-xl border font-mono font-bold text-xs', subInputCls)}
                  >
                    {[0, 1, 2, 3, 4].map((c) => (
                      <option key={c} value={c}>
                        {c === 0 ? 'Fără' : `${c} ${c === 1 ? 'măsură' : 'măsuri'}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-80 uppercase">Pauză final (s)</label>
                  <input
                aria-label="Pauză la final, în secunde"
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    value={config.endSilenceSeconds}
                    onChange={(e) =>
                      updateConfig({ endSilenceSeconds: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })
                    }
                    className={cn('w-full h-10 px-3 rounded-xl border font-mono font-bold text-xs', subInputCls)}
                  />
                </div>
              </div>

              {/* Saved Presets */}
              <div className="pt-2.5 border-t border-current/10 space-y-2">
                <div className="flex gap-2">
                  <input aria-label="Salvează setarea ca preset"
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Salvează setarea ca preset..."
                    className={cn('flex-1 h-9 px-3 rounded-xl border text-xs font-medium', subInputCls)}
                  />
                  <button
                    type="button"
                    disabled={!presetName.trim()}
                    onClick={() => {
                      savePreset(presetName)
                      setPresetName('')
                    }}
                    className="px-3 h-9 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] disabled:opacity-40 text-[#F2F1EC] text-xs font-bold flex items-center gap-1"
                  >
                    <Bookmark className="w-3.5 h-3.5" /> Salvează
                  </button>
                </div>
                {presets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((p) => (
                      <div
                        key={p.id}
                        className={cn(
                          'inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-xl border text-[12px] font-bold',
                          subInputCls
                        )}
                      >
                        <button type="button" onClick={() => loadPreset(p.id)} className="hover:text-[#A33E2F]">
                          {p.name}
                        </button>
                        <button
                aria-label={`Șterge presetarea ${p.name}`}
                          type="button"
                          onClick={() => deletePreset(p.id)}
                          className="p-0.5 opacity-50 hover:opacity-100 hover:text-[#A33E2F]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT ZONE: Live Visualizer + Play + Offline Export (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Live Playback & Beat Pulse Card */}
            <div className={cn('p-5 rounded-3xl border flex flex-col items-center gap-5', cardCls)}>
              <div className="w-full flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'w-2.5 h-2.5 rounded-full',
                      isPlaying && !isPaused
                        ? 'bg-[#B84A39] animate-pulse'
                        : isPaused
                        ? 'bg-[#D9CCA8]'
                        : 'bg-[#9BB099]'
                    )}
                  />
                  {isPlaying && !isPaused
                    ? activeBeat?.isCountIn
                      ? `Count-In • Timp ${(activeBeat.beat ?? 0) + 1}`
                      : `Redă • Măsura ${(activeBeat?.bar ?? 0) + 1}`
                    : isPaused
                    ? 'Pauză'
                    : 'Oprit'}
                </span>
                <span className="font-mono text-[#354659]">
                  {activeBeat?.bpm ?? config.bpm} BPM • {config.numerator}/{config.denominator}
                </span>
              </div>

              {/* Beat Indicator Circles */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
                {Array.from({ length: config.numerator }, (_, i) => {
                  const isHit = isPlaying && !isPaused && activeBeat?.beat === i && activeBeat?.subIndex === 0
                  const accentLvl = config.accents[i] ?? 1
                  return (
                    <div
                      key={`dot-${i}`}
                      className={cn(
                        'w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs font-extrabold border-2 transition-all duration-75',
                        isHit
                          ? activeBeat?.isCountIn
                            ? 'bg-[#D9CCA8] border-[#8E7334] text-[#1A1A18] scale-125 shadow-lg'
                            : accentLvl === 3
                            ? 'bg-[#B84A39] border-[#354659] text-white scale-125 shadow-glow-accent'
                            : 'bg-[#354659] border-[#354659] text-white scale-115 shadow-md'
                          : cn('opacity-80', subInputCls)
                      )}
                    >
                      {i + 1}
                    </div>
                  )
                })}
              </div>

              {/* Big Unmissable Central Play / Pause / Stop Controls */}
              <div className="flex items-center gap-3 w-full">
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying && !isPaused) clickLiveScheduler.pause()
                    else clickLiveScheduler.start(config)
                  }}
                  className={cn(
                    'flex-1 min-h-[56px] rounded-2xl font-extrabold text-base flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-glow-accent',
                    isPlaying && !isPaused
                      ? 'bg-[#D9CCA8] hover:bg-[#C9B98C] text-[#1A1A18]'
                      : 'bg-[#1F1F1D] hover:bg-[#354659] text-white'
                  )}
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-5 h-5 fill-current" /> Pauză
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 fill-current" /> {isPaused ? 'Continuă' : 'Pornește Live'}
                    </>
                  )}
                </button>

                {isPlaying && (
                  <button
                    type="button"
                    onClick={() => clickLiveScheduler.stop()}
                    aria-label="Oprește"
                    className="min-w-[56px] min-h-[56px] rounded-2xl bg-[#1F1F1D] hover:bg-[#4A4944] text-[#FAF9F6] flex items-center justify-center transition-all active:scale-95"
                  >
                    <Square className="w-5 h-5 fill-current" />
                  </button>
                )}
              </div>

              {/* Master Volume & Mute */}
              <div className="w-full flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => updateConfig({ muted: !config.muted })}
                  aria-label={config.muted ? 'Activează sunetul' : 'Mut'}
                  className={cn('p-2.5 rounded-xl border', subInputCls, config.muted && 'text-[#A33E2F]')}
                >
                  {config.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                aria-label="Volum general"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(config.masterVolume * 100)}
                  onChange={(e) => updateConfig({ masterVolume: Number(e.target.value) / 100, muted: false })}
                  className="flex-1 accent-[#3E463D] cursor-pointer"
                />
                <span className="font-mono text-xs font-bold w-10 text-right">
                  {config.muted ? '0%' : `${Math.round(config.masterVolume * 100)}%`}
                </span>
              </div>

              <p className="text-[11px] opacity-80 font-semibold">
                Scurtături: <kbd className="px-1 py-0.5 rounded bg-current/10 font-mono">Spațiu</kbd> Play/Stop •{' '}
                <kbd className="px-1 py-0.5 rounded bg-current/10 font-mono">↑/↓</kbd> BPM •{' '}
                <kbd className="px-1 py-0.5 rounded bg-current/10 font-mono">T</kbd> Tap
              </p>
            </div>

            {/* Offline Export Card (WAV / MP4) */}
            <div className={cn('p-5 rounded-3xl border space-y-4 flex-1 flex flex-col', cardCls)}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-[#354659]" /> Export pentru alte programe
                </span>
                <span className="font-mono text-[12px] font-bold text-[#4A4944]">
                  ~{formatFileSize(exportEstimate.estimatedBytes)}
                </span>
              </div>

              {/* Format Switcher */}
              <div className="grid grid-cols-2 gap-1.5">
                {(['wav', 'm4a'] as ClickExportFormat[]).map((fmt) => {
                  const disabled = fmt === 'm4a' && mp4Supported === false
                  return (
                    <button
                      key={fmt}
                      type="button"
                      disabled={disabled}
                      onClick={() => setExportOpts((o) => ({ ...o, format: fmt }))}
                      className={cn(
                        'min-h-[42px] rounded-xl text-xs font-extrabold border transition-all',
                        disabled && 'opacity-40 cursor-not-allowed',
                        exportOpts.format === fmt
                          ? 'bg-[#354659] border-[#354659] text-white shadow-xs'
                          : subInputCls
                      )}
                    >
                      {fmt === 'wav' ? 'WAV (PCM Lossless)' : 'MP4 / M4A (AAC)'}
                    </button>
                  )
                })}
              </div>

              {mp4Supported === false && (
                <p className="text-[12px] text-[#6E5A28] bg-[#F4EFDE] px-3 py-2 rounded-xl font-medium">
                  Browserul curent nu suportă WebCodecs AAC pentru MP4 — folosește WAV (calitate studio necomprimată).
                </p>
              )}

              {/* Sample Rate / Bit Depth / Channels */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-80">Sample Rate</label>
                  <select
                aria-label="Rata de eșantionare"
                    value={exportOpts.sampleRate}
                    onChange={(e) =>
                      setExportOpts((o) => ({ ...o, sampleRate: Number(e.target.value) as 44100 | 48000 }))
                    }
                    className={cn('w-full h-9 px-2 rounded-xl border font-mono text-xs font-bold', subInputCls)}
                  >
                    <option value={44100}>44.1 kHz</option>
                    <option value={48000}>48 kHz</option>
                  </select>
                </div>

                {exportOpts.format === 'wav' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold opacity-80">Bit Depth</label>
                    <select
                aria-label="Adâncimea de biți"
                      value={exportOpts.bitDepth}
                      onChange={(e) =>
                        setExportOpts((o) => ({ ...o, bitDepth: Number(e.target.value) as 16 | 24 }))
                      }
                      className={cn('w-full h-9 px-2 rounded-xl border font-mono text-xs font-bold', subInputCls)}
                    >
                      <option value={16}>16-bit</option>
                      <option value={24}>24-bit</option>
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-bold opacity-80">Canale</label>
                  <select
                aria-label="Canale"
                    value={exportOpts.channels}
                    onChange={(e) =>
                      setExportOpts((o) => ({ ...o, channels: Number(e.target.value) as 1 | 2 }))
                    }
                    className={cn('w-full h-9 px-2 rounded-xl border font-mono text-xs font-bold', subInputCls)}
                  >
                    <option value={1}>Mono</option>
                    <option value={2}>Stereo</option>
                  </select>
                </div>
              </div>

              {/* Estimated summary */}
              <div className={cn('px-3 py-2 rounded-xl border text-[12px] flex items-center justify-between', subInputCls)}>
                <span className="font-mono truncate max-w-[65%] font-bold">{exportEstimate.filename}</span>
                <span className="font-mono opacity-75">{formatDuration(exportEstimate.durationSeconds)}</span>
              </div>

              {config.lengthMode === 'infinite' && (
                <p className="text-[11px] opacity-80">
                  Modul Infinit exportă implicit 32 de măsuri (alege „Măsuri” sau „Durată” pentru lungime exactă).
                </p>
              )}

              {/* Progress / Generate / Preview */}
              {isExporting ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-4 h-4 animate-spin text-[#A33E2F]" />
                      Se generează offline...
                    </span>
                    <span className="font-mono">{exportProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-current/10 overflow-hidden">
                    <div
                      className="h-full bg-[#B84A39] transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="w-full py-2 rounded-xl text-xs font-bold text-[#A33E2F] hover:bg-[#F7E9E5] transition-colors"
                  >
                    Anulează
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={exportEstimate.exceedsLimit}
                  onClick={handleGenerateExport}
                  className="w-full min-h-[46px] rounded-2xl bg-[#1F1F1D] hover:bg-[#354659] disabled:opacity-40 text-[#F2F1EC] font-extrabold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Download className="w-4 h-4" />
                  Generează Fișierul Audio
                </button>
              )}

              {exportError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-[#F7E9E5] text-[#8A3226] text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}

              {/* Preview Player + Download Button */}
              {exportResult && (
                <div className={cn('p-3 rounded-2xl border space-y-2.5 mt-auto', subInputCls)}>
                  <div className="flex items-center justify-between text-xs font-bold text-[#4A4944]">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Gata de descărcare!
                    </span>
                    <span className="font-mono text-[12px]">{formatFileSize(exportResult.sizeBytes)}</span>
                  </div>
                  <audio controls src={exportResult.url} className="w-full h-9" />
                  <button
                    type="button"
                    onClick={() => triggerAudioDownload(exportResult)}
                    className="w-full min-h-[44px] rounded-xl bg-[#354659] hover:bg-[#28384A] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
                  >
                    <Download className="w-4 h-4" /> Descarcă {exportResult.filename}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
