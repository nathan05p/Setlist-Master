export type SoundVoiceType =
  | 'classic'
  | 'woodblock'
  | 'cowbell'
  | 'hihat'
  | 'rim'
  | 'sine'
  | 'square'
  | 'clap'

/** 0 = Mute, 1 = Weak, 2 = Medium, 3 = Strong Accent */
export type AccentLevel = 0 | 1 | 2 | 3

export type SubdivisionType = 1 | 2 | 3 | 4 // 1=quarter, 2=eighth, 3=triplet, 4=sixteenth
export type LengthMode = 'bars' | 'seconds' | 'infinite'

export interface VoiceSettings {
  sound: SoundVoiceType
  pitch: number  // 0.5 .. 2.0 multiplier (1.0 = default)
  volume: number // 0 .. 1
}

export interface ClickConfig {
  bpm: number
  numerator: number             // 1..16
  denominator: 2 | 4 | 8 | 16
  subdivision: SubdivisionType
  swing: number                 // 0..0.75 (0 = straight, 0.5 = medium swing)
  accents: AccentLevel[]        // length = numerator
  accentVoice: VoiceSettings
  normalVoice: VoiceSettings
  countInVoice: VoiceSettings
  lengthMode: LengthMode
  bars: number                  // used when lengthMode === 'bars'
  durationSeconds: number       // used when lengthMode === 'seconds'
  countInBars: number           // 0..4
  endSilenceSeconds: number     // 0..10
  rampEnabled: boolean          // accelerando / ritardando
  rampEndBpm: number
  masterVolume: number          // 0..1
  muted: boolean
}

export interface BeatEvent {
  /** Exact timestamp in seconds relative to t=0 */
  time: number
  bar: number            // negative for count-in (-countInBars .. -1), 0..N-1 for main
  beat: number           // 0..numerator-1
  subIndex: number       // 0 = main beat, 1..subdivision-1 = subdivision
  accentLevel: AccentLevel
  isCountIn: boolean
  bpmAtEvent: number
}

export interface BeatPlanResult {
  events: BeatEvent[]
  totalDurationSeconds: number
  totalMainBars: number
}

export const TIME_SIGNATURE_PRESETS: {
  label: string
  numerator: number
  denominator: 2 | 4 | 8 | 16
  defaultAccents: AccentLevel[]
}[] = [
  { label: '2/4', numerator: 2, denominator: 4, defaultAccents: [3, 1] },
  { label: '3/4', numerator: 3, denominator: 4, defaultAccents: [3, 1, 1] },
  { label: '4/4', numerator: 4, denominator: 4, defaultAccents: [3, 1, 2, 1] },
  { label: '5/4', numerator: 5, denominator: 4, defaultAccents: [3, 1, 1, 2, 1] },
  { label: '6/8', numerator: 6, denominator: 8, defaultAccents: [3, 1, 1, 2, 1, 1] },
  { label: '7/8', numerator: 7, denominator: 8, defaultAccents: [3, 1, 2, 1, 2, 1, 1] },
  { label: '12/8', numerator: 12, denominator: 8, defaultAccents: [3, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1] },
]

export const DEFAULT_CLICK_CONFIG: ClickConfig = {
  bpm: 120,
  numerator: 4,
  denominator: 4,
  subdivision: 1,
  swing: 0,
  accents: [3, 1, 2, 1],
  accentVoice: { sound: 'woodblock', pitch: 1.25, volume: 0.95 },
  normalVoice: { sound: 'woodblock', pitch: 0.92, volume: 0.72 },
  countInVoice: { sound: 'rim', pitch: 1.15, volume: 0.85 },
  lengthMode: 'bars',
  bars: 32,
  durationSeconds: 60,
  countInBars: 0,
  endSilenceSeconds: 0,
  rampEnabled: false,
  rampEndBpm: 136,
  masterVolume: 0.85,
  muted: false,
}

/**
 * Duration in seconds of ONE beat in the given time signature at `bpm`.
 * Note: BPM is defined in standard DAW convention where denominator=4 is quarter note,
 * denominator=8 is eighth note (half a quarter), denominator=2 is half note, denominator=16 is sixteenth.
 * Wait — for standard click tracks:
 * - In 4/4, 3/4, 2/4, 5/4: 1 beat = 60 / BPM
 * - In 6/8, 7/8, 12/8: 1 eighth beat = (60 / BPM) * (4 / denominator)
 * Keeping beatDuration = (60 / BPM) * (4 / denominator) guarantees 4/4 = 60/BPM and aligns exactly to DAW grids!
 */
export function getBeatDurationSec(bpm: number, denominator: 2 | 4 | 8 | 16): number {
  const safeBpm = Math.max(20, Math.min(300, bpm))
  return (60 / safeBpm) * (4 / denominator)
}

