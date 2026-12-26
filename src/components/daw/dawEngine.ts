/**
 * Professional Web Audio API Engine for SetlistMaster VIP OpenDAW
 * - Polyphonic synth voices (Keys, Warm Pad, Sub Bass, Pluck)
 * - Real stock DSP effect chain (EQ, Filter, Delay, Convolution Reverb, Compressor, Saturation)
 *   used in BOTH live playback and offline WAV rendering
 * - Real Aux Reverb / Aux Delay send buses, Sub Bus A glue, and toggleable Master Limiter
 * - Volume/Pan breakpoint automation evaluation (playback + offline bounce)
 * - Destructive audio clip DSP (Normalize, Reverse, Fade In/Out, Gain)
 * - Procedural playable AudioBuffer synthesis for Hub sample library assets
 * - Full Master Mix WAV + Individual Track Stems WAV export via OfflineAudioContext
 */

export type DawTrackKind = 'audio' | 'stem' | 'midi'
export type SynthPreset = 'keys' | 'pad' | 'bass' | 'pluck'
export type DawEffectType = 'eq' | 'reverb' | 'delay' | 'compressor' | 'filter' | 'saturator'
export type AutomationMode = 'read' | 'touch' | 'write'

export interface DawEffect {
  id: string
  type: DawEffectType
  label: string
  enabled: boolean
  params: { label: string; value: number; min: number; max: number; unit: string }[]
}

export interface AutomationPoint {
  id: string
  beat: number
  value: number // 0..1 for volume, -1..1 for pan
}

export interface DawMidiNote {
  id: string
  midi: number // 60 = C4
  step: number // 0..15 (or 0..11 in triplet mode)
  duration: number // in steps
  velocity: number // 0..1
}

export interface DawClip {
  id: string
  trackId: string
  name: string
  startBeat: number
  lengthBeats: number
  gain: number
  peaks: number[]
  audioUrl?: string
  audioBuffer?: AudioBuffer
  originalBuffer?: AudioBuffer
  originalPeaks?: number[]
  midiNotes?: DawMidiNote[]
  originalMidiNotes?: DawMidiNote[]
}

export interface DawTrack {
  id: string
  name: string
  kind: DawTrackKind
  color: string
  preset?: SynthPreset
  volume: number // 0..1
  pan: number // -1..1
  eqLow: number
  eqMid: number
  eqHigh: number
  sendReverb: number
  sendDelay: number
  routeMaster: boolean
  routeBusA: boolean
  muted: boolean
  solo: boolean
  armed: boolean
  automationMode: AutomationMode
  showAutomation: boolean
  automationParam: 'volume' | 'pan'
  automationVolume: AutomationPoint[]
  automationPan: AutomationPoint[]
  effects: DawEffect[]
  clips: DawClip[]
}

export const STOCK_EFFECT_TEMPLATES: Record<DawEffectType, Omit<DawEffect, 'id'>> = {
  eq: {
    type: 'eq',
    label: 'Studio EQ',
    enabled: true,
    params: [
      { label: 'Low', value: 0, min: -12, max: 12, unit: 'dB' },
      { label: 'Mid', value: 0, min: -12, max: 12, unit: 'dB' },
      { label: 'High', value: 1.5, min: -12, max: 12, unit: 'dB' },
    ],
  },
  reverb: {
    type: 'reverb',
    label: 'Hall Reverb',
    enabled: true,
    params: [
      { label: 'Mix', value: 28, min: 0, max: 100, unit: '%' },
      { label: 'Decay', value: 2.2, min: 0.4, max: 5, unit: 's' },
      { label: 'Tone', value: 4200, min: 800, max: 9000, unit: 'Hz' },
    ],
  },
  delay: {
    type: 'delay',
    label: 'Stereo Delay',
    enabled: true,
    params: [
      { label: 'Time', value: 320, min: 60, max: 800, unit: 'ms' },
      { label: 'Fdbk', value: 34, min: 0, max: 82, unit: '%' },
      { label: 'Mix', value: 24, min: 0, max: 100, unit: '%' },
    ],
  },
  compressor: {
    type: 'compressor',
    label: 'Bus Comp',
    enabled: true,
    params: [
      { label: 'Thresh', value: -18, min: -48, max: 0, unit: 'dB' },
      { label: 'Ratio', value: 4, min: 1, max: 16, unit: ':1' },
      { label: 'Gain', value: 2, min: 0, max: 12, unit: 'dB' },
    ],
  },
  filter: {
    type: 'filter',
    label: 'LP Filter',
    enabled: true,
    params: [
      { label: 'Cutoff', value: 2800, min: 180, max: 12000, unit: 'Hz' },
      { label: 'Res', value: 1.4, min: 0.1, max: 10, unit: 'Q' },
    ],
  },
  saturator: {
    type: 'saturator',
    label: 'Tape Warmth',
    enabled: true,
    params: [
      { label: 'Drive', value: 22, min: 0, max: 100, unit: '%' },
      { label: 'Out', value: 0, min: -6, max: 6, unit: 'dB' },
    ],
  },
}

