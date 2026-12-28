'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Square,
  Circle,
  Repeat,
  Volume2,
  VolumeX,
  Plus,
  Download,
  Settings,
  Sliders,
  Music2,
  Upload,
  Trash2,
  Copy,
  ZoomIn,
  ZoomOut,
  X,
  FolderOpen,
  Undo2,
  Redo2,
  Sparkles,
  Scissors,
  Grid,
  Activity,
  Send,
  ArrowUpDown,
  Power,
  Check,
  Layers,
} from 'lucide-react'
import {
  type DawTrack,
  type DawClip,
  type DawMidiNote,
  type DawEffectType,
  type AutomationMode,
  type SynthPreset,
  type DawMasterRouter,
  STOCK_EFFECT_TEMPLATES,
  evalAutomationAtBeat,
  extractPeaks,
  generateProceduralPeaks,
  synthesizeSampleAssetBuffer,
  connectTrackEffectsChain,
  createDawMasterRouter,
  normalizeBuffer,
  reverseBuffer,
  fadeBuffer,
  gainBuffer,
  playSynthNote,
  playDawClick,
  exportDawMixToWav,
  exportSingleTrackToWav,
} from './dawEngine'
import { RotaryKnob } from './RotaryKnob'
import { isKeyboardFocused } from '@/lib/keyboard'
import { useHubStore } from '@/store/useHubStore'
import { cn } from '@/lib/utils'

const TOTAL_BEATS = 16
const CHROMATIC_NOTES = [
  { midi: 72, label: 'C5', black: false },
  { midi: 71, label: 'B4', black: false },
  { midi: 70, label: 'A#', black: true },
  { midi: 69, label: 'A4', black: false },
  { midi: 68, label: 'G#', black: true },
  { midi: 67, label: 'G4', black: false },
  { midi: 66, label: 'F#', black: true },
  { midi: 65, label: 'F4', black: false },
  { midi: 64, label: 'E4', black: false },
  { midi: 63, label: 'D#', black: true },
  { midi: 62, label: 'D4', black: false },
  { midi: 61, label: 'C#', black: true },
  { midi: 60, label: 'C4', black: false },
]