/**
 * Pure deterministic beat-plan generator used identically by BOTH live playback (finite mode)
 * and OfflineAudioContext WAV/MP4 export so live audio and exported audio match to the sample.
 */
export function buildBeatPlan(config: ClickConfig, maxDurationSec = 1800): BeatPlanResult {
  const events: BeatEvent[] = []
  const num = Math.max(1, Math.min(16, Math.round(config.numerator)))
  const sub = config.subdivision
  const accents: AccentLevel[] = Array.from({ length: num }, (_, i) =>
    config.accents[i] !== undefined ? config.accents[i] : i === 0 ? 3 : 1
  )

  let currentTime = 0

  // 1. Optional Count-In bars (always at starting BPM, no ramp)
  const countInBars = Math.max(0, Math.min(4, Math.round(config.countInBars)))
  const baseBeatDur = getBeatDurationSec(config.bpm, config.denominator)

  for (let b = 0; b < countInBars; b++) {
    for (let beat = 0; beat < num; beat++) {
      events.push({
        time: currentTime,
        bar: b - countInBars,
        beat,
        subIndex: 0,
        accentLevel: beat === 0 ? 3 : 2,
        isCountIn: true,
        bpmAtEvent: config.bpm,
      })
      currentTime += baseBeatDur
    }
  }

  // 2. Main Click Section
  const targetBars =
    config.lengthMode === 'bars'
      ? Math.max(1, Math.round(config.bars))
      : Math.max(
          1,
          Math.ceil(
            (config.lengthMode === 'seconds' ? config.durationSeconds : 60) /
              (num * baseBeatDur)
          )
        )

  const targetEndTime =
    config.lengthMode === 'seconds'
      ? currentTime + Math.min(maxDurationSec, Math.max(1, config.durationSeconds))
      : Infinity

  const totalMainBeats = targetBars * num
  let barIdx = 0
  let globalBeatIdx = 0

  while (barIdx < targetBars && currentTime < targetEndTime - 0.0001 && currentTime < maxDurationSec) {
    for (let beat = 0; beat < num; beat++) {
      if (currentTime >= targetEndTime - 0.0001 || currentTime >= maxDurationSec) break

      // Interpolate BPM smoothly if tempo ramp (accelerando/ritardando) is enabled
      const progress = totalMainBeats > 1 ? globalBeatIdx / (totalMainBeats - 1) : 0
      const bpmNow = config.rampEnabled
        ? config.bpm + (config.rampEndBpm - config.bpm) * progress
        : config.bpm
      const beatDur = getBeatDurationSec(bpmNow, config.denominator)
      const level = accents[beat]

      // Schedule main beat + subdivisions (with swing on off-beats!)
      for (let s = 0; s < sub; s++) {
        let subOffset = (s / sub) * beatDur

        // Apply authentic swing delay on even subdivisions (8th or 16th off-beats)
        if (config.swing > 0 && (sub === 2 || sub === 4) && s % 2 === 1) {
          const pairDur = (2 / sub) * beatDur
          const basePairStart = ((s - 1) / sub) * beatDur
          // swing 0 => 0.50 (straight), swing 0.67 => 0.67 (triplet swing)
          const swingRatio = 0.5 + config.swing * 0.28
          subOffset = basePairStart + pairDur * swingRatio
        }

        const eventTime = currentTime + subOffset
        if (eventTime >= targetEndTime - 0.0001 || eventTime >= maxDurationSec) break

        // Subdivisions play at weak level unless the parent beat is muted
        const eventAccent: AccentLevel = s === 0 ? level : level === 0 ? 0 : 1

        events.push({
          time: eventTime,
          bar: barIdx,
          beat,
          subIndex: s,
          accentLevel: eventAccent,
          isCountIn: false,
          bpmAtEvent: bpmNow,
        })
      }

      currentTime += beatDur
      globalBeatIdx++
    }
    barIdx++
  }

  // Exact DAW-grid duration: bars * beats * beatDur (plus count-in and end silence)
  const finalDuration =
    (config.lengthMode === 'seconds' ? Math.min(currentTime, targetEndTime) : currentTime) +
    Math.max(0, config.endSilenceSeconds)

  return {
    events,
    totalDurationSeconds: Math.min(maxDurationSec + 15, finalDuration),
    totalMainBars: barIdx,
  }
}

export function buildDescriptiveFilename(config: ClickConfig, ext: 'wav' | 'm4a'): string {
  const bpmStr = config.rampEnabled ? `${config.bpm}-${config.rampEndBpm}bpm` : `${config.bpm}bpm`
  const sigStr = `${config.numerator}-${config.denominator}`
  const lenStr =
    config.lengthMode === 'bars'
      ? `${config.bars}bars`
      : `${Math.round(config.durationSeconds)}s`
  return `click_${bpmStr}_${sigStr}_${lenStr}.${ext}`
}