export function midiToFreq(midi: number, tuningHz = 440): number {
  return tuningHz * Math.pow(2, (midi - 69) / 12)
}

export function evalAutomationAtBeat(
  points: AutomationPoint[],
  beat: number,
  fallback: number
): number {
  if (!points || points.length === 0) return fallback
  const sorted = [...points].sort((a, b) => a.beat - b.beat)
  if (beat <= sorted[0].beat) return sorted[0].value
  if (beat >= sorted[sorted.length - 1].beat) return sorted[sorted.length - 1].value
  for (let i = 0; i < sorted.length - 1; i++) {
    const p1 = sorted[i]
    const p2 = sorted[i + 1]
    if (beat >= p1.beat && beat <= p2.beat) {
      const span = Math.max(0.0001, p2.beat - p1.beat)
      const t = (beat - p1.beat) / span
      return p1.value + (p2.value - p1.value) * t
    }
  }
  return fallback
}

export function extractPeaks(buffer: AudioBuffer, bars = 96): number[] {
  const channel = buffer.getChannelData(0)
  const blockSize = Math.max(1, Math.floor(channel.length / bars))
  const peaks: number[] = []
  for (let i = 0; i < bars; i++) {
    let max = 0
    const start = i * blockSize
    const end = Math.min(channel.length, start + blockSize)
    for (let j = start; j < end; j++) {
      const v = Math.abs(channel[j])
      if (v > max) max = v
    }
    peaks.push(Math.max(0.05, Math.min(1, max)))
  }
  return peaks
}

export function generateProceduralPeaks(seed: number, bars = 64): number[] {
  const peaks: number[] = []
  let s = seed
  for (let i = 0; i < bars; i++) {
    s = (s * 16807) % 2147483647
    const r = (s % 1000) / 1000
    const env = Math.sin((i / bars) * Math.PI) * 0.55 + 0.45
    peaks.push(Math.max(0.09, Math.min(0.96, (0.24 + r * 0.72) * env)))
  }
  return peaks
}

const KEY_TO_ROOT_MIDI: Record<string, number> = {
  C: 60,
  'C#': 61,
  Db: 61,
  D: 62,
  'D#': 63,
  Eb: 63,
  E: 64,
  F: 65,
  'F#': 66,
  Gb: 66,
  G: 55,
  'G#': 56,
  Ab: 56,
  A: 57,
  'A#': 58,
  Bb: 58,
  B: 59,
}

/**
 * Synthesizes a real playable AudioBuffer for built-in Hub library assets
 * (pads, stems, click tracks, voice/melody guides) that do not have an external URL.
 */
