import { AccentLevel, ClickConfig, getBeatDurationSec, VoiceSettings } from './beatPlan'
import { scheduleSynthClick, triggerClickEvent } from './clickSynth'

export interface VisualBeatState {
  bar: number
  beat: number
  subIndex: number
  accentLevel: AccentLevel
  isCountIn: boolean
  bpm: number
}

/**
 * High-precision Web Audio Lookahead Metronome Scheduler.
 * Schedules audio strictly against `AudioContext.currentTime` (zero setInterval drift!).
 * Supports real-time BPM, accent, sound, and volume edits without interrupting playback.
 */
class ClickLiveScheduler {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private config: ClickConfig | null = null
  private timerId: ReturnType<typeof setInterval> | null = null
  private visualTimers: ReturnType<typeof setTimeout>[] = []

  private isPlaying = false
  private isPaused = false

  // Scheduler cursors
  private nextNoteTime = 0
  private currentBar = 0 // negative while in count-in
  private currentBeat = 0
  private currentSub = 0
  private totalMainBeatsPlayed = 0
  private startWallTime = 0

  private onBeatCallback: ((state: VisualBeatState) => void) | null = null
  private onStateChange: ((playing: boolean, paused: boolean) => void) | null = null
  private beatListeners = new Set<(state: VisualBeatState) => void>()
  private stateListeners = new Set<(playing: boolean, paused: boolean) => void>()

  private readonly LOOKAHEAD_MS = 25
  private readonly SCHEDULE_AHEAD_SEC = 0.11

  public getStatus() {
    return { isPlaying: this.isPlaying, isPaused: this.isPaused }
  }

  public subscribe(
    onBeat?: (state: VisualBeatState) => void,
    onState?: (playing: boolean, paused: boolean) => void
  ): () => void {
    if (onBeat) this.beatListeners.add(onBeat)
    if (onState) this.stateListeners.add(onState)
    return () => {
      if (onBeat) this.beatListeners.delete(onBeat)
      if (onState) this.stateListeners.delete(onState)
    }
  }

  private emitState(playing: boolean, paused: boolean) {
    this.onStateChange?.(playing, paused)
    this.stateListeners.forEach((fn) => fn(playing, paused))
  }

  private emitBeat(snapshot: VisualBeatState) {
    this.onBeatCallback?.(snapshot)
    this.beatListeners.forEach((fn) => fn(snapshot))
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
    return this.ctx
  }

  public setCallbacks(
    onBeat: ((state: VisualBeatState) => void) | null,
    onState: ((playing: boolean, paused: boolean) => void) | null
  ) {
    this.onBeatCallback = onBeat
    this.onStateChange = onState
  }