const makeId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`

const INITIAL_TRACKS: DawTrack[] = [
  {
    id: 'tr-pad',
    name: 'Warm Pad · G',
    kind: 'midi',
    color: '#8BA5BE',
    preset: 'pad',
    volume: 0.72,
    pan: -0.15,
    eqLow: 1,
    eqMid: -1,
    eqHigh: 2,
    sendReverb: 0.45,
    sendDelay: 0.15,
    routeMaster: true,
    routeBusA: true,
    muted: false,
    solo: false,
    armed: false,
    automationMode: 'read',
    showAutomation: true,
    automationParam: 'volume',
    automationVolume: [
      { id: 'ap1', beat: 0, value: 0.45 },
      { id: 'ap2', beat: 4, value: 0.85 },
      { id: 'ap3', beat: 12, value: 0.72 },
      { id: 'ap4', beat: 16, value: 0.55 },
    ],
    automationPan: [],
    effects: [
      { id: 'fx-pad-eq', ...STOCK_EFFECT_TEMPLATES.eq, params: STOCK_EFFECT_TEMPLATES.eq.params.map((p) => ({ ...p })) },
      { id: 'fx-pad-rev', ...STOCK_EFFECT_TEMPLATES.reverb, params: STOCK_EFFECT_TEMPLATES.reverb.params.map((p) => ({ ...p })) },
    ],
    clips: [
      {
        id: 'cl-pad-1',
        trackId: 'tr-pad',
        name: 'Gmaj7 · Atmos',
        startBeat: 0,
        lengthBeats: 4,
        gain: 0.85,
        peaks: generateProceduralPeaks(11, 56),
        originalPeaks: generateProceduralPeaks(11, 56),
        midiNotes: [
          { id: 'n1', midi: 67, step: 0, duration: 8, velocity: 0.72 },
          { id: 'n2', midi: 71, step: 0, duration: 8, velocity: 0.65 },
          { id: 'n3', midi: 62, step: 8, duration: 8, velocity: 0.74 },
          { id: 'n4', midi: 69, step: 8, duration: 8, velocity: 0.62 },
        ],
      },
      {
        id: 'cl-pad-2',
        trackId: 'tr-pad',
        name: 'Em7 → C',
        startBeat: 4,
        lengthBeats: 4,
        gain: 0.85,
        peaks: generateProceduralPeaks(29, 56),
        originalPeaks: generateProceduralPeaks(29, 56),
        midiNotes: [
          { id: 'n5', midi: 64, step: 0, duration: 8, velocity: 0.7 },
          { id: 'n6', midi: 71, step: 0, duration: 8, velocity: 0.62 },
          { id: 'n7', midi: 60, step: 8, duration: 8, velocity: 0.76 },
          { id: 'n8', midi: 67, step: 8, duration: 8, velocity: 0.68 },
        ],
      },
    ],
  },
  {
    id: 'tr-keys',
    name: 'Studio Keys',
    kind: 'midi',
    color: '#D9CCA8',
    preset: 'keys',
    volume: 0.8,
    pan: 0.12,
    eqLow: 0,
    eqMid: 1,
    eqHigh: 1,
    sendReverb: 0.25,
    sendDelay: 0.3,
    routeMaster: true,
    routeBusA: false,
    muted: false,
    solo: false,
    armed: false,
    automationMode: 'read',
    showAutomation: false,
    automationParam: 'volume',
    automationVolume: [],
    automationPan: [],
    effects: [
      { id: 'fx-keys-dly', ...STOCK_EFFECT_TEMPLATES.delay, params: STOCK_EFFECT_TEMPLATES.delay.params.map((p) => ({ ...p })) },
    ],
    clips: [
      {
        id: 'cl-keys-1',
        trackId: 'tr-keys',
        name: 'Intro Riff',
        startBeat: 0,
        lengthBeats: 4,
        gain: 0.9,
        peaks: generateProceduralPeaks(47, 56),
        originalPeaks: generateProceduralPeaks(47, 56),
        midiNotes: [
          { id: 'k1', midi: 67, step: 0, duration: 2, velocity: 0.82 },
          { id: 'k2', midi: 71, step: 2, duration: 2, velocity: 0.72 },
          { id: 'k3', midi: 72, step: 4, duration: 2, velocity: 0.88 },
          { id: 'k4', midi: 69, step: 6, duration: 2, velocity: 0.74 },
          { id: 'k5', midi: 67, step: 8, duration: 2, velocity: 0.9 },
          { id: 'k6', midi: 64, step: 10, duration: 2, velocity: 0.68 },
          { id: 'k7', midi: 62, step: 12, duration: 4, velocity: 0.78 },
        ],
      },
    ],
  },
  {
    id: 'tr-bass',
    name: 'Sub Bass',
    kind: 'midi',
    color: '#8A9688',
    preset: 'bass',
    volume: 0.78,
    pan: 0,
    eqLow: 3,
    eqMid: 0,
    eqHigh: -2,
    sendReverb: 0,
    sendDelay: 0,
    routeMaster: true,
    routeBusA: true,
    muted: false,
    solo: false,
    armed: false,
    automationMode: 'read',
    showAutomation: false,
    automationParam: 'volume',
    automationVolume: [],
    automationPan: [],
    effects: [
      { id: 'fx-bass-comp', ...STOCK_EFFECT_TEMPLATES.compressor, params: STOCK_EFFECT_TEMPLATES.compressor.params.map((p) => ({ ...p })) },
    ],
    clips: [
      {
        id: 'cl-bass-1',
        trackId: 'tr-bass',
        name: 'Root Groove',
        startBeat: 0,
        lengthBeats: 4,
        gain: 0.92,
        peaks: generateProceduralPeaks(73, 56),
        originalPeaks: generateProceduralPeaks(73, 56),
        midiNotes: [
          { id: 'b1', midi: 67, step: 0, duration: 3, velocity: 0.9 },
          { id: 'b2', midi: 67, step: 4, duration: 2, velocity: 0.72 },
          { id: 'b3', midi: 64, step: 8, duration: 3, velocity: 0.86 },
          { id: 'b4', midi: 60, step: 12, duration: 4, velocity: 0.92 },
        ],
      },
    ],
  },
]

const AUTO_MODES: AutomationMode[] = ['read', 'touch', 'write']

export function StudioDaw() {
  const { audioAssets } = useHubStore()

  const [tracks, setTracks] = useState<DawTrack[]>(INITIAL_TRACKS)
  const [historyPast, setHistoryPast] = useState<DawTrack[][]>([])
  const [historyFuture, setHistoryFuture] = useState<DawTrack[][]>([])

  const [selectedTrackId, setSelectedTrackId] = useState<string>(INITIAL_TRACKS[0].id)
  const [selectedClipId, setSelectedClipId] = useState<string>(INITIAL_TRACKS[1].clips[0].id)
  const [bpm, setBpm] = useState(84)
  const [bpmDraft, setBpmDraft] = useState('84')
  const [beatsPerBar, setBeatsPerBar] = useState<4 | 3 | 6>(4)
  const [masterVolume, setMasterVolume] = useState(0.84)
  const [masterLimiter, setMasterLimiter] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [loopEnabled, setLoopEnabled] = useState(true)
  const [metronomeOn, setMetronomeOn] = useState(true)
  const [playheadBeat, setPlayheadBeat] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [dockTab, setDockTab] = useState<'midi' | 'editor' | 'mixer' | 'routing'>('midi')
  const [sideTab, setSideTab] = useState<'fx' | 'files' | 'ai'>('fx')
  const [showSidePanel, setShowSidePanel] = useState(true)
  const [gridMode, setGridMode] = useState<'16' | '12'>('16')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [tuningHz, setTuningHz] = useState(440)
  const [sampleRate, setSampleRate] = useState(48000)
  const [latencyMode, setLatencyMode] = useState<'low' | 'balanced' | 'safe'>('balanced')
  const [isExporting, setIsExporting] = useState(false)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [autosaveTime, setAutosaveTime] = useState<string>('00:00')
  const [meterTick, setMeterTick] = useState(0)

  // AI Co-Pilot state
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiLog, setAiLog] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: 'Salut! Sunt co-inginerul OpenDAW. Încearcă: „setează 96 bpm”, „adaugă reverb”, „adaugă synth pluck”, „mute bass”, „solo keys”, „transpune +2”, „play”, „stop”, „limiter off” sau „export stems”.',
    },
  ])

  const audioCtxRef = useRef<AudioContext | null>(null)
  const routerRef = useRef<DawMasterRouter | null>(null)
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set())
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stepRef = useRef(0)
  const mediaRecRef = useRef<MediaRecorder | null>(null)
  const recChunksRef = useRef<Blob[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const tapTimesRef = useRef<number[]>([])
  const dragClipRef = useRef<{
    clipId: string
    trackId: string
    startX: number
    origBeat: number
    preSnapshot: DawTrack[]
    moved: boolean
  } | null>(null)
  const dragAutoPtRef = useRef<{
    trackId: string
    pointId: string
    param: 'volume' | 'pan'
    laneRect: DOMRect
    preSnapshot: DawTrack[]
    moved: boolean
  } | null>(null)

  useEffect(() => {
    setBpmDraft(String(bpm))
  }, [bpm])

  const notify = useCallback((msg: string) => {
    setStatusNotice(msg)
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = setTimeout(() => {
      setStatusNotice((cur) => (cur === msg ? null : cur))
    }, 2800)
  }, [])

  const commitTracks = useCallback((updater: (prev: DawTrack[]) => DawTrack[]) => {
    setTracks((prev) => {
      const next = updater(prev)
      setHistoryPast((p) => [...p.slice(-19), prev])
      setHistoryFuture([])
      return next
    })
  }, [])

  const undo = useCallback(() => {
    if (historyPast.length === 0) return
    const previous = historyPast[historyPast.length - 1]
    setHistoryPast((past) => past.slice(0, -1))
    setHistoryFuture((f) => [tracks, ...f.slice(0, 19)])
    setTracks(previous)
    notify('Undo aplicat')
  }, [historyPast, tracks, notify])

  const redo = useCallback(() => {
    if (historyFuture.length === 0) return
    const next = historyFuture[0]
    setHistoryFuture((future) => future.slice(1))
    setHistoryPast((p) => [...p.slice(-19), tracks])
    setTracks(next)
    notify('Redo aplicat')
  }, [historyFuture, tracks, notify])

  // Periodic autosave timestamp
  useEffect(() => {
    const stamp = () => {
      const d = new Date()
      setAutosaveTime(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      )
    }
    stamp()
    const id = setInterval(stamp, 30000)
    return () => clearInterval(id)
  }, [])

  const ensureCtx = useCallback(() => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const latencyHint: AudioContextLatencyCategory =
        latencyMode === 'low' ? 'interactive' : latencyMode === 'safe' ? 'playback' : 'balanced'
      try {
        audioCtxRef.current = new Ctx({ latencyHint })
      } catch {
        audioCtxRef.current = new Ctx()
      }
      routerRef.current = createDawMasterRouter(
        audioCtxRef.current,
        masterVolRef.current,
        masterLimiterRef.current
      )
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {})
    }
    if (!routerRef.current) {
      routerRef.current = createDawMasterRouter(
        audioCtxRef.current,
        masterVolRef.current,
        masterLimiterRef.current
      )
    }
    return audioCtxRef.current
  }, [latencyMode])

  const stopTransport = useCallback(() => {
    if (stepTimerRef.current) {
      clearInterval(stepTimerRef.current)
      stepTimerRef.current = null
    }
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop()
        src.disconnect()
      } catch {
        // Source already stopped
      }
    })
    activeSourcesRef.current.clear()
    setIsPlaying(false)
  }, [])

  // Keyboard shortcuts (Space = Play/Pause, Ctrl+Z/Shift+Z = Undo/Redo, Ctrl+Shift+Space = AI panel)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Space') {
        e.preventDefault()
        setShowSidePanel(true)
        setSideTab('ai')
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (e.code === 'Space' && !isKeyboardFocused(e.target)) {
        e.preventDefault()
        setIsPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const tracksRef = useRef(tracks)
  tracksRef.current = tracks
  const masterVolRef = useRef(masterVolume)
  masterVolRef.current = masterVolume
  const masterLimiterRef = useRef(masterLimiter)
  masterLimiterRef.current = masterLimiter
  const metroRef = useRef(metronomeOn)
  metroRef.current = metronomeOn
  const loopRef = useRef(loopEnabled)
  loopRef.current = loopEnabled
  const tuningRef = useRef(tuningHz)
  tuningRef.current = tuningHz
  const beatsPerBarRef = useRef(beatsPerBar)
  beatsPerBarRef.current = beatsPerBar
  const gridModeRef = useRef(gridMode)
  gridModeRef.current = gridMode

  // Sync live Master Volume & Master Limiter into the active Web Audio router immediately
  useEffect(() => {
    routerRef.current?.setMasterVolume(masterVolume)
  }, [masterVolume])

  useEffect(() => {
    routerRef.current?.setLimiterEnabled(masterLimiter)
  }, [masterLimiter])

  useEffect(() => {
    if (!isPlaying) return
    const ctx = ensureCtx()
    const router = routerRef.current!
    const stepsPerBar = gridMode === '12' ? 12 : 16
    const stepsPerBeat = stepsPerBar / 4
    const secPerBeat = 60 / bpm
    const secPerStep = secPerBeat / stepsPerBeat
    const stepMs = secPerStep * 1000
    const totalSteps = Math.round(TOTAL_BEATS * stepsPerBeat)

    stepTimerRef.current = setInterval(() => {
      const curStep = stepRef.current % totalSteps
      const beatPos = curStep / stepsPerBeat
      setPlayheadBeat(beatPos)
      setMeterTick((m) => m + 1)

      const now = ctx.currentTime

      if (metroRef.current && curStep % stepsPerBeat === 0) {
        const beatIndex = Math.round(beatPos)
        playDawClick(ctx, router.masterIn, beatIndex % beatsPerBarRef.current === 0, now)
      }

      const activeTracks = tracksRef.current
      const hasSolo = activeTracks.some((t) => t.solo)
      for (const tr of activeTracks) {
        if (tr.muted || (hasSolo && !tr.solo)) continue
        const hasAnyRoute =
          tr.routeMaster || tr.routeBusA || tr.sendReverb > 0.01 || tr.sendDelay > 0.01
        if (!hasAnyRoute) continue

        // Determine if this track has anything triggered on this step before building DSP graph
        let hasNoteOrAudio = false
        for (const clip of tr.clips) {
          const clipStartStep = Math.round(clip.startBeat * stepsPerBeat)
          const clipEndStep = clipStartStep + Math.round(clip.lengthBeats * stepsPerBeat)
          if (curStep >= clipStartStep && curStep < clipEndStep) {
            const relStep = (curStep - clipStartStep) % stepsPerBar
            if (clip.midiNotes?.some((n) => n.step === relStep)) {
              hasNoteOrAudio = true
              break
            }
            if (clip.audioBuffer && curStep === clipStartStep) {
              hasNoteOrAudio = true
              break
            }
          }
        }
        if (!hasNoteOrAudio) continue

        const liveVol = evalAutomationAtBeat(tr.automationVolume, beatPos, tr.volume)
        const livePan = evalAutomationAtBeat(tr.automationPan, beatPos, tr.pan)

        const trInput = ctx.createGain()
        const trVol = ctx.createGain()
        trVol.gain.value = Math.max(0, liveVol)
        const panNode = ctx.createStereoPanner()
        panNode.pan.value = Math.max(-1, Math.min(1, livePan))

        connectTrackEffectsChain(ctx, trInput, tr.effects || [], trVol)
        trVol.connect(panNode)

        if (tr.routeMaster) panNode.connect(router.masterIn)
        if (tr.routeBusA) panNode.connect(router.subBusAIn)
        if (tr.sendReverb > 0.01) {
          const revSend = ctx.createGain()
          revSend.gain.value = tr.sendReverb
          panNode.connect(revSend)
          revSend.connect(router.auxReverbIn)
        }
        if (tr.sendDelay > 0.01) {
          const dlySend = ctx.createGain()
          dlySend.gain.value = tr.sendDelay
          panNode.connect(dlySend)
          dlySend.connect(router.auxDelayIn)
        }

        for (const clip of tr.clips) {
          const clipStartStep = Math.round(clip.startBeat * stepsPerBeat)
          const clipEndStep = clipStartStep + Math.round(clip.lengthBeats * stepsPerBeat)
          if (curStep >= clipStartStep && curStep < clipEndStep) {
            const relStep = (curStep - clipStartStep) % stepsPerBar
            if (clip.midiNotes) {
              for (const n of clip.midiNotes) {
                if (n.step === relStep) {
                  playSynthNote(
                    ctx,
                    trInput,
                    n.midi,
                    now,
                    n.duration * secPerStep,
                    tr.preset || 'keys',
                    n.velocity * clip.gain,
                    tuningRef.current
                  )
                }
              }
            }
            if (clip.audioBuffer && curStep === clipStartStep) {
              const src = ctx.createBufferSource()
              src.buffer = clip.audioBuffer
              const g = ctx.createGain()
              g.gain.value = clip.gain
              src.connect(g)
              g.connect(trInput)
              activeSourcesRef.current.add(src)
              src.onended = () => {
                activeSourcesRef.current.delete(src)
                try {
                  src.disconnect()
                  g.disconnect()
                } catch {
                  // Already disconnected
                }
              }
              src.start(now)
            }
          }
        }
      }

      const nextStep = curStep + 1
      if (nextStep >= totalSteps) {
        if (loopRef.current) stepRef.current = 0
        else {
          stopTransport()
          stepRef.current = 0
          setPlayheadBeat(0)
        }
      } else {
        stepRef.current = nextStep
      }
    }, stepMs)

    return () => {
      if (stepTimerRef.current) {
        clearInterval(stepTimerRef.current)
        stepTimerRef.current = null
      }
    }
  }, [isPlaying, bpm, gridMode, ensureCtx, stopTransport])

  useEffect(() => {
    return () => {
      stopTransport()
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current)
        noticeTimerRef.current = null
      }
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        try {
          mediaRecRef.current.stop()
        } catch {
          // Ignore recorder stop error on unmount
        }
      }
      routerRef.current?.disconnect()
      routerRef.current = null
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {})
        audioCtxRef.current = null
      }
    }
  }, [stopTransport])

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) || tracks[0]
  const selectedClip = tracks
    .flatMap((t) => t.clips)
    .find((c) => c.id === selectedClipId)
  const selectedClipTrack = tracks.find((t) => t.id === selectedClip?.trackId)

  const handleTogglePlay = () => {
    if (isPlaying) stopTransport()
    else {
      ensureCtx()
      setIsPlaying(true)
    }
  }

  const handleStop = () => {
    stopTransport()
    stepRef.current = 0
    setPlayheadBeat(0)
    if (isRecording && mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop()
      setIsRecording(false)
    }
  }

  const handleToggleRecord = async () => {
    if (isRecording) {
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        mediaRecRef.current.stop()
      }
      setIsRecording(false)
      return
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      notify('Înregistrarea microfonului nu este suportată în acest browser.')
      return
    }
    try {
      const targetTrack = tracks.find((t) => t.armed) || selectedTrack || tracks[0]
      if (!targetTrack) {
        notify('Adaugă un track înainte de înregistrare.')
        return
      }
      const targetTrackId = targetTrack.id
      const recordStartBeat = Math.max(0, Math.min(TOTAL_BEATS - 2, Math.floor(playheadBeat)))

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!targetTrack.armed) {
        setTracks((prev) => prev.map((t) => (t.id === targetTrackId ? { ...t, armed: true } : t)))
      }
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : ''
      const rec = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream)
      recChunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) recChunksRef.current.push(e.data)
      }
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (recChunksRef.current.length === 0) {
          notify('Înregistrarea a fost goală.')
          return
        }
        const blob = new Blob(recChunksRef.current, { type: preferredMime || 'audio/webm' })
        const arr = await blob.arrayBuffer()
        const ctx = ensureCtx()
        try {
          const decoded = await ctx.decodeAudioData(arr)
          const peaks = extractPeaks(decoded, 64)
          const lenBeats = Math.max(
            1,
            Math.min(TOTAL_BEATS - recordStartBeat, Math.round((decoded.duration * bpm) / 60))
          )
          const newClip: DawClip = {
            id: makeId('rec'),
            trackId: targetTrackId,
            name: 'Mic Take',
            startBeat: recordStartBeat,
            lengthBeats: lenBeats,
            gain: 0.9,
            peaks,
            originalPeaks: [...peaks],
            audioBuffer: decoded,
            originalBuffer: decoded,
          }
          commitTracks((prev) =>
            prev.map((t) =>
              t.id === targetTrackId ? { ...t, clips: [...t.clips, newClip] } : t
            )
          )
          setSelectedTrackId(targetTrackId)
          setSelectedClipId(newClip.id)
          notify(`Take microfon adăugat pe „${targetTrack.name}”!`)
        } catch {
          notify('Eroare la decodarea microfonului.')
        }
      }
      mediaRecRef.current = rec
      rec.start()
      setIsRecording(true)
      notify(`REC activ pe „${targetTrack.name}”...`)
    } catch {
      setIsRecording(false)
      notify('Permisiunea pentru microfon nu a fost acordată.')
    }
  }

  const handleTapTempo = () => {
    const now = performance.now()
    const recent = [...tapTimesRef.current.filter((t) => now - t < 2400), now]
    tapTimesRef.current = recent
    if (recent.length >= 2) {
      const diffs = recent.slice(1).map((t, i) => t - recent[i])
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length
      setBpm(Math.max(40, Math.min(220, Math.round(60000 / avg))))
    }
  }

  const handleAddTrack = (kind: 'midi' | 'audio' | 'stem', preset: SynthPreset = 'pluck') => {
    const id = makeId('tr')
    const count = tracks.length + 1
    const color = kind === 'stem' ? '#8BA5BE' : kind === 'audio' ? '#D9CCA8' : '#8A9688'
    const newTrack: DawTrack = {
      id,
      name:
        kind === 'stem'
          ? `Stem ${count}`
          : kind === 'audio'
            ? `Audio ${count}`
            : `${preset.toUpperCase()} ${count}`,
      kind,
      color,
      preset: kind === 'midi' ? preset : undefined,
      volume: 0.78,
      pan: 0,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 0,
      sendReverb: 0.2,
      sendDelay: 0.1,
      routeMaster: true,
      routeBusA: false,
      muted: false,
      solo: false,
      armed: false,
      automationMode: 'read',
      showAutomation: false,
      automationParam: 'volume',
      automationVolume: [],
      automationPan: [],
      effects: [
        {
          id: makeId('fx'),
          ...STOCK_EFFECT_TEMPLATES.eq,
          params: STOCK_EFFECT_TEMPLATES.eq.params.map((p) => ({ ...p })),
        },
      ],
      clips:
        kind === 'midi'
          ? [
              {
                id: makeId('cl'),
                trackId: id,
                name: 'MIDI Pattern',
                startBeat: 0,
                lengthBeats: 4,
                gain: 0.85,
                peaks: generateProceduralPeaks(count * 19, 48),
                originalPeaks: generateProceduralPeaks(count * 19, 48),
                midiNotes: [],
              },
            ]
          : [],
    }
    commitTracks((prev) => [...prev, newTrack])
    setSelectedTrackId(id)
    if (newTrack.clips[0]) setSelectedClipId(newTrack.clips[0].id)
  }

  const handleImportAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const ctx = ensureCtx()
      const arr = await file.arrayBuffer()
      const decoded = await ctx.decodeAudioData(arr)
      const peaks = extractPeaks(decoded, 72)
      const newTrackId = makeId('tr-imp')
      const newClipId = makeId('cl-imp')
      const lenBeats = Math.max(2, Math.min(16, Math.round((decoded.duration * bpm) / 60)))
      const newTrack: DawTrack = {
        id: newTrackId,
        name: file.name.replace(/\.[^/.]+$/, '').slice(0, 18),
        kind: 'stem',
        color: '#8BA5BE',
        volume: 0.82,
        pan: 0,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        sendReverb: 0.15,
        sendDelay: 0,
        routeMaster: true,
        routeBusA: true,
        muted: false,
        solo: false,
        armed: false,
        automationMode: 'read',
        showAutomation: false,
        automationParam: 'volume',
        automationVolume: [],
        automationPan: [],
        effects: [],
        clips: [
          {
            id: newClipId,
            trackId: newTrackId,
            name: file.name.replace(/\.[^/.]+$/, ''),
            startBeat: 0,
            lengthBeats: lenBeats,
            gain: 0.9,
            peaks,
            originalPeaks: [...peaks],
            audioBuffer: decoded,
            originalBuffer: decoded,
          },
        ],
      }
      commitTracks((prev) => [...prev, newTrack])
      setSelectedTrackId(newTrackId)
      setSelectedClipId(newClipId)
      notify(`Importat: ${file.name}`)
    } catch {
      notify('Nu am putut decoda fișierul audio.')
    }
    e.target.value = ''
  }

  const updateTrack = (id: string, patch: Partial<DawTrack>) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        const next: DawTrack = { ...t, ...patch }
        // Real TOUCH / WRITE live automation capture when moving Volume or Pan while playing
        if (isPlaying && (t.automationMode === 'touch' || t.automationMode === 'write')) {
          const snappedBeat = Math.max(0, Math.min(TOTAL_BEATS, Math.round(playheadBeat * 4) / 4))
          if (typeof patch.volume === 'number') {
            const filtered = next.automationVolume.filter(
              (p) => Math.abs(p.beat - snappedBeat) > 0.12
            )
            next.automationVolume = [
              ...filtered,
              { id: makeId('ap'), beat: snappedBeat, value: patch.volume },
            ]
          }
          if (typeof patch.pan === 'number') {
            const filtered = next.automationPan.filter(
              (p) => Math.abs(p.beat - snappedBeat) > 0.12
            )
            next.automationPan = [
              ...filtered,
              { id: makeId('ap'), beat: snappedBeat, value: patch.pan },
            ]
          }
        }
        return next
      })
    )
  }

  const deleteTrack = (trackId: string) => {
    const remaining = tracks.filter((x) => x.id !== trackId)
    commitTracks((prev) => prev.filter((x) => x.id !== trackId))
    if (selectedTrackId === trackId) {
      const nextTrack = remaining[0]
      setSelectedTrackId(nextTrack?.id || '')
      setSelectedClipId(nextTrack?.clips[0]?.id || '')
    }
    notify('Track șters')
  }

  const deleteClip = (trackId: string, clipId: string) => {
    commitTracks((prev) =>
      prev.map((tk) =>
        tk.id === trackId ? { ...tk, clips: tk.clips.filter((c) => c.id !== clipId) } : tk
      )
    )
    if (selectedClipId === clipId) {
      const fallbackClip = tracks
        .flatMap((t) => t.clips)
        .find((c) => c.id !== clipId)
      setSelectedClipId(fallbackClip?.id || '')
    }
    notify('Clip șters')
  }

  const handleAddEmptyClipAtBeat = (track: DawTrack, beat: number) => {
    const startBeat = Math.max(0, Math.min(TOTAL_BEATS - 2, Math.floor(beat * 2) / 2))
    const lengthBeats = Math.min(4, TOTAL_BEATS - startBeat)
    const clipId = makeId('cl')
    const defaultNotes: DawMidiNote[] | undefined =
      track.kind === 'midi'
        ? [
            { id: makeId('mn'), midi: 60, step: 0, duration: 4, velocity: 0.78 },
            { id: makeId('mn'), midi: 64, step: 4, duration: 4, velocity: 0.74 },
            { id: makeId('mn'), midi: 67, step: 8, duration: 4, velocity: 0.8 },
          ]
        : undefined
    const peaks = generateProceduralPeaks(Math.floor(Math.random() * 900) + 17, 56)
    const newClip: DawClip = {
      id: clipId,
      trackId: track.id,
      name: track.kind === 'midi' ? 'MIDI Clip' : 'Audio Clip',
      startBeat,
      lengthBeats,
      gain: 0.88,
      peaks,
      originalPeaks: [...peaks],
      midiNotes: defaultNotes,
      originalMidiNotes: defaultNotes ? defaultNotes.map((n) => ({ ...n })) : undefined,
    }
    commitTracks((prev) =>
      prev.map((t) => (t.id === track.id ? { ...t, clips: [...t.clips, newClip] } : t))
    )
    setSelectedTrackId(track.id)
    setSelectedClipId(clipId)
    notify(`Clip nou creat pe „${track.name}”`)
  }

  const handleAddHubAssetToTrack = async (
    asset: {
      id: string
      title: string
      kind: string
      bpm: number
      songKey: string
      dataUrl?: string
    },
    idx: number
  ) => {
    const targetTrack = selectedTrack || tracks[0]
    if (!targetTrack) {
      notify('Creează mai întâi un track.')
      return
    }
    notify(`Se încarcă „${asset.title}”...`)
    try {
      const ctx = ensureCtx()
      let buffer: AudioBuffer
      if (asset.dataUrl) {
        const res = await fetch(asset.dataUrl)
        const arr = await res.arrayBuffer()
        buffer = await ctx.decodeAudioData(arr)
      } else {
        const titleLower = asset.title.toLowerCase()
        const synthKind: 'stem' | 'click' | 'pad' | 'recording' =
          asset.kind === 'click' || titleLower.includes('click')
            ? 'click'
            : asset.kind === 'pad' || titleLower.includes('pad')
              ? 'pad'
              : asset.kind === 'demo' || asset.kind === 'recording'
                ? 'recording'
                : 'stem'
        buffer = await synthesizeSampleAssetBuffer({
          kind: synthKind,
          bpm: asset.bpm || bpm,
          songKey: asset.songKey || 'G',
          lengthBeats: 4,
          tuningHz,
          sampleRate,
        })
      }
      const peaks = extractPeaks(buffer, 64)
      const lenBeats = Math.max(2, Math.min(8, Math.round((buffer.duration * bpm) / 60)))
      const desiredStart = Math.max(0, Math.min(TOTAL_BEATS - lenBeats, Math.floor(playheadBeat)))
      const hasOverlap = (clips: DawClip[], start: number, len: number) =>
        clips.some((c) => start < c.startBeat + c.lengthBeats && start + len > c.startBeat)

      let freeStart: number | null = hasOverlap(targetTrack.clips, desiredStart, lenBeats)
        ? null
        : desiredStart
      if (freeStart === null) {
        const candidates = [
          ...targetTrack.clips.map((c) => Math.ceil(c.startBeat + c.lengthBeats)),
          0,
          ...Array.from({ length: Math.max(1, TOTAL_BEATS - lenBeats + 1) }, (_, b) => b),
        ]
        for (const b of candidates) {
          if (b >= 0 && b + lenBeats <= TOTAL_BEATS && !hasOverlap(targetTrack.clips, b, lenBeats)) {
            freeStart = b
            break
          }
        }
      }

      if (freeStart === null) {
        const stemTrackId = makeId('tr')
        const newClip: DawClip = {
          id: makeId('cl-st'),
          trackId: stemTrackId,
          name: asset.title,
          startBeat: 0,
          lengthBeats: lenBeats,
          gain: 0.88,
          peaks,
          originalPeaks: [...peaks],
          audioBuffer: buffer,
          originalBuffer: buffer,
        }
        const stemTrack: DawTrack = {
          id: stemTrackId,
          name: asset.title.slice(0, 20),
          kind: 'stem',
          color: '#8BA5BE',
          volume: 0.8,
          pan: 0,
          eqLow: 0,
          eqMid: 0,
          eqHigh: 0,
          muted: false,
          solo: false,
          armed: false,
          showAutomation: false,
          automationParam: 'volume',
          automationMode: 'read',
          automationVolume: [
            { id: makeId('ap'), beat: 0, value: 0.8 },
            { id: makeId('ap'), beat: TOTAL_BEATS, value: 0.8 },
          ],
          automationPan: [
            { id: makeId('ap'), beat: 0, value: 0.5 },
            { id: makeId('ap'), beat: TOTAL_BEATS, value: 0.5 },
          ],
          routeMaster: true,
          routeBusA: false,
          sendReverb: 0.2,
          sendDelay: 0.1,
          effects: [],
          clips: [newClip],
        }
        commitTracks((prev) => [...prev, stemTrack])
        setSelectedTrackId(stemTrackId)
        setSelectedClipId(newClip.id)
        notify(`Adăugat „${asset.title}” (audio real) pe canal nou`)
      } else {
        const newClip: DawClip = {
          id: makeId('cl-st'),
          trackId: targetTrack.id,
          name: asset.title,
          startBeat: freeStart,
          lengthBeats: lenBeats,
          gain: 0.88,
          peaks,
          originalPeaks: [...peaks],
          audioBuffer: buffer,
          originalBuffer: buffer,
        }
        commitTracks((prev) =>
          prev.map((t) =>
            t.id === targetTrack.id ? { ...t, clips: [...t.clips, newClip] } : t
          )
        )
        setSelectedTrackId(targetTrack.id)
        setSelectedClipId(newClip.id)
        notify(`Adăugat „${asset.title}” (audio real) pe „${targetTrack.name}”`)
      }
    } catch {
      const peaks = generateProceduralPeaks((idx + 1) * 31, 56)
      const newClip: DawClip = {
        id: makeId('cl-st'),
        trackId: targetTrack.id,
        name: asset.title,
        startBeat: 0,
        lengthBeats: 4,
        gain: 0.85,
        peaks,
        originalPeaks: [...peaks],
      }
      commitTracks((prev) =>
        prev.map((t) =>
          t.id === targetTrack.id ? { ...t, clips: [...t.clips, newClip] } : t
        )
      )
      setSelectedClipId(newClip.id)
      notify(`Adăugat „${asset.title}” pe track`)
    }
  }

  const addEffectToTrack = (trackId: string, type: DawEffectType) => {
    const targetId = tracks.some((t) => t.id === trackId) ? trackId : tracks[0]?.id
    if (!targetId) return
    const tpl = STOCK_EFFECT_TEMPLATES[type]
    const fx = {
      id: makeId('fx'),
      ...tpl,
      params: tpl.params.map((p) => ({ ...p })),
    }
    commitTracks((prev) =>
      prev.map((t) => (t.id === targetId ? { ...t, effects: [...t.effects, fx] } : t))
    )
    notify(`Adăugat ${tpl.label}`)
  }

  const updateEffectParam = (trackId: string, fxId: string, idx: number, value: number) => {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              effects: t.effects.map((fx) =>
                fx.id === fxId
                  ? {
                      ...fx,
                      params: fx.params.map((p, i) => (i === idx ? { ...p, value } : p)),
                    }
                  : fx
              ),
            }
          : t
      )
    )
  }

  const toggleEffectBypass = (trackId: string, fxId: string) => {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              effects: t.effects.map((fx) =>
                fx.id === fxId ? { ...fx, enabled: !fx.enabled } : fx
              ),
            }
          : t
      )
    )
  }

  const removeEffect = (trackId: string, fxId: string) => {
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === trackId ? { ...t, effects: t.effects.filter((fx) => fx.id !== fxId) } : t
      )
    )
  }

  const addAutomationPoint = (trackId: string, beat: number, value: number) => {
    const clampedBeat = Math.max(0, Math.min(TOTAL_BEATS, Math.round(beat * 4) / 4))
    commitTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t
        if (t.automationParam === 'pan') {
          return {
            ...t,
            automationPan: [
              ...t.automationPan,
              { id: makeId('ap'), beat: clampedBeat, value: Math.max(-1, Math.min(1, value)) },
            ],
          }
        }
        return {
          ...t,
          automationVolume: [
            ...t.automationVolume,
            { id: makeId('ap'), beat: clampedBeat, value: Math.max(0, Math.min(1, value)) },
          ],
        }
      })
    )
  }

  const removeAutomationPoint = (trackId: string, pointId: string) => {
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              automationVolume: t.automationVolume.filter((p) => p.id !== pointId),
              automationPan: t.automationPan.filter((p) => p.id !== pointId),
            }
          : t
      )
    )
  }

  /* Split Selected Clip at Current Playhead */
  const handleSplitClipAtPlayhead = () => {
    if (!selectedClip) return
    const splitBeat = Math.round(playheadBeat * 2) / 2
    if (
      splitBeat <= selectedClip.startBeat + 0.5 ||
      splitBeat >= selectedClip.startBeat + selectedClip.lengthBeats - 0.5
    ) {
      // If playhead isn't inside clip, split cleanly in the middle
      const midLen = Math.max(1, Math.floor((selectedClip.lengthBeats / 2) * 2) / 2)
      if (selectedClip.lengthBeats < 2) {
        notify('Clipul este prea scurt pentru split.')
        return
      }
      const leftPeaks = selectedClip.peaks.slice(0, Math.max(8, Math.floor(selectedClip.peaks.length / 2)))
      const rightPeaks = selectedClip.peaks.slice(Math.floor(selectedClip.peaks.length / 2))
      const leftClip: DawClip = {
        ...selectedClip,
        lengthBeats: midLen,
        peaks: leftPeaks,
        originalPeaks: [...leftPeaks],
      }
      const rightClip: DawClip = {
        ...selectedClip,
        id: makeId('cl'),
        name: `${selectedClip.name} (2)`,
        startBeat: selectedClip.startBeat + midLen,
        lengthBeats: selectedClip.lengthBeats - midLen,
        peaks: rightPeaks.length > 0 ? rightPeaks : [...leftPeaks],
        originalPeaks: rightPeaks.length > 0 ? [...rightPeaks] : [...leftPeaks],
        midiNotes: selectedClip.midiNotes?.map((n) => ({ ...n, id: makeId('mn') })),
      }
      commitTracks((prev) =>
        prev.map((t) =>
          t.id === selectedClip.trackId
            ? { ...t, clips: t.clips.flatMap((c) => (c.id === selectedClip.id ? [leftClip, rightClip] : [c])) }
            : t
        )
      )
      notify(`Split aplicat la mijlocul clipului „${selectedClip.name}”`)
      return
    }
    const leftLen = splitBeat - selectedClip.startBeat
    const rightLen = selectedClip.lengthBeats - leftLen
    const ratio = leftLen / selectedClip.lengthBeats
    const splitPeakIdx = Math.max(4, Math.min(selectedClip.peaks.length - 4, Math.round(selectedClip.peaks.length * ratio)))
    const leftPeaks = selectedClip.peaks.slice(0, splitPeakIdx)
    const rightPeaks = selectedClip.peaks.slice(splitPeakIdx)
    const leftClip: DawClip = {
      ...selectedClip,
      lengthBeats: leftLen,
      peaks: leftPeaks,
      originalPeaks: [...leftPeaks],
    }
    const rightClip: DawClip = {
      ...selectedClip,
      id: makeId('cl'),
      name: `${selectedClip.name} (2)`,
      startBeat: splitBeat,
      lengthBeats: rightLen,
      peaks: rightPeaks,
      originalPeaks: [...rightPeaks],
      midiNotes: selectedClip.midiNotes?.map((n) => ({ ...n, id: makeId('mn') })),
    }
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === selectedClip.trackId
          ? { ...t, clips: t.clips.flatMap((c) => (c.id === selectedClip.id ? [leftClip, rightClip] : [c])) }
          : t
      )
    )
    notify(`Split aplicat la beat ${splitBeat}`)
  }

  /* Destructive Clip Editor Operations (Audible for BOTH AudioBuffer & MIDI clips) */
  const applyClipDsp = (op: 'normalize' | 'reverse' | 'fadeIn' | 'fadeOut' | 'gainUp' | 'gainDown' | 'reset') => {
    if (!selectedClip) return
    const ctx = ensureCtx()
    const totalGridSteps = gridMode === '12' ? 12 : 16
    commitTracks((prev) =>
      prev.map((t) => ({
        ...t,
        clips: t.clips.map((c) => {
          if (c.id !== selectedClip.id) return c
          if (op === 'reset') {
            return {
              ...c,
              audioBuffer: c.originalBuffer || c.audioBuffer,
              peaks: c.originalPeaks ? [...c.originalPeaks] : c.peaks,
              midiNotes: c.originalMidiNotes
                ? c.originalMidiNotes.map((n) => ({ ...n }))
                : c.midiNotes,
              gain: 0.9,
            }
          }
          if (c.audioBuffer) {
            const nextBuf =
              op === 'normalize'
                ? normalizeBuffer(ctx, c.audioBuffer)
                : op === 'reverse'
                  ? reverseBuffer(ctx, c.audioBuffer)
                  : op === 'fadeIn'
                    ? fadeBuffer(ctx, c.audioBuffer, 'in')
                    : op === 'fadeOut'
                      ? fadeBuffer(ctx, c.audioBuffer, 'out')
                      : gainBuffer(ctx, c.audioBuffer, op === 'gainUp' ? 3 : -3)
            return {
              ...c,
              audioBuffer: nextBuf,
              peaks: extractPeaks(nextBuf, 64),
              gain:
                op === 'gainUp'
                  ? Math.min(1.5, +(c.gain * 1.12).toFixed(2))
                  : op === 'gainDown'
                    ? Math.max(0.2, +(c.gain * 0.88).toFixed(2))
                    : c.gain,
            }
          }
          // Real audible MIDI + visual peaks update
          const baseMidi = c.originalMidiNotes ?? (c.midiNotes ? c.midiNotes.map((n) => ({ ...n })) : undefined)
          let nextMidi = c.midiNotes ? c.midiNotes.map((n) => ({ ...n })) : undefined
          const p = [...c.peaks]
          if (op === 'reverse') {
            p.reverse()
            if (nextMidi) {
              nextMidi = nextMidi.map((n) => ({
                ...n,
                step: Math.max(0, totalGridSteps - 1 - n.step),
              }))
            }
          } else if (op === 'normalize') {
            const max = Math.max(0.01, ...p)
            for (let i = 0; i < p.length; i++) p[i] = Math.min(0.98, p[i] / max)
            if (nextMidi && nextMidi.length > 0) {
              const maxVel = Math.max(0.1, ...nextMidi.map((n) => n.velocity))
              nextMidi = nextMidi.map((n) => ({
                ...n,
                velocity: Math.min(1, +(n.velocity * (0.95 / maxVel)).toFixed(2)),
              }))
            }
          } else if (op === 'fadeIn') {
            const n = Math.max(1, Math.floor(p.length * 0.35))
            for (let i = 0; i < n; i++) p[i] *= i / n
            if (nextMidi) {
              nextMidi = nextMidi.map((note) => {
                const factor = Math.max(0.2, Math.min(1, (note.step + 1) / (totalGridSteps * 0.6)))
                return { ...note, velocity: +(note.velocity * factor).toFixed(2) }
              })
            }
          } else if (op === 'fadeOut') {
            const n = Math.max(1, Math.floor(p.length * 0.35))
            for (let i = 0; i < n; i++) p[p.length - 1 - i] *= i / n
            if (nextMidi) {
              nextMidi = nextMidi.map((note) => {
                const remaining = Math.max(1, totalGridSteps - note.step)
                const factor = Math.max(0.2, Math.min(1, remaining / (totalGridSteps * 0.6)))
                return { ...note, velocity: +(note.velocity * factor).toFixed(2) }
              })
            }
          } else if (op === 'gainUp') {
            for (let i = 0; i < p.length; i++) p[i] = Math.min(1, p[i] * 1.25)
            if (nextMidi) {
              nextMidi = nextMidi.map((n) => ({
                ...n,
                velocity: Math.min(1, +(n.velocity * 1.18).toFixed(2)),
              }))
            }
          } else if (op === 'gainDown') {
            for (let i = 0; i < p.length; i++) p[i] = Math.max(0.06, p[i] * 0.78)
            if (nextMidi) {
              nextMidi = nextMidi.map((n) => ({
                ...n,
                velocity: Math.max(0.15, +(n.velocity * 0.82).toFixed(2)),
              }))
            }
          }
          return {
            ...c,
            peaks: p,
            midiNotes: nextMidi,
            originalMidiNotes: baseMidi,
            gain:
              op === 'gainUp'
                ? Math.min(1.5, +(c.gain + 0.15).toFixed(2))
                : op === 'gainDown'
                  ? Math.max(0.2, +(c.gain - 0.15).toFixed(2))
                  : c.gain,
          }
        }),
      }))
    )
    notify(`Aplicat: ${op.toUpperCase()}`)
  }

  const handleExportMix = async () => {
    setIsExporting(true)
    notify('Se randează Master Mix (WAV)...')
    try {
      const blob = await exportDawMixToWav({
        tracks,
        bpm,
        totalBeats: TOTAL_BEATS,
        masterVolume,
        masterLimiter,
        includeMetronome: false,
        beatsPerBar,
        stepsPerBar: gridMode === '12' ? 12 : 16,
        tuningHz,
        sampleRate,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `SetlistMaster-Mix-${bpm}BPM.wav`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      notify('Master Mix WAV descărcat!')
    } catch {
      notify('Eroare la exportul WAV.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportStems = async () => {
    const active = tracks.filter((t) => !t.muted)
    if (active.length === 0) {
      notify('Niciun track activ — dezactivează Mute pe cel puțin un canal.')
      return
    }
    setIsExporting(true)
    notify(`Export ${active.length} stem-uri WAV...`)
    try {
      for (const tr of active) {
        const blob = await exportSingleTrackToWav({
          track: tr,
          bpm,
          totalBeats: TOTAL_BEATS,
          stepsPerBar: gridMode === '12' ? 12 : 16,
          tuningHz,
          sampleRate,
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `Stem-${tr.name.replace(/\s+/g, '_')}.wav`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 4000)
      }
      notify(`${active.length} stem-uri exportate!`)
    } catch {
      notify('Eroare la exportul stem-urilor.')
    } finally {
      setIsExporting(false)
    }
  }

  /* AI Co-Pilot Natural-Language DAW Action Engine */
  const handleAiSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = aiPrompt.trim()
    if (!raw) return
    const q = raw.toLowerCase()
    let reply = ''

    const findTrackInQuery = () =>
      tracks.find(
        (t) =>
          q.includes(t.name.toLowerCase()) ||
          t.name
            .toLowerCase()
            .split(/\s+/)
            .some((w) => w.length >= 3 && q.includes(w))
      ) || selectedTrack

    const bpmMatch =
      q.match(/(\d{2,3})\s*bpm/) || q.match(/tempo\s*(\d{2,3})/) || q.match(/seteaz[ăa]\s*(\d{2,3})/)
    const transposeMatch = q.match(/transpun\w*\s*([+-]?\d+)/)

    if (bpmMatch) {
      const val = Math.max(40, Math.min(220, Number(bpmMatch[1])))
      setBpm(val)
      reply = `Am setat tempo-ul proiectului la ${val} BPM.`
    } else if (transposeMatch) {
      const st = Math.max(-12, Math.min(12, Number(transposeMatch[1])))
      if (activeMidiClip) {
        transposeMidiClip(st)
        reply = `Am transpus clipul MIDI „${activeMidiClip.name}” cu ${st > 0 ? `+${st}` : st} semitonuri.`
      } else {
        reply = 'Selectează un clip MIDI din timeline pentru a-l transpune.'
      }
    } else if (q.includes('play') || q.includes('porne')) {
      ensureCtx()
      setIsPlaying(true)
      reply = 'Am pornit redarea (Play).'
    } else if (q.includes('stop') || q.includes('opre')) {
      handleStop()
      reply = 'Am oprit redarea și am resetat playhead-ul.'
    } else if (q.includes('undo')) {
      undo()
      reply = 'Am aplicat Undo.'
    } else if (q.includes('redo')) {
      redo()
      reply = 'Am aplicat Redo.'
    } else if (q.includes('limiter')) {
      const next = q.includes('off') || q.includes('oprit') ? false : q.includes('on') || q.includes('pornit') ? true : !masterLimiter
      setMasterLimiter(next)
      reply = `Master Limiter este acum ${next ? 'ON' : 'OFF'}.`
    } else if (q.includes('loop')) {
      setLoopEnabled((l) => !l)
      reply = `Modul Loop este acum ${!loopEnabled ? 'activat' : 'dezactivat'}.`
    } else if ((q.includes('sterge') || q.includes('șterge') || q.includes('clear')) && q.includes('fx')) {
      if (selectedTrack) {
        commitTracks((prev) =>
          prev.map((t) => (t.id === selectedTrack.id ? { ...t, effects: [] } : t))
        )
        reply = `Am golit lanțul FX de pe „${selectedTrack.name}”.`
      }
    } else if (q.includes('eq')) {
      addEffectToTrack(selectedTrackId, 'eq')
      reply = `Am adăugat Studio EQ pe „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('reverb')) {
      addEffectToTrack(selectedTrackId, 'reverb')
      reply = `Am adăugat Hall Reverb pe track-ul „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('delay')) {
      addEffectToTrack(selectedTrackId, 'delay')
      reply = `Am adăugat Stereo Delay pe „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('comp')) {
      addEffectToTrack(selectedTrackId, 'compressor')
      reply = `Am inserat Bus Compressor pe „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('filter') || q.includes('filtru')) {
      addEffectToTrack(selectedTrackId, 'filter')
      reply = `Am inserat LP Filter pe „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('satur') || q.includes('warm') || q.includes('tape')) {
      addEffectToTrack(selectedTrackId, 'saturator')
      reply = `Am adăugat Tape Warmth pe „${selectedTrack?.name || 'track'}”.`
    } else if (q.includes('adaug') || q.includes('crea') || q.includes('nou')) {
      if (q.includes('pad')) {
        handleAddTrack('midi', 'pad')
        reply = 'Am creat un canal nou MIDI Warm Pad.'
      } else if (q.includes('bass')) {
        handleAddTrack('midi', 'bass')
        reply = 'Am creat un canal nou MIDI Sub Bass.'
      } else if (q.includes('keys') || q.includes('pian')) {
        handleAddTrack('midi', 'keys')
        reply = 'Am creat un canal nou MIDI Keys.'
      } else if (q.includes('stem') || q.includes('audio')) {
        handleAddTrack('stem')
        reply = 'Am creat un canal nou Stem.'
      } else {
        handleAddTrack('midi', 'pluck')
        reply = 'Am creat un canal nou MIDI Synth Pluck.'
      }
    } else if (q.includes('pluck') || q.includes('synth')) {
      handleAddTrack('midi', 'pluck')
      reply = 'Am creat un canal nou MIDI Synth Pluck.'
    } else if (q.includes('solo')) {
      const target = findTrackInQuery()
      if (target) {
        updateTrack(target.id, { solo: !target.solo })
        reply = `Track-ul „${target.name}” are acum Solo ${target.solo ? 'dezactivat' : 'activat'}.`
      } else {
        reply = 'Nu am găsit niciun track pentru Solo.'
      }
    } else if (q.includes('mute') || q.includes('unmute')) {
      const target = findTrackInQuery()
      if (target) {
        const nextMuted = q.includes('unmute') ? false : !target.muted
        updateTrack(target.id, { muted: nextMuted })
        reply = `Track-ul „${target.name}” este acum ${nextMuted ? 'pe Mute' : 'activ'}.`
      } else {
        reply = 'Nu am găsit niciun track corespunzător.'
      }
    } else if (q.includes('export') && q.includes('stem')) {
      handleExportStems()
      reply = 'Am pornit exportul stem-urilor individuale WAV.'
    } else if (q.includes('export')) {
      handleExportMix()
      reply = 'Am pornit exportul Master Mix WAV.'
    } else if (q.includes('click') || q.includes('metronom')) {
      setMetronomeOn((m) => !m)
      reply = `Metronomul este acum ${!metronomeOn ? 'pornit' : 'oprit'}.`
    } else {
      reply =
        'Comenzi rapide: „setează 96 bpm”, „adaugă reverb/delay/eq/filter/comp”, „adaugă synth pluck/pad/keys”, „mute bass”, „solo keys”, „transpune +2”, „limiter off”, „play/stop” sau „export stems”.'
    }

    setAiLog((prev) => [
      ...prev,
      { role: 'user', text: raw },
      { role: 'assistant', text: reply },
    ])
    setAiPrompt('')
  }

  const activeMidiClip =
    selectedClip && Array.isArray(selectedClip.midiNotes) ? selectedClip : null
  const activeMidiTrack = tracks.find((t) => t.id === activeMidiClip?.trackId)

  const toggleMidiCell = (midi: number, step: number) => {
    if (!activeMidiClip) return
    const ctx = ensureCtx()
    const router = routerRef.current
    const exists = (activeMidiClip.midiNotes || []).find(
      (n) => n.midi === midi && n.step === step
    )
    let nextNotes: DawMidiNote[]
    if (exists) {
      nextNotes = (activeMidiClip.midiNotes || []).filter((n) => n.id !== exists.id)
    } else {
      playSynthNote(
        ctx,
        router ? router.masterIn : ctx.destination,
        midi,
        ctx.currentTime,
        0.22,
        activeMidiTrack?.preset || 'keys',
        0.72,
        tuningHz
      )
      nextNotes = [
        ...(activeMidiClip.midiNotes || []),
        { id: makeId('mn'), midi, step, duration: 2, velocity: 0.78 },
      ]
    }
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === activeMidiClip.trackId
          ? {
              ...t,
              clips: t.clips.map((c) =>
                c.id === activeMidiClip.id ? { ...c, midiNotes: nextNotes } : c
              ),
            }
          : t
      )
    )
  }

  const setStepVelocity = (step: number, nextVel: number) => {
    if (!activeMidiClip) return
    const clamped = Math.max(0.12, Math.min(1, +nextVel.toFixed(2)))
    const hasNotes = (activeMidiClip.midiNotes || []).some((n) => n.step === step)
    if (!hasNotes) return
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === activeMidiClip.trackId
          ? {
              ...t,
              clips: t.clips.map((c) =>
                c.id === activeMidiClip.id
                  ? {
                      ...c,
                      midiNotes: (c.midiNotes || []).map((n) =>
                        n.step === step ? { ...n, velocity: clamped } : n
                      ),
                    }
                  : c
              ),
            }
          : t
      )
    )
  }

  const transposeMidiClip = (semitones: number) => {
    if (!activeMidiClip) return
    commitTracks((prev) =>
      prev.map((t) =>
        t.id === activeMidiClip.trackId
          ? {
              ...t,
              clips: t.clips.map((c) =>
                c.id === activeMidiClip.id
                  ? {
                      ...c,
                      midiNotes: (c.midiNotes || []).map((n) => ({
                        ...n,
                        midi: Math.max(48, Math.min(84, n.midi + semitones)),
                      })),
                    }
                  : c
              ),
            }
          : t
      )
    )
    notify(`Transpus ${semitones > 0 ? `+${semitones}` : semitones} st`)
  }

  const bar = Math.floor(playheadBeat / beatsPerBar) + 1
  const beat = Math.floor(playheadBeat % beatsPerBar) + 1
  const beatWidthPx = 68 * zoom
  const stepsCount = gridMode === '12' ? 12 : 16
  const commitBpmDraft = () => {
    const parsed = Number(bpmDraft)
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(40, Math.min(220, Math.round(parsed)))
      setBpm(clamped)
      setBpmDraft(String(clamped))
    } else {
      setBpmDraft(String(bpm))
    }
  }
  const cycleMeter = () => {
    setBeatsPerBar((cur) => (cur === 4 ? 3 : cur === 3 ? 6 : 4))
  }

  return (
    <div className="h-full w-full min-w-0 flex flex-col bg-[#111110] text-[#FAF9F6] select-none overflow-hidden relative">
      {/* TOP PROFESSIONAL TRANSPORT BAR */}
      <header className="px-3.5 py-2.5 bg-[#1F1F1D] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 pr-2.5 border-r border-white/12">
            <span className="px-1.5 py-0.5 rounded bg-[#8E7334]/25 text-[#D9CCA8] font-mono text-[11px] font-bold uppercase tracking-[0.1em]">
              VIP
            </span>
            <span className="text-[13.5px] font-extrabold tracking-[-0.02em]">
              OpenDAW
            </span>
          </div>

          <div className="flex items-center gap-1 pr-2 border-r border-white/10">
            <button
              type="button"
              onClick={undo}
              disabled={historyPast.length === 0}
              title="Undo (Ctrl+Z)"
              className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 flex items-center justify-center"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={historyFuture.length === 0}
              title="Redo (Ctrl+Shift+Z)"
              className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 flex items-center justify-center"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleStop}
              title="Stop"
              className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              title="Play / Pause (Space)"
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                isPlaying
                  ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                  : 'bg-[#354659] hover:bg-[#43586F] text-[#FAF9F6]'
              )}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleToggleRecord}
              title="Record Microphone"
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                isRecording
                  ? 'bg-[#9E473E] text-white animate-pulse'
                  : 'bg-white/[0.06] hover:bg-[#9E473E]/30 text-[#D9CCA8]'
              )}
            >
              <Circle className="w-3 h-3 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => setLoopEnabled((l) => !l)}
              title="Loop"
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                loopEnabled
                  ? 'bg-[#8BA5BE]/25 text-[#8BA5BE] border border-[#8BA5BE]/40'
                  : 'bg-white/[0.06] text-[#A5A29A]'
              )}
            >
              <Repeat className="w-3 h-3" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1 rounded-lg bg-[#111110] border border-white/10 font-mono text-[11px]">
            <span className="text-[#D9CCA8] tabular-nums font-bold">
              {String(bar).padStart(2, '0')} : {String(beat).padStart(2, '0')}
            </span>
            <span className="w-px h-3 bg-white/15" />
            <input
              type="text"
              inputMode="numeric"
              aria-label="BPM"
              value={bpmDraft}
              onChange={(e) => setBpmDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              onBlur={commitBpmDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitBpmDraft()
                  e.currentTarget.blur()
                }
              }}
              style={{ color: '#FAF9F6' }}
              className="w-10 bg-transparent text-[#FAF9F6] font-bold text-center focus:outline-none tabular-nums"
            />
            <button
              type="button"
              onClick={handleTapTempo}
              title="Tap Tempo"
              className="text-[11px] text-[#8BA5BE] hover:text-white uppercase"
            >
              BPM
            </button>
            <span className="w-px h-3 bg-white/15" />
            <button
              type="button"
              onClick={cycleMeter}
              title="Schimbă măsura (4/4, 3/4, 6/8)"
              className="text-[#A5A29A] hover:text-[#FAF9F6] transition-colors"
            >
              {beatsPerBar === 6 ? '6/8' : `${beatsPerBar}/4`}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMetronomeOn((m) => !m)}
            className={cn(
              'px-2.5 h-8 rounded-lg text-[11px] font-bold border transition-colors',
              metronomeOn
                ? 'bg-[#8E7334]/20 border-[#8E7334]/45 text-[#D9CCA8]'
                : 'bg-white/[0.04] border-white/10 text-[#A5A29A]'
            )}
          >
            Click
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-mono text-[#8A9688] mr-1">
            <Check className="w-3 h-3" /> {autosaveTime}
          </span>
          <div className="hidden md:flex items-center gap-0.5 bg-white/[0.06] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
              title="Zoom Out"
              className="p-1.5 rounded hover:bg-white/10"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.2).toFixed(1)))}
              title="Zoom In"
              className="p-1.5 rounded hover:bg-white/10"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowSidePanel((v) => !v)}
            title="Toggle FX / Files / AI Inspector"
            className={cn(
              'px-2.5 h-8 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1',
              showSidePanel
                ? 'bg-[#354659] border-[#8BA5BE]/40 text-[#FAF9F6]'
                : 'bg-white/[0.05] border-white/10 text-[#C8C5BA]'
            )}
          >
            <Sparkles className="w-3 h-3" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            title="Output Settings"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportStems}
            className="hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-[11px] font-bold items-center gap-1 disabled:opacity-50"
          >
            <Layers className="w-3 h-3" />
            Stems
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportMix}
            className="h-8 px-3 rounded-lg bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D] text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-60"
          >
            <Download className="w-3 h-3" />
            <span>Mix WAV</span>
          </button>
        </div>
      </header>

      {/* TRACK ADD SUB-BAR */}
      <div className="px-3.5 py-1.5 bg-[#1A1A18] border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAddTrack('midi', 'keys')}
            className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3 h-3" /> MIDI Keys
          </button>
          <button
            type="button"
            onClick={() => handleAddTrack('midi', 'pluck')}
            className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3 h-3" /> Pluck
          </button>
          <button
            type="button"
            onClick={() => handleAddTrack('stem')}
            className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3 h-3" /> Stem
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleImportAudio}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded bg-[#354659] hover:bg-[#43586F] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Upload className="w-3 h-3" /> Import Audio
          </button>
        </div>
        <span className="text-[11px] font-mono text-[#A5A29A] shrink-0">
          {tracks.length} ch · {sampleRate / 1000}kHz · {tuningHz}Hz · Ctrl+Shift+Space AI
        </span>
      </div>

      {/* MAIN WORKSPACE: TRACKS + TIMELINE + RIGHT INSPECTOR */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left Track Headers */}
        <div className="w-[215px] sm:w-[235px] shrink-0 bg-[#1A1A18] border-r border-white/10 overflow-y-auto pt-7">
          {tracks.map((tr) => {
            const selected = tr.id === selectedTrackId
            return (
              <div key={tr.id} className="border-b border-white/[0.08]">
                <div
                  onClick={() => setSelectedTrackId(tr.id)}
                  className={cn(
                    'h-[76px] px-3 py-2 flex flex-col justify-between cursor-pointer transition-colors',
                    selected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.03]'
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tr.color }}
                      />
                      <span className="text-[12px] font-bold truncate">{tr.name}</span>
                    </div>
                    <button
                      type="button"
                      title="Șterge track"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteTrack(tr.id)
                      }}
                      className="p-1 text-[#A5A29A] hover:text-[#9E473E]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateTrack(tr.id, { muted: !tr.muted })
                        }}
                        className={cn(
                          'w-5 h-5 rounded text-[11px] font-mono font-bold',
                          tr.muted ? 'bg-[#8E7334] text-[#FAF9F6]' : 'bg-white/[0.08] text-[#C8C5BA]'
                        )}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateTrack(tr.id, { solo: !tr.solo })
                        }}
                        className={cn(
                          'w-5 h-5 rounded text-[11px] font-mono font-bold',
                          tr.solo ? 'bg-[#8BA5BE] text-[#141413]' : 'bg-white/[0.08] text-[#C8C5BA]'
                        )}
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateTrack(tr.id, { armed: !tr.armed })
                        }}
                        className={cn(
                          'w-5 h-5 rounded text-[11px] font-mono font-bold',
                          tr.armed ? 'bg-[#9E473E] text-white' : 'bg-white/[0.08] text-[#C8C5BA]'
                        )}
                      >
                        R
                      </button>
                      <button
                        type="button"
                        title="Toggle Automation Lane"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateTrack(tr.id, { showAutomation: !tr.showAutomation })
                        }}
                        className={cn(
                          'w-5 h-5 rounded text-[11px] font-mono font-bold',
                          tr.showAutomation ? 'bg-[#D9CCA8] text-[#141413]' : 'bg-white/[0.08] text-[#C8C5BA]'
                        )}
                      >
                        A
                      </button>
                    </div>

                    <input
                aria-label={`Volum ${tr.name}`}
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={tr.volume}
                      onChange={(e) => updateTrack(tr.id, { volume: Number(e.target.value) })}
                      onClick={(e) => e.stopPropagation()}
                      className="w-16 min-w-0 accent-[#8BA5BE]"
                    />
                  </div>
                </div>

                {/* Automation Header Row */}
                {tr.showAutomation && (
                  <div className="h-[46px] px-3 bg-[#141413] border-t border-white/[0.06] flex items-center justify-between gap-1.5 text-[11px] font-mono">
                    <select
                aria-label={`Parametru automatizat pentru ${tr.name}`}
                      value={tr.automationParam}
                      onChange={(e) =>
                        updateTrack(tr.id, {
                          automationParam: e.target.value as 'volume' | 'pan',
                        })
                      }
                      className="bg-white/[0.06] border border-white/10 rounded px-1.5 py-0.5 text-[#D9CCA8] focus:outline-none"
                    >
                      <option value="volume">VOL</option>
                      <option value="pan">PAN</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = AUTO_MODES.indexOf(tr.automationMode)
                        updateTrack(tr.id, {
                          automationMode: AUTO_MODES[(idx + 1) % AUTO_MODES.length],
                        })
                      }}
                      className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8BA5BE] uppercase"
                    >
                      {tr.automationMode}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Center Timeline Grid + Clips + Live Automation Lanes */}
        <div className="flex-1 overflow-auto relative bg-[#141413] min-w-0">
          <div style={{ width: `${TOTAL_BEATS * beatWidthPx + 40}px` }} className="relative min-h-full">
            {/* Beat Ruler */}
            <div
              className="sticky top-0 z-20 h-7 bg-[#1A1A18] border-b border-white/10 flex cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const beatPos = Math.max(
                  0,
                  Math.min(TOTAL_BEATS - 0.25, (e.clientX - rect.left) / beatWidthPx)
                )
                stepRef.current = Math.round(beatPos * (stepsCount / 4))
                setPlayheadBeat(beatPos)
              }}
            >
              {Array.from({ length: TOTAL_BEATS }).map((_, i) => (
                <div
                  key={i}
                  style={{ width: `${beatWidthPx}px` }}
                  className="shrink-0 border-l border-white/10 px-1.5 flex items-center text-[11px] font-mono text-[#A5A29A]"
                >
                  {i % beatsPerBar === 0
                    ? `B${Math.floor(i / beatsPerBar) + 1}`
                    : `·${(i % beatsPerBar) + 1}`}
                </div>
              ))}
            </div>

            {/* Playhead */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#D9CCA8] z-30"
              style={{ left: `${playheadBeat * beatWidthPx}px` }}
            >
              <span className="absolute top-0 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#D9CCA8]" />
            </div>

            {/* Track Lanes */}
            {tracks.map((tr) => {
              const autoPts =
                tr.automationParam === 'pan' ? tr.automationPan : tr.automationVolume
              const sortedPts = [...autoPts].sort((a, b) => a.beat - b.beat)
              const mapY = (val: number) =>
                tr.automationParam === 'pan' ? (1 - (val + 1) / 2) * 38 + 4 : (1 - val) * 38 + 4

              return (
                <div key={tr.id} className="border-b border-white/[0.08]">
                  <div
                    onDoubleClick={(e) => {
                      if (e.target !== e.currentTarget) return
                      const rect = e.currentTarget.getBoundingClientRect()
                      const beatAt = (e.clientX - rect.left) / beatWidthPx
                      handleAddEmptyClipAtBeat(tr, beatAt)
                    }}
                    title="Double-click pe zonă liberă pentru a adăuga un clip nou"
                    className="relative h-[76px]"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px)',
                      backgroundSize: `${beatWidthPx}px 100%`,
                    }}
                  >
                    {tr.clips.map((clip) => {
                      const selected = clip.id === selectedClipId
                      return (
                        <div
                          key={clip.id}
                          onPointerDown={(e) => {
                            setSelectedClipId(clip.id)
                            setSelectedTrackId(tr.id)
                            dragClipRef.current = {
                              clipId: clip.id,
                              trackId: tr.id,
                              startX: e.clientX,
                              origBeat: clip.startBeat,
                              preSnapshot: tracksRef.current,
                              moved: false,
                            }
                            e.currentTarget.setPointerCapture(e.pointerId)
                          }}
                          onPointerMove={(e) => {
                            const drag = dragClipRef.current
                            if (!drag || drag.clipId !== clip.id) return
                            const deltaBeats = (e.clientX - drag.startX) / beatWidthPx
                            const snapped = Math.max(
                              0,
                              Math.min(
                                TOTAL_BEATS - clip.lengthBeats,
                                Math.round((drag.origBeat + deltaBeats) * 2) / 2
                              )
                            )
                            if (snapped !== drag.origBeat) {
                              drag.moved = true
                            }
                            setTracks((prev) =>
                              prev.map((tk) =>
                                tk.id === drag.trackId
                                  ? {
                                      ...tk,
                                      clips: tk.clips.map((c) =>
                                        c.id === drag.clipId ? { ...c, startBeat: snapped } : c
                                      ),
                                    }
                                  : tk
                              )
                            )
                          }}
                          onPointerUp={() => {
                            if (dragClipRef.current?.moved) {
                              const snap = dragClipRef.current.preSnapshot
                              setHistoryPast((p) => [...p.slice(-19), snap])
                              setHistoryFuture([])
                            }
                            dragClipRef.current = null
                          }}
                          onPointerCancel={() => {
                            dragClipRef.current = null
                          }}
                          style={{
                            left: `${clip.startBeat * beatWidthPx}px`,
                            width: `${clip.lengthBeats * beatWidthPx}px`,
                            borderColor: selected ? '#FAF9F6' : tr.color,
                          }}
                          className={cn(
                            'absolute top-2 bottom-2 rounded-xl border overflow-hidden cursor-grab active:cursor-grabbing flex flex-col justify-between p-1.5',
                            selected ? 'bg-[#354659]/60 shadow-lg z-10' : 'bg-white/[0.06]'
                          )}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                            <span className="truncate">{clip.name}</span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                title="Duplică clip"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  const clone: DawClip = {
                                    ...clip,
                                    id: makeId('cl'),
                                    startBeat: Math.min(
                                      TOTAL_BEATS - clip.lengthBeats,
                                      clip.startBeat + clip.lengthBeats
                                    ),
                                    midiNotes: clip.midiNotes
                                      ? clip.midiNotes.map((n) => ({ ...n, id: makeId('n') }))
                                      : undefined,
                                    originalMidiNotes: clip.originalMidiNotes
                                      ? clip.originalMidiNotes.map((n) => ({ ...n }))
                                      : undefined,
                                  }
                                  commitTracks((prev) =>
                                    prev.map((tk) =>
                                      tk.id === tr.id
                                        ? { ...tk, clips: [...tk.clips, clone] }
                                        : tk
                                    )
                                  )
                                  setSelectedClipId(clone.id)
                                  notify(`Clip duplicat: „${clip.name}”`)
                                }}
                                className="p-0.5 rounded hover:bg-white/20"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                title="Șterge clip"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  deleteClip(tr.id, clip.id)
                                }}
                                className="p-0.5 rounded hover:bg-[#9E473E]"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                          <div className="h-6 flex items-center gap-[1.5px] opacity-85">
                            {clip.peaks.slice(0, 38).map((p, idx) => (
                              <span
                                key={idx}
                                className="flex-1 rounded-full"
                                style={{
                                  height: `${Math.max(14, Math.round(p * 100))}%`,
                                  backgroundColor: tr.color,
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Interactive Breakpoint Automation Curve Lane */}
                  {tr.showAutomation && (
                    <div
                      onDoubleClick={(e) => {
                        if (e.target !== e.currentTarget) return
                        const rect = e.currentTarget.getBoundingClientRect()
                        const beatAt = (e.clientX - rect.left) / beatWidthPx
                        const normY = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
                        const val = tr.automationParam === 'pan' ? normY * 2 - 1 : normY
                        addAutomationPoint(tr.id, beatAt, val)
                      }}
                      title="Double-click pentru a adăuga punct · Trage punctele sau click pentru ștergere"
                      className="relative h-[46px] bg-[#111110] border-t border-white/[0.06] cursor-crosshair"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px)',
                        backgroundSize: `${beatWidthPx}px 100%`,
                      }}
                    >
                      <svg className="absolute inset-0 w-full h-full pointer-events-none">
                        {sortedPts.length >= 2 && (
                          <polyline
                            fill="none"
                            stroke={tr.automationParam === 'pan' ? '#8BA5BE' : '#D9CCA8'}
                            strokeWidth="1.75"
                            points={sortedPts
                              .map((p) => `${p.beat * beatWidthPx},${mapY(p.value)}`)
                              .join(' ')}
                          />
                        )}
                      </svg>
                      {sortedPts.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            const lane = e.currentTarget.parentElement
                            if (!lane) return
                            dragAutoPtRef.current = {
                              trackId: tr.id,
                              pointId: pt.id,
                              param: tr.automationParam,
                              laneRect: lane.getBoundingClientRect(),
                              preSnapshot: tracksRef.current,
                              moved: false,
                            }
                            e.currentTarget.setPointerCapture(e.pointerId)
                          }}
                          onPointerMove={(e) => {
                            const d = dragAutoPtRef.current
                            if (!d || d.pointId !== pt.id) return
                            d.moved = true
                            const nextBeat = Math.max(
                              0,
                              Math.min(
                                TOTAL_BEATS,
                                Math.round(((e.clientX - d.laneRect.left) / beatWidthPx) * 4) / 4
                              )
                            )
                            const normY =
                              1 - Math.max(0, Math.min(1, (e.clientY - d.laneRect.top) / d.laneRect.height))
                            const nextVal =
                              d.param === 'pan' ? +(normY * 2 - 1).toFixed(2) : +normY.toFixed(2)
                            setTracks((prev) =>
                              prev.map((tk) => {
                                if (tk.id !== d.trackId) return tk
                                if (d.param === 'pan') {
                                  return {
                                    ...tk,
                                    automationPan: tk.automationPan.map((p) =>
                                      p.id === d.pointId ? { ...p, beat: nextBeat, value: nextVal } : p
                                    ),
                                  }
                                }
                                return {
                                  ...tk,
                                  automationVolume: tk.automationVolume.map((p) =>
                                    p.id === d.pointId ? { ...p, beat: nextBeat, value: nextVal } : p
                                  ),
                                }
                              })
                            )
                          }}
                          onPointerUp={(e) => {
                            e.stopPropagation()
                            const d = dragAutoPtRef.current
                            dragAutoPtRef.current = null
                            if (d?.moved) {
                              setHistoryPast((p) => [...p.slice(-19), d.preSnapshot])
                              setHistoryFuture([])
                            } else {
                              removeAutomationPoint(tr.id, pt.id)
                            }
                          }}
                          onPointerCancel={() => {
                            dragAutoPtRef.current = null
                          }}
                          onDoubleClick={(e) => e.stopPropagation()}
                          title="Trage pentru a ajusta · Click pentru a șterge punctul"
                          style={{
                            left: `${pt.beat * beatWidthPx}px`,
                            top: `${mapY(pt.value)}px`,
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#FAF9F6] border border-[#D9CCA8] hover:scale-125 cursor-grab active:cursor-grabbing transition-transform"
                        />
                      ))}
                      {sortedPts.length === 0 && (
                        <span className="absolute inset-0 flex items-center px-3 text-[11px] font-mono text-[#A5A29A]/50 pointer-events-none">
                          Double-click pentru a adăuga puncte ({tr.automationParam.toUpperCase()})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* RIGHT INSPECTOR PANEL (Responsive: inline on lg+, slide-over drawer on smaller viewports) */}
        {showSidePanel && (
          <aside className="absolute lg:relative right-0 top-0 bottom-0 z-40 flex w-[278px] shrink-0 bg-[#1A1A18] border-l border-white/10 flex-col min-h-0 shadow-2xl lg:shadow-none">
            <div className="p-2 border-b border-white/[0.08] flex items-center gap-1">
              <div className="flex-1 grid grid-cols-3 gap-1">
                {[
                  { id: 'fx' as const, label: 'FX Rack', icon: Sliders },
                  { id: 'files' as const, label: 'Files', icon: FolderOpen },
                  { id: 'ai' as const, label: 'AI', icon: Sparkles },
                ].map((t) => {
                  const Icon = t.icon
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSideTab(t.id)}
                      className={cn(
                        'py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors',
                        sideTab === t.id
                          ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                          : 'text-[#A5A29A] hover:bg-white/[0.08] hover:text-white'
                      )}
                    >
                      <Icon className="w-3 h-3" />
                      {t.label}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => setShowSidePanel(false)}
                title="Închide Inspector"
                className="lg:hidden p-1.5 rounded-lg text-[#A5A29A] hover:text-white hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* FX RACK WITH ROTARY KNOBS */}
              {sideTab === 'fx' && selectedTrack && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase text-[#8BA5BE] truncate">
                      {selectedTrack.name}
                    </span>
                    <span className="text-[11px] font-mono text-[#A5A29A]">
                      {selectedTrack.effects.length} FX
                    </span>
                  </div>

                  {/* Add Effect Buttons */}
                  <div className="grid grid-cols-3 gap-1">
                    {(Object.keys(STOCK_EFFECT_TEMPLATES) as DawEffectType[]).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => addEffectToTrack(selectedTrack.id, type)}
                        className="py-1 rounded bg-white/[0.06] hover:bg-[#354659] text-[11px] font-bold uppercase tracking-wide transition-colors"
                      >
                        + {type}
                      </button>
                    ))}
                  </div>

                  {/* Active Effect Cards */}
                  <div className="space-y-2.5">
                    {selectedTrack.effects.map((fx) => (
                      <div
                        key={fx.id}
                        className={cn(
                          'rounded-xl border p-3 transition-opacity',
                          fx.enabled
                            ? 'bg-[#141413] border-white/12'
                            : 'bg-[#141413]/50 border-white/[0.05] opacity-55'
                        )}
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-[11px] font-bold text-[#FAF9F6]">
                            {fx.label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title={fx.enabled ? 'Bypass efect' : 'Activează efect'}
                              onClick={() => toggleEffectBypass(selectedTrack.id, fx.id)}
                              className={cn(
                                'p-1 rounded',
                                fx.enabled ? 'text-[#D9CCA8]' : 'text-[#A5A29A]'
                              )}
                            >
                              <Power className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Șterge efect"
                              onClick={() => removeEffect(selectedTrack.id, fx.id)}
                              className="p-1 text-[#A5A29A] hover:text-[#9E473E]"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-around gap-1">
                          {fx.params.map((p, idx) => (
                            <RotaryKnob
                              key={p.label}
                              label={p.label}
                              value={p.value}
                              min={p.min}
                              max={p.max}
                              unit={p.unit}
                              onChange={(val) =>
                                updateEffectParam(selectedTrack.id, fx.id, idx, val)
                              }
                              onReset={() => {
                                const defVal = STOCK_EFFECT_TEMPLATES[fx.type].params[idx]?.value
                                if (typeof defVal === 'number') {
                                  updateEffectParam(selectedTrack.id, fx.id, idx, defVal)
                                  notify(`Reset ${p.label} → ${defVal}${p.unit}`)
                                }
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* FILES & STEMS QUICK BROWSER */}
              {sideTab === 'files' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2 rounded-xl border border-dashed border-white/20 hover:border-[#8BA5BE] text-[11px] font-bold text-[#8BA5BE] inline-flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Importă fișier audio
                  </button>
                  {audioAssets.map((a, idx) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleAddHubAssetToTrack(a, idx)}
                      className="w-full p-2.5 rounded-xl bg-[#141413] border border-white/10 hover:border-[#D9CCA8] text-left transition-colors"
                    >
                      <p className="text-[11px] font-bold truncate">{a.title}</p>
                      <p className="text-[11px] font-mono text-[#A5A29A] mt-0.5">
                        {a.kind.toUpperCase()} · {a.bpm} BPM · Key {a.songKey}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {/* AI CO-PILOT */}
              {sideTab === 'ai' && (
                <div className="h-full flex flex-col gap-2.5">
                  <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                    {aiLog.map((entry, idx) => (
                      <div
                        key={idx}
                        className={cn(
                          'p-2.5 rounded-xl text-[11px] leading-relaxed',
                          entry.role === 'user'
                            ? 'bg-[#354659] text-[#FAF9F6] ml-4'
                            : 'bg-[#141413] border border-white/10 text-[#C8C5BA] mr-2'
                        )}
                      >
                        {entry.text}
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAiSubmit} className="flex items-center gap-1.5">
                    <input aria-label="Ex: adaugă reverb"
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Ex: adaugă reverb..."
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[#141413] border border-white/14 text-[11px] text-[#FAF9F6] focus:outline-none focus:border-[#D9CCA8]"
                    />
                    <button
                aria-label="Trimite"
                      type="submit"
                      className="w-8 h-8 rounded-lg bg-[#D9CCA8] text-[#141413] flex items-center justify-center shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM MULTI-TAB RACK: PIANO ROLL / CLIP EDITOR / MIXER / ROUTING MATRIX */}
      <div className="h-[252px] shrink-0 bg-[#1A1A18] border-t border-white/10 flex flex-col">
        <div className="px-3.5 py-1.5 border-b border-white/[0.08] flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1">
            {[
              { id: 'midi' as const, label: 'Piano Roll', icon: Music2 },
              { id: 'editor' as const, label: 'Clip Editor', icon: Scissors },
              { id: 'mixer' as const, label: 'Mixer & Master', icon: Sliders },
              { id: 'routing' as const, label: 'Routing Matrix', icon: Grid },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDockTab(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors',
                    dockTab === tab.id
                      ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                      : 'text-[#A5A29A] hover:bg-white/[0.08] hover:text-white'
                  )}
                >
                  <Icon className="w-3 h-3" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          {dockTab === 'midi' && activeMidiClip && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => transposeMidiClip(-1)}
                className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
              >
                <ArrowUpDown className="w-2.5 h-2.5" /> −1
              </button>
              <button
                type="button"
                onClick={() => transposeMidiClip(1)}
                className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
              >
                <ArrowUpDown className="w-2.5 h-2.5" /> +1
              </button>
              <button
                type="button"
                onClick={() => setGridMode((g) => (g === '16' ? '12' : '16'))}
                className="px-2 py-0.5 rounded bg-[#354659] text-[11px] font-mono font-bold"
              >
                {gridMode === '16' ? '1/16' : 'TRIP'}
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto p-3">
          {/* 1. CHROMATIC MIDI PIANO ROLL + VELOCITY LANE */}
          {dockTab === 'midi' &&
            (activeMidiClip ? (
              <div className="min-w-[680px] space-y-1">
                {CHROMATIC_NOTES.map((row) => (
                  <div key={row.midi} className="flex items-center gap-1">
                    <span
                      className={cn(
                        'w-10 text-[11px] font-mono text-right pr-2 rounded-l',
                        row.black ? 'text-[#8BA5BE] bg-black/30' : 'text-[#FAF9F6]/85'
                      )}
                    >
                      {row.label}
                    </span>
                    <div
                      className="flex-1 grid gap-0.5"
                      style={{
                        gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: stepsCount }).map((_, step) => {
                        const hit = (activeMidiClip.midiNotes || []).some(
                          (n) => n.midi === row.midi && n.step === step
                        )
                        const playCol =
                          isPlaying &&
                          Math.round(playheadBeat * (stepsCount / 4)) % stepsCount === step
                        return (
                          <button
                            key={step}
                            type="button"
                            onClick={() => toggleMidiCell(row.midi, step)}
                            className={cn(
                              'h-3.5 rounded-[3px] border transition-colors',
                              hit
                                ? 'bg-[#8BA5BE] border-[#FAF9F6]'
                                : playCol
                                  ? 'bg-white/[0.15] border-white/25'
                                  : row.black
                                    ? 'bg-black/35 border-white/[0.04]'
                                    : step % 4 === 0
                                      ? 'bg-white/[0.06] border-white/[0.08]'
                                      : 'bg-white/[0.025] border-white/[0.04]'
                            )}
                          />
                        )
                      })}
                    </div>
                  </div>
                ))}

                {/* Velocity Lane (interactive click/drag per step) */}
                <div className="flex items-end gap-1 pt-2 border-t border-white/[0.08]">
                  <span className="w-10 text-[11px] font-mono text-[#D9CCA8] text-right pr-2">
                    VEL
                  </span>
                  <div
                    className="flex-1 grid gap-0.5 h-8 items-end"
                    style={{
                      gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: stepsCount }).map((_, step) => {
                      const stepNotes = (activeMidiClip.midiNotes || []).filter(
                        (n) => n.step === step
                      )
                      const maxVel = stepNotes.reduce((acc, n) => Math.max(acc, n.velocity), 0)
                      const hasNotes = stepNotes.length > 0
                      return (
                        <button
                          key={step}
                          type="button"
                          disabled={!hasNotes}
                          title={
                            hasNotes
                              ? `Velocity pas ${step + 1}: ${Math.round(maxVel * 100)}% (click pentru ajustare)`
                              : `Pas ${step + 1}: fără note`
                          }
                          onClick={(e) => {
                            if (!hasNotes) return
                            const rect = e.currentTarget.getBoundingClientRect()
                            const rel = 1 - (e.clientY - rect.top) / Math.max(1, rect.height)
                            setStepVelocity(step, rel)
                          }}
                          className={cn(
                            'h-full flex items-end justify-center bg-white/[0.02] rounded-[2px] overflow-hidden transition-colors',
                            hasNotes
                              ? 'cursor-ns-resize hover:bg-white/[0.08]'
                              : 'cursor-default opacity-40'
                          )}
                        >
                          {hasNotes && (
                            <span
                              className="w-full rounded-t bg-[#D9CCA8] pointer-events-none"
                              style={{ height: `${Math.max(12, Math.round(maxVel * 100))}%` }}
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-[12px] text-[#A5A29A]">
                Selectează un clip MIDI din timeline pentru editare.
              </div>
            ))}

          {/* 2. DESTRUCTIVE AUDIO CLIP EDITOR */}
          {dockTab === 'editor' &&
            (selectedClip ? (
              <div className="h-full flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#D9CCA8]" />
                    <span className="text-[12.5px] font-bold">
                      {selectedClip.name}
                    </span>
                    <span className="text-[11px] font-mono text-[#A5A29A]">
                      {selectedClipTrack?.name} · GAIN {Math.round(selectedClip.gain * 100)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSplitClipAtPlayhead}
                      title="Taie clipul la poziția playhead-ului (sau la jumătate dacă playhead-ul e în afara clipului)"
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-[#354659]/60 border-[#8BA5BE]/50 text-[#FAF9F6] hover:bg-[#354659] inline-flex items-center gap-1 transition-colors"
                    >
                      <Scissors className="w-3 h-3" /> Split
                    </button>
                    {[
                      { id: 'normalize' as const, label: 'Normalize' },
                      { id: 'reverse' as const, label: 'Reverse' },
                      { id: 'fadeIn' as const, label: 'Fade In' },
                      { id: 'fadeOut' as const, label: 'Fade Out' },
                      { id: 'gainUp' as const, label: '+3 dB' },
                      { id: 'gainDown' as const, label: '−3 dB' },
                      { id: 'reset' as const, label: 'Reset' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => applyClipDsp(btn.id)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors',
                          btn.id === 'reset'
                            ? 'bg-white/[0.04] border-white/15 text-[#A5A29A] hover:text-white'
                            : 'bg-[#141413] border-white/12 text-[#FAF9F6] hover:border-[#D9CCA8] hover:text-[#D9CCA8]'
                        )}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Large Precision Waveform View */}
                <div className="flex-1 rounded-xl bg-[#111110] border border-white/10 p-4 flex items-center gap-[3px] min-h-[110px]">
                  {selectedClip.peaks.map((p, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-full transition-all duration-150"
                      style={{
                        height: `${Math.max(6, Math.round(p * 100))}%`,
                        backgroundColor: selectedClipTrack?.color || '#8BA5BE',
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-[12px] text-[#A5A29A]">
                Selectează un clip audio sau MIDI pentru editare distructivă.
              </div>
            ))}

          {/* 3. MIXER & MASTER BUS */}
          {dockTab === 'mixer' &&
            (() => {
              const hasSolo = tracks.some((t) => t.solo)
              return (
                <div className="flex gap-3 h-full overflow-x-auto pb-1">
                  {tracks.map((tr) => {
                    const isRouted =
                      tr.routeMaster || tr.routeBusA || tr.sendReverb > 0.01 || tr.sendDelay > 0.01
                    const isAudible = isPlaying && !tr.muted && (!hasSolo || tr.solo) && isRouted
                    const fakeLevel = isAudible
                      ? Math.round(28 + ((meterTick * 17 + tr.name.length * 13) % 58) * tr.volume)
                      : 6
                    return (
                      <div
                        key={tr.id}
                        className="w-[146px] shrink-0 rounded-xl bg-[#141413] border border-white/10 p-3 flex flex-col justify-between"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: tr.color }}
                          />
                          <span className="text-[11px] font-bold truncate">{tr.name}</span>
                        </div>

                        <div className="flex items-center gap-2.5 my-2 h-20">
                          <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
                            <div>
                              <span className="text-[11px] font-mono text-[#C8C5BA] block">
                                VOL {Math.round(tr.volume * 100)}%
                              </span>
                              <input aria-label={`Volum ${tr.name}`}
                                type="range"
                                min={0}
                                max={1}
                                step={0.02}
                                value={tr.volume}
                                onChange={(e) =>
                                  updateTrack(tr.id, { volume: Number(e.target.value) })
                                }
                                className="w-full min-w-0 accent-[#8BA5BE]"
                              />
                            </div>
                            <div>
                              <span className="text-[11px] font-mono text-[#A5A29A] block">
                                PAN {Math.round(tr.pan * 100)}
                              </span>
                              <input
                aria-label={`Panoramă ${tr.name}`}
                                type="range"
                                min={-1}
                                max={1}
                                step={0.05}
                                value={tr.pan}
                                onChange={(e) =>
                                  updateTrack(tr.id, { pan: Number(e.target.value) })
                                }
                                className="w-full min-w-0 accent-[#D9CCA8]"
                              />
                            </div>
                          </div>
                          <div className="w-2.5 h-full shrink-0 bg-white/[0.06] rounded-full overflow-hidden flex flex-col justify-end">
                            <div
                              className="w-full rounded-full transition-all duration-100"
                              style={{
                                height: `${fakeLevel}%`,
                                backgroundColor: tr.color,
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono text-[#A5A29A]">
                          <span>{tr.effects.filter((f) => f.enabled).length} FX</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateTrack(tr.id, { solo: !tr.solo })}
                              className={cn(
                                'px-1 rounded text-[11px] font-bold',
                                tr.solo
                                  ? 'bg-[#D9CCA8] text-[#141413]'
                                  : 'bg-white/[0.06] text-[#A5A29A] hover:text-white'
                              )}
                              title="Solo"
                            >
                              S
                            </button>
                            <button
                              type="button"
                              onClick={() => updateTrack(tr.id, { muted: !tr.muted })}
                              title="Mute"
                            >
                              {tr.muted ? (
                                <VolumeX className="w-3.5 h-3.5 text-[#8E7334]" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {/* MASTER BUS */}
                  <div className="w-[156px] shrink-0 rounded-xl bg-[#354659]/35 border border-[#8BA5BE]/45 p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold tracking-wide text-[#FAF9F6]">
                        MASTER
                      </span>
                      <span className="text-[11px] font-mono text-[#D9CCA8]">BUS</span>
                    </div>
                    <div className="space-y-2 my-2">
                      <div>
                        <label className="text-[11px] font-mono text-[#C8C5BA] block mb-1">
                          GAIN {Math.round(masterVolume * 100)}%
                        </label>
                        <input
                aria-label="Volum master"
                          type="range"
                          min={0}
                          max={1.2}
                          step={0.02}
                          value={masterVolume}
                          onChange={(e) => setMasterVolume(Number(e.target.value))}
                          className="w-full min-w-0 accent-[#D9CCA8]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setMasterLimiter((l) => !l)}
                        className={cn(
                          'w-full py-1 rounded text-[11px] font-mono font-bold border',
                          masterLimiter
                            ? 'bg-[#D9CCA8] text-[#141413] border-[#D9CCA8]'
                            : 'bg-white/[0.06] text-[#A5A29A] border-white/10'
                        )}
                      >
                        LIMITER {masterLimiter ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <span className="text-[11px] font-mono text-[#8BA5BE]">
                      {sampleRate / 1000}kHz · {latencyMode.toUpperCase()}
                    </span>
                  </div>
                </div>
              )
            })()}

          {/* 4. ROUTING PATCH MATRIX (Inspired by glenwrhodes/OpenDaw Matrix View) */}
          {dockTab === 'routing' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono border-collapse min-w-[540px]">
                <thead>
                  <tr className="text-[#A5A29A] border-b border-white/10">
                    <th className="text-left py-2 px-3 font-bold">TRACK / SOURCE</th>
                    <th className="text-center py-2 px-3 font-bold">MASTER OUT</th>
                    <th className="text-center py-2 px-3 font-bold">SUB BUS A</th>
                    <th className="text-center py-2 px-3 font-bold">AUX REVERB</th>
                    <th className="text-center py-2 px-3 font-bold">AUX DELAY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {tracks.map((tr) => (
                    <tr key={tr.id} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 px-3 flex items-center gap-2 font-sans font-bold text-[#FAF9F6]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: tr.color }}
                        />
                        {tr.name}
                      </td>
                      <td className="text-center py-2">
                        <button
                          type="button"
                          onClick={() => updateTrack(tr.id, { routeMaster: !tr.routeMaster })}
                          className={cn(
                            'w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors',
                            tr.routeMaster
                              ? 'bg-[#D9CCA8] border-[#D9CCA8] text-[#141413]'
                              : 'bg-white/[0.04] border-white/15'
                          )}
                        >
                          {tr.routeMaster && <span className="w-2 h-2 rounded-full bg-[#141413]" />}
                        </button>
                      </td>
                      <td className="text-center py-2">
                        <button
                          type="button"
                          onClick={() => updateTrack(tr.id, { routeBusA: !tr.routeBusA })}
                          className={cn(
                            'w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors',
                            tr.routeBusA
                              ? 'bg-[#8BA5BE] border-[#8BA5BE] text-[#141413]'
                              : 'bg-white/[0.04] border-white/15'
                          )}
                        >
                          {tr.routeBusA && <span className="w-2 h-2 rounded-full bg-[#141413]" />}
                        </button>
                      </td>
                      <td className="text-center py-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateTrack(tr.id, {
                              sendReverb: tr.sendReverb > 0.05 ? 0 : 0.4,
                            })
                          }
                          className={cn(
                            'w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors',
                            tr.sendReverb > 0.05
                              ? 'bg-[#354659] border-[#8BA5BE]'
                              : 'bg-white/[0.04] border-white/15'
                          )}
                        >
                          {tr.sendReverb > 0.05 && (
                            <span className="w-2 h-2 rounded-full bg-[#FAF9F6]" />
                          )}
                        </button>
                      </td>
                      <td className="text-center py-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateTrack(tr.id, {
                              sendDelay: tr.sendDelay > 0.05 ? 0 : 0.35,
                            })
                          }
                          className={cn(
                            'w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors',
                            tr.sendDelay > 0.05
                              ? 'bg-[#3E463D] border-[#9BB099]'
                              : 'bg-white/[0.04] border-white/15'
                          )}
                        >
                          {tr.sendDelay > 0.05 && (
                            <span className="w-2 h-2 rounded-full bg-[#FAF9F6]" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Floating Non-Wrapping Status Toast */}
      {statusNotice && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-5 right-5 z-[140] px-4 py-2 rounded-full bg-[#1F1F1D] border border-[#D9CCA8]/45 text-[#D9CCA8] font-mono text-[11px] font-bold shadow-2xl"
        >
          {statusNotice}
        </div>
      )}

      {/* OUTPUT & AUDIO SETTINGS MODAL */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[160] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[400px] rounded-[24px] bg-[#1F1F1D] border border-white/14 p-6 text-[#FAF9F6] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-extrabold">Setări audio</h3>
              <button
                aria-label="Închide setările"
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A5A29A] block mb-1.5">
                Sample Rate
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[44100, 48000].map((sr) => (
                  <button
                    key={sr}
                    type="button"
                    onClick={() => setSampleRate(sr)}
                    className={cn(
                      'py-2 rounded-xl text-[12px] font-mono font-bold border',
                      sampleRate === sr
                        ? 'bg-[#FAF9F6] text-[#1F1F1D] border-[#FAF9F6]'
                        : 'bg-white/[0.05] text-[#C8C5BA] border-white/10'
                    )}
                  >
                    {sr / 1000} kHz
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A5A29A] block mb-1.5">
                Master Tuning (A4)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[432, 440, 442].map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    onClick={() => setTuningHz(hz)}
                    className={cn(
                      'py-2 rounded-xl text-[12px] font-mono font-bold border',
                      tuningHz === hz
                        ? 'bg-[#354659] text-[#FAF9F6] border-[#8BA5BE]'
                        : 'bg-white/[0.05] text-[#C8C5BA] border-white/10'
                    )}
                  >
                    {hz} Hz
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A5A29A] block mb-1.5">
                Buffer / Latency Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'balanced', 'safe'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLatencyMode(mode)}
                    className={cn(
                      'py-2 rounded-xl text-[11px] font-mono font-bold uppercase border',
                      latencyMode === mode
                        ? 'bg-[#D9CCA8] text-[#141413] border-[#D9CCA8]'
                        : 'bg-white/[0.05] text-[#C8C5BA] border-white/10'
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isPlaying) {
                  stopTransport()
                }
                if (audioCtxRef.current) {
                  audioCtxRef.current.close().catch(() => {})
                  audioCtxRef.current = null
                }
                routerRef.current = null
                setIsSettingsOpen(false)
                notify(
                  `Setări audio salvate (${sampleRate / 1000}kHz · A4=${tuningHz}Hz · ${latencyMode.toUpperCase()})`
                )
              }}
              className="w-full h-10 rounded-full bg-[#FAF9F6] text-[#1F1F1D] text-[13px] font-bold hover:bg-[#EAE7DF] transition-colors"
            >
              Salvează setările
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