export async function synthesizeSampleAssetBuffer(params: {
  kind: 'stem' | 'click' | 'pad' | 'recording'
  bpm: number
  songKey: string
  lengthBeats?: number
  tuningHz?: number
  sampleRate?: number
}): Promise<AudioBuffer> {
  const {
    kind,
    bpm,
    songKey,
    lengthBeats = 4,
    tuningHz = 440,
    sampleRate = 44100,
  } = params
  const secPerBeat = 60 / Math.max(40, Math.min(220, bpm || 96))
  const durationSec = Math.max(1.5, lengthBeats * secPerBeat)
  const offline = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate)
  const rootMidi = KEY_TO_ROOT_MIDI[(songKey || 'G').trim().replace(/m$/i, '')] ?? 55
  const isMinor = /m$/i.test((songKey || '').trim())
  const third = isMinor ? 3 : 4

  if (kind === 'click') {
    for (let b = 0; b < lengthBeats; b++) {
      playDawClick(offline, offline.destination, b % 4 === 0, b * secPerBeat)
    }
  } else if (kind === 'pad') {
    const notes = [rootMidi, rootMidi + 7, rootMidi + 12, rootMidi + 12 + third]
    notes.forEach((m) => {
      playSynthNote(offline, offline.destination, m, 0.02, durationSec - 0.12, 'pad', 0.52, tuningHz)
    })
  } else if (kind === 'stem') {
    // Acoustic-like arpeggiated chord pattern
    const arp = [rootMidi, rootMidi + 7, rootMidi + 12, rootMidi + 12 + third]
    const totalSteps = lengthBeats * 2
    for (let s = 0; s < totalSteps; s++) {
      const m = arp[s % arp.length]
      playSynthNote(
        offline,
        offline.destination,
        m,
        s * (secPerBeat / 2),
        secPerBeat * 0.45,
        'pluck',
        s % 2 === 0 ? 0.68 : 0.48,
        tuningHz
      )
    }
  } else {
    // Melodic guide idea (keys)
    const motif = [rootMidi + 12, rootMidi + 12 + third, rootMidi + 19, rootMidi + 14]
    motif.forEach((m, i) => {
      playSynthNote(
        offline,
        offline.destination,
        m,
        i * secPerBeat,
        secPerBeat * 0.85,
        'keys',
        0.65,
        tuningHz
      )
    })
  }

  return offline.startRendering()
}

/* ---------- Destructive Audio Buffer DSP Helpers ---------- */
function cloneAudioBuffer(ctx: BaseAudioContext, src: AudioBuffer): AudioBuffer {
  const copy = ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate)
  for (let c = 0; c < src.numberOfChannels; c++) {
    copy.getChannelData(c).set(src.getChannelData(c))
  }
  return copy
}

export function normalizeBuffer(ctx: BaseAudioContext, src: AudioBuffer): AudioBuffer {
  const copy = cloneAudioBuffer(ctx, src)
  let peak = 0
  for (let c = 0; c < copy.numberOfChannels; c++) {
    const data = copy.getChannelData(c)
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  }
  if (peak > 0.0001) {
    const mult = 0.98 / peak
    for (let c = 0; c < copy.numberOfChannels; c++) {
      const data = copy.getChannelData(c)
      for (let i = 0; i < data.length; i++) data[i] *= mult
    }
  }
  return copy
}

export function reverseBuffer(ctx: BaseAudioContext, src: AudioBuffer): AudioBuffer {
  const copy = cloneAudioBuffer(ctx, src)
  for (let c = 0; c < copy.numberOfChannels; c++) {
    copy.getChannelData(c).reverse()
  }
  return copy
}

export function fadeBuffer(
  ctx: BaseAudioContext,
  src: AudioBuffer,
  direction: 'in' | 'out',
  fraction = 0.25
): AudioBuffer {
  const copy = cloneAudioBuffer(ctx, src)
  const fadeSamples = Math.max(1, Math.floor(copy.length * fraction))
  for (let c = 0; c < copy.numberOfChannels; c++) {
    const data = copy.getChannelData(c)
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples
      if (direction === 'in') {
        data[i] *= t
      } else {
        data[data.length - 1 - i] *= t
      }
    }
  }
  return copy
}