  public updateConfig(config: ClickConfig) {
    this.config = config
    if (this.masterGain && this.ctx) {
      const targetVol = config.muted ? 0 : config.masterVolume
      this.masterGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.015)
    }
    // Keep currentBeat safely inside new numerator
    if (this.currentBeat >= config.numerator) {
      this.currentBeat = 0
      this.currentSub = 0
    }
  }

  /** Instant tactile audio preview when tapping an accent column or switching sounds */
  public previewVoice(voice: VoiceSettings, gainMultiplier = 0.9) {
    const ctx = this.ensureContext()
    if (!this.masterGain) return
    const vol = this.config?.muted ? 0 : this.config?.masterVolume ?? 0.85
    this.masterGain.gain.setValueAtTime(vol, ctx.currentTime)
    scheduleSynthClick(ctx, this.masterGain, ctx.currentTime + 0.005, voice, gainMultiplier)
  }

  public start(config: ClickConfig) {
    const ctx = this.ensureContext()
    this.updateConfig(config)

    if (this.isPlaying && !this.isPaused) return

    // The fade of updateConfig is for changes made while it plays: the first beat comes before its end
    const { gain } = this.masterGain!
    gain.cancelScheduledValues(ctx.currentTime)
    gain.setValueAtTime(config.muted ? 0 : config.masterVolume, ctx.currentTime)

    if (!this.isPaused) {
      this.currentBar = -Math.max(0, Math.min(4, Math.round(config.countInBars)))
      this.currentBeat = 0
      this.currentSub = 0
      this.totalMainBeatsPlayed = 0
      this.startWallTime = ctx.currentTime + 0.04
    }

    this.nextNoteTime = ctx.currentTime + 0.04
    this.isPlaying = true
    this.isPaused = false
    this.emitState(true, false)

    if (this.timerId) clearInterval(this.timerId)
    this.timerId = setInterval(() => this.schedulerTick(), this.LOOKAHEAD_MS)
    this.schedulerTick()
  }

  public pause() {
    if (!this.isPlaying || this.isPaused) return
    if (this.timerId) {
      clearInterval(this.timerId)
      this.timerId = null
    }
    this.clearVisualTimers()
    this.isPaused = true
    this.emitState(true, true)
  }

  public stop() {
    if (this.timerId) {
      clearInterval(this.timerId)
      this.timerId = null
    }
    this.clearVisualTimers()
    this.isPlaying = false
    this.isPaused = false
    this.currentBar = 0
    this.currentBeat = 0
    this.currentSub = 0
    this.totalMainBeatsPlayed = 0
    this.emitState(false, false)
  }

  private clearVisualTimers() {
    this.visualTimers.forEach((t) => clearTimeout(t))
    this.visualTimers = []
  }

  private schedulerTick() {
    if (!this.ctx || !this.masterGain || !this.config || !this.isPlaying || this.isPaused) return

    while (this.nextNoteTime < this.ctx.currentTime + this.SCHEDULE_AHEAD_SEC) {
      const cfg = this.config
      const isCountIn = this.currentBar < 0

      // Check finite stopping rules (for bars / seconds mode)
      if (!isCountIn && cfg.lengthMode === 'bars' && this.currentBar >= cfg.bars) {
        const stopDelayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime) * 1000)
        const t = setTimeout(() => this.stop(), stopDelayMs + 50)
        this.visualTimers.push(t)
        if (this.timerId) {
          clearInterval(this.timerId)
          this.timerId = null
        }
        return
      }

      if (
        !isCountIn &&
        cfg.lengthMode === 'seconds' &&
        this.nextNoteTime - this.startWallTime >= cfg.durationSeconds + cfg.countInBars * cfg.numerator * getBeatDurationSec(cfg.bpm, cfg.denominator)
      ) {
        const stopDelayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime) * 1000)
        const t = setTimeout(() => this.stop(), stopDelayMs + 50)
        this.visualTimers.push(t)
        if (this.timerId) {
          clearInterval(this.timerId)
          this.timerId = null
        }
        return
      }

      // Compute current BPM (with smooth ramp if enabled & finite)
      let activeBpm = cfg.bpm
      if (!isCountIn && cfg.rampEnabled && cfg.lengthMode !== 'infinite') {
        const totalBeats =
          cfg.lengthMode === 'bars'
            ? Math.max(1, cfg.bars * cfg.numerator)
            : Math.max(1, Math.round(cfg.durationSeconds / getBeatDurationSec(cfg.bpm, cfg.denominator)))
        const ratio = Math.min(1, this.totalMainBeatsPlayed / Math.max(1, totalBeats - 1))
        activeBpm = cfg.bpm + (cfg.rampEndBpm - cfg.bpm) * ratio
      }

      const beatDur = getBeatDurationSec(activeBpm, cfg.denominator)
      const beatAccent: AccentLevel = isCountIn
        ? this.currentBeat === 0
          ? 3
          : 2
        : cfg.accents[this.currentBeat] ?? (this.currentBeat === 0 ? 3 : 1)

      const effectiveAccent: AccentLevel =
        this.currentSub === 0 ? beatAccent : beatAccent === 0 ? 0 : 1

      // Schedule sound on exact hardware clock
      triggerClickEvent(
        this.ctx,
        this.masterGain,
        this.nextNoteTime,
        cfg,
        effectiveAccent,
        this.currentSub,
        isCountIn
      )

      // Schedule latency-compensated visual beat indicator
      const latencyOffsetSec = (this.ctx.outputLatency || 0)
      const visualDelayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime + latencyOffsetSec) * 1000)
      const snapshot: VisualBeatState = {
        bar: this.currentBar,
        beat: this.currentBeat,
        subIndex: this.currentSub,
        accentLevel: effectiveAccent,
        isCountIn,
        bpm: Math.round(activeBpm),
      }
      const vt = setTimeout(() => {
        if (this.isPlaying && !this.isPaused) {
          this.emitBeat(snapshot)
        }
      }, visualDelayMs)
      this.visualTimers.push(vt)

      // Advance cursor
      const sub = isCountIn ? 1 : cfg.subdivision
      let stepDur = beatDur / sub

      // Apply swing on even subdivisions (8th or 16th)
      if (!isCountIn && cfg.swing > 0 && (sub === 2 || sub === 4)) {
        const pairDur = (2 / sub) * beatDur
        const swingRatio = 0.5 + cfg.swing * 0.28
        stepDur = this.currentSub % 2 === 0 ? pairDur * swingRatio : pairDur * (1 - swingRatio)
      }

      this.nextNoteTime += stepDur
      this.currentSub += 1

      if (this.currentSub >= sub) {
        this.currentSub = 0
        this.currentBeat += 1
        if (!isCountIn) this.totalMainBeatsPlayed += 1

        if (this.currentBeat >= cfg.numerator) {
          this.currentBeat = 0
          this.currentBar += 1
        }
      }
    }
  }
}

export const clickLiveScheduler = new ClickLiveScheduler()