export function gainBuffer(ctx: BaseAudioContext, src: AudioBuffer, db: number): AudioBuffer {
  const copy = cloneAudioBuffer(ctx, src)
  const mult = Math.pow(10, db / 20)
  for (let c = 0; c < copy.numberOfChannels; c++) {
    const data = copy.getChannelData(c)
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.max(-1, Math.min(1, data[i] * mult))
    }
  }
  return copy
}

/* ---------- Studio Impulse Reverb & Saturation ---------- */
const impulseCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>()

export function getImpulseBuffer(ctx: BaseAudioContext, decaySec = 2.0): AudioBuffer {
  const clamped = Math.max(0.3, Math.min(5, Math.round(decaySec * 10) / 10))
  const key = `${ctx.sampleRate}:${clamped}`
  let ctxMap = impulseCache.get(ctx)
  if (!ctxMap) {
    ctxMap = new Map()
    impulseCache.set(ctx, ctxMap)
  }
  const existing = ctxMap.get(key)
  if (existing) return existing

  const length = Math.floor(ctx.sampleRate * clamped)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.4)
    }
  }
  ctxMap.set(key, impulse)
  return impulse
}

function makeSaturationCurve(amount = 20): Float32Array<ArrayBuffer> {
  const samples = 256
  const curve = new Float32Array(new ArrayBuffer(samples * 4))
  const k = amount * 1.4
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x))
  }
  return curve
}

export function connectTrackEffectsChain(
  ctx: BaseAudioContext,
  input: AudioNode,
  effects: DawEffect[],
  output: AudioNode
): void {
  let current: AudioNode = input
  for (const fx of effects) {
    if (!fx.enabled) continue
    if (fx.type === 'eq') {
      const low = ctx.createBiquadFilter()
      low.type = 'lowshelf'
      low.frequency.value = 180
      low.gain.value = fx.params[0]?.value ?? 0
      const mid = ctx.createBiquadFilter()
      mid.type = 'peaking'
      mid.frequency.value = 1100
      mid.gain.value = fx.params[1]?.value ?? 0
      const high = ctx.createBiquadFilter()
      high.type = 'highshelf'
      high.frequency.value = 4800
      high.gain.value = fx.params[2]?.value ?? 0
      current.connect(low)
      low.connect(mid)
      mid.connect(high)
      current = high
    } else if (fx.type === 'filter') {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = fx.params[0]?.value ?? 2800
      lp.Q.value = fx.params[1]?.value ?? 1.2
      current.connect(lp)
      current = lp
    } else if (fx.type === 'compressor') {
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = fx.params[0]?.value ?? -18
      comp.ratio.value = fx.params[1]?.value ?? 4
      const makeup = ctx.createGain()
      makeup.gain.value = Math.pow(10, (fx.params[2]?.value ?? 0) / 20)
      current.connect(comp)
      comp.connect(makeup)
      current = makeup
    } else if (fx.type === 'saturator') {
      const ws = ctx.createWaveShaper()
      ws.curve = makeSaturationCurve(fx.params[0]?.value ?? 20)
      ws.oversample = '2x'
      const outG = ctx.createGain()
      outG.gain.value = Math.pow(10, (fx.params[1]?.value ?? 0) / 20)
      current.connect(ws)
      ws.connect(outG)
      current = outG
    } else if (fx.type === 'delay') {
      const delay = ctx.createDelay(1.0)
      delay.delayTime.value = Math.max(0.02, Math.min(0.95, (fx.params[0]?.value ?? 320) / 1000))
      const fb = ctx.createGain()
      fb.gain.value = Math.max(0, Math.min(0.85, (fx.params[1]?.value ?? 30) / 100))
      const wet = ctx.createGain()
      wet.gain.value = Math.max(0, Math.min(1, (fx.params[2]?.value ?? 24) / 100))
      const dry = ctx.createGain()
      dry.gain.value = 1
      const sum = ctx.createGain()
      current.connect(dry)
      dry.connect(sum)
      current.connect(delay)
      delay.connect(fb)
      fb.connect(delay)
      delay.connect(wet)
      wet.connect(sum)
      current = sum
    } else if (fx.type === 'reverb') {
      const conv = ctx.createConvolver()
      conv.buffer = getImpulseBuffer(ctx, fx.params[1]?.value ?? 2.0)
      const tone = ctx.createBiquadFilter()
      tone.type = 'lowpass'
      tone.frequency.value = fx.params[2]?.value ?? 4200
      const wet = ctx.createGain()
      wet.gain.value = Math.max(0, Math.min(1, (fx.params[0]?.value ?? 25) / 100))
      const dry = ctx.createGain()
      dry.gain.value = 1
      const sum = ctx.createGain()
      current.connect(dry)
      dry.connect(sum)
      current.connect(conv)
      conv.connect(tone)
      tone.connect(wet)
      wet.connect(sum)
      current = sum
    }
  }
  current.connect(output)
}

/**
 * Shared live/offline Aux Send & Bus Router:
 * - Master Bus (with optional DynamicsCompressor limiter)
 * - Sub Bus A (gentle glue compressor routed into Master)
 * - Aux Reverb Bus (Hall Convolver routed into Master)
 * - Aux Delay Bus (Stereo-ish feedback delay routed into Master)
 */
export interface DawMasterRouter {
  masterGain: GainNode
  masterIn: GainNode
  subBusAIn: GainNode
  auxReverbIn: GainNode
  auxDelayIn: GainNode
  limiter: DynamicsCompressorNode
  setMasterVolume: (vol: number) => void
  setLimiterEnabled: (enabled: boolean) => void
  disconnect: () => void
}

export function createDawMasterRouter(
  ctx: BaseAudioContext,
  masterVolume: number,
  limiterEnabled: boolean
): DawMasterRouter {
  const masterIn = ctx.createGain()
  const masterGain = ctx.createGain()
  masterGain.gain.value = masterVolume

  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -1.5
  limiter.knee.value = 4
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.12

  let isLimiterWired = limiterEnabled
  masterIn.connect(masterGain)
  if (limiterEnabled) {
    masterGain.connect(limiter)
    limiter.connect(ctx.destination)
  } else {
    masterGain.connect(ctx.destination)
  }

  // Sub Bus A: warm glue bus feeding Master
  const subBusAIn = ctx.createGain()
  const subBusComp = ctx.createDynamicsCompressor()
  subBusComp.threshold.value = -16
  subBusComp.ratio.value = 2.5
  subBusAIn.connect(subBusComp)
  subBusComp.connect(masterIn)

  // Aux Reverb Bus
  const auxReverbIn = ctx.createGain()
  const auxConv = ctx.createConvolver()
  auxConv.buffer = getImpulseBuffer(ctx, 2.3)
  const auxRevTone = ctx.createBiquadFilter()
  auxRevTone.type = 'lowpass'
  auxRevTone.frequency.value = 4400
  const auxRevReturn = ctx.createGain()
  auxRevReturn.gain.value = 0.55
  auxReverbIn.connect(auxConv)
  auxConv.connect(auxRevTone)
  auxRevTone.connect(auxRevReturn)
  auxRevReturn.connect(masterIn)

  // Aux Delay Bus
  const auxDelayIn = ctx.createGain()
  const auxDelay = ctx.createDelay(1.0)
  auxDelay.delayTime.value = 0.34
  const auxDelayFb = ctx.createGain()
  auxDelayFb.gain.value = 0.36
  const auxDelayReturn = ctx.createGain()
  auxDelayReturn.gain.value = 0.45
  auxDelayIn.connect(auxDelay)
  auxDelay.connect(auxDelayFb)
  auxDelayFb.connect(auxDelay)
  auxDelay.connect(auxDelayReturn)
  auxDelayReturn.connect(masterIn)

  return {
    masterGain,
    masterIn,
    subBusAIn,
    auxReverbIn,
    auxDelayIn,
    limiter,
    setMasterVolume: (vol: number) => {
      masterGain.gain.setTargetAtTime(Math.max(0, vol), ctx.currentTime, 0.015)
    },
    setLimiterEnabled: (enabled: boolean) => {
      if (enabled === isLimiterWired) return
      isLimiterWired = enabled
      try {
        masterGain.disconnect()
        limiter.disconnect()
      } catch {
        // ignore
      }
      if (enabled) {
        masterGain.connect(limiter)
        limiter.connect(ctx.destination)
      } else {
        masterGain.connect(ctx.destination)
      }
    },
    disconnect: () => {
      try {
        masterIn.disconnect()
        masterGain.disconnect()
        limiter.disconnect()
        subBusAIn.disconnect()
        subBusComp.disconnect()
        auxReverbIn.disconnect()
        auxConv.disconnect()
        auxRevTone.disconnect()
        auxRevReturn.disconnect()
        auxDelayIn.disconnect()
        auxDelay.disconnect()
        auxDelayFb.disconnect()
        auxDelayReturn.disconnect()
      } catch {
        // ignore
      }
    },
  }
}

export function playSynthNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  midi: number,
  when: number,
  durationSec: number,
  preset: SynthPreset = 'keys',
  velocity = 0.7,
  tuningHz = 440
): void {
  const freq = midiToFreq(midi, tuningHz)
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const safeVel = Math.max(0.02, Math.min(1.5, velocity))

  if (preset === 'pad') {
    osc.type = 'sawtooth'
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(Math.min(1400, freq * 3.5), when)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.linearRampToValueAtTime(0.14 * safeVel, when + 0.14)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.28, durationSec + 0.25))
  } else if (preset === 'bass') {
    osc.type = 'triangle'
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(380, when)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.linearRampToValueAtTime(0.28 * safeVel, when + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.15, durationSec))
  } else if (preset === 'pluck') {
    osc.type = 'square'
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(freq * 6, when)
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, when + 0.18)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.linearRampToValueAtTime(0.12 * safeVel, when + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.min(0.45, Math.max(0.14, durationSec)))
  } else {
    osc.type = 'triangle'
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2200, when)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.linearRampToValueAtTime(0.18 * safeVel, when + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.22, durationSec + 0.08))
  }

  osc.frequency.setValueAtTime(freq, when)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)

  osc.start(when)
  osc.stop(when + Math.max(0.3, durationSec + 0.32))
}

export function playDawClick(ctx: BaseAudioContext, dest: AudioNode, accent: boolean, when: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(accent ? 1200 : 820, when)
  osc.frequency.exponentialRampToValueAtTime(accent ? 540 : 410, when + 0.035)
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.linearRampToValueAtTime(accent ? 0.24 : 0.12, when + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.055)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(when)
  osc.stop(when + 0.065)
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels)
  const sampleRate = buffer.sampleRate
  const numFrames = buffer.length
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataSize = numFrames * blockAlign
  const out = new ArrayBuffer(44 + dataSize)
  const view = new DataView(out)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const channels: Float32Array[] = []
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c))

  let offset = 44
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }
  return new Blob([out], { type: 'audio/wav' })
}

export async function exportDawMixToWav(params: {
  tracks: DawTrack[]
  bpm: number
  totalBeats: number
  masterVolume: number
  masterLimiter?: boolean
  includeMetronome: boolean
  beatsPerBar?: number
  stepsPerBar?: number
  tuningHz: number
  sampleRate?: number
}): Promise<Blob> {
  const {
    tracks,
    bpm,
    totalBeats,
    masterVolume,
    masterLimiter = true,
    includeMetronome,
    beatsPerBar = 4,
    stepsPerBar = 16,
    tuningHz,
    sampleRate = 44100,
  } = params
  const secPerBeat = 60 / bpm
  const durationSec = Math.max(2, totalBeats * secPerBeat + 0.8)
  const offline = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate)
  const router = createDawMasterRouter(offline, masterVolume, masterLimiter)

  const hasSolo = tracks.some((t) => t.solo)

  for (const track of tracks) {
    if (track.muted || (hasSolo && !track.solo)) continue
    if (!track.routeMaster && !track.routeBusA && track.sendReverb <= 0.01 && track.sendDelay <= 0.01) {
      continue
    }

    const trInput = offline.createGain()
    const trVol = offline.createGain()
    const startVol = evalAutomationAtBeat(track.automationVolume, 0, track.volume)
    trVol.gain.setValueAtTime(startVol, 0)
    if (track.automationVolume.length > 0) {
      const sorted = [...track.automationVolume].sort((a, b) => a.beat - b.beat)
      sorted.forEach((pt) => {
        trVol.gain.linearRampToValueAtTime(pt.value, pt.beat * secPerBeat)
      })
    }

    const pan = offline.createStereoPanner()
    const startPan = evalAutomationAtBeat(track.automationPan, 0, track.pan)
    pan.pan.setValueAtTime(startPan, 0)
    if (track.automationPan.length > 0) {
      const sorted = [...track.automationPan].sort((a, b) => a.beat - b.beat)
      sorted.forEach((pt) => {
        pan.pan.linearRampToValueAtTime(pt.value, pt.beat * secPerBeat)
      })
    }

    connectTrackEffectsChain(offline, trInput, track.effects || [], trVol)
    trVol.connect(pan)

    if (track.routeMaster) pan.connect(router.masterIn)
    if (track.routeBusA) pan.connect(router.subBusAIn)
    if (track.sendReverb > 0.01) {
      const revSend = offline.createGain()
      revSend.gain.value = track.sendReverb
      pan.connect(revSend)
      revSend.connect(router.auxReverbIn)
    }
    if (track.sendDelay > 0.01) {
      const dlySend = offline.createGain()
      dlySend.gain.value = track.sendDelay
      pan.connect(dlySend)
      dlySend.connect(router.auxDelayIn)
    }

    for (const clip of track.clips) {
      const startTime = clip.startBeat * secPerBeat
      if (clip.audioBuffer) {
        const src = offline.createBufferSource()
        src.buffer = clip.audioBuffer
        const clipGain = offline.createGain()
        clipGain.gain.value = clip.gain
        src.connect(clipGain)
        clipGain.connect(trInput)
        src.start(startTime)
      } else if (clip.midiNotes && clip.midiNotes.length > 0) {
        const secPerStep = (secPerBeat * 4) / stepsPerBar
        for (const note of clip.midiNotes) {
          if (note.step >= stepsPerBar) continue
          const noteTime = startTime + note.step * secPerStep
          playSynthNote(
            offline,
            trInput,
            note.midi,
            noteTime,
            note.duration * secPerStep,
            track.preset || 'keys',
            note.velocity * clip.gain,
            tuningHz
          )
        }
      }
    }
  }

  if (includeMetronome) {
    for (let b = 0; b < totalBeats; b++) {
      playDawClick(offline, router.masterIn, b % beatsPerBar === 0, b * secPerBeat)
    }
  }

  const rendered = await offline.startRendering()
  return encodeWav(rendered)
}

export async function exportSingleTrackToWav(params: {
  track: DawTrack
  bpm: number
  totalBeats: number
  stepsPerBar?: number
  tuningHz: number
  sampleRate?: number
}): Promise<Blob> {
  return exportDawMixToWav({
    tracks: [{ ...params.track, muted: false, solo: true, routeMaster: true }],
    bpm: params.bpm,
    totalBeats: params.totalBeats,
    masterVolume: 1,
    masterLimiter: true,
    includeMetronome: false,
    stepsPerBar: params.stepsPerBar,
    tuningHz: params.tuningHz,
    sampleRate: params.sampleRate,
  })
}
