import * as Tone from 'tone'
import { buildSequenceOrder, PlaybackMode, resolveChordText } from './musicTheory'

export type InstrumentPreset = 'warm-piano' | 'soft-pad' | 'electric-piano' | 'acoustic-pluck'

export const INSTRUMENT_PRESETS: { id: InstrumentPreset; label: string; desc: string }[] = [
  { id: 'warm-piano', label: 'Pian Cald', desc: 'Clar și rotund pentru acorduri' },
  { id: 'electric-piano', label: 'Electric Piano', desc: 'Ton cald tip Rhodes' },
  { id: 'soft-pad', label: 'Pad Ambient', desc: 'Sustain atmosferic worship' },
  { id: 'acoustic-pluck', label: 'Chitară / Pluck', desc: 'Atac rapid pentru arpegii' },
]

/**
 * Clean abstraction so Tone.PolySynth can later be swapped with a local Tone.Sampler
 * (loading samples from /public/samples/piano/*.mp3) without touching UI components.
 */
interface SoundVoiceEngine {
  triggerAttackRelease: (notes: string | string[], duration: number, time?: number, velocity?: number) => void
  releaseAll: () => void
  setVolumeDb: (db: number) => void
  dispose: () => void
}

function createPolySynthEngine(preset: InstrumentPreset, volumeDb: number): SoundVoiceEngine {
  const reverb = new Tone.Reverb({ decay: 1.6, wet: preset === 'soft-pad' ? 0.42 : 0.18 }).toDestination()
  const filter = new Tone.Filter({
    frequency: preset === 'soft-pad' ? 1800 : preset === 'electric-piano' ? 2800 : 3800,
    type: 'lowpass',
  }).connect(reverb)

  const synthConfig: Record<InstrumentPreset, any> = {
    'warm-piano': {
      oscillator: { type: 'triangle8' },
      envelope: { attack: 0.012, decay: 0.45, sustain: 0.25, release: 0.45 },
    },
    'electric-piano': {
      oscillator: { type: 'sine4' },
      envelope: { attack: 0.01, decay: 0.5, sustain: 0.32, release: 0.55 },
    },
    'soft-pad': {
      oscillator: { type: 'fatsine', count: 3, spread: 18 },
      envelope: { attack: 0.18, decay: 0.4, sustain: 0.65, release: 0.95 },
    },
    'acoustic-pluck': {
      oscillator: { type: 'triangle4' },
      envelope: { attack: 0.005, decay: 0.28, sustain: 0.08, release: 0.28 },
    },
  }

  const synth = new Tone.PolySynth(Tone.Synth, synthConfig[preset]).connect(filter)
  synth.maxPolyphony = 16
  synth.volume.value = volumeDb

  return {
    triggerAttackRelease: (notes, duration, time, velocity = 0.72) => {
      synth.triggerAttackRelease(notes, duration, time, velocity)
    },
    releaseAll: () => {
      try {
        synth.releaseAll()
      } catch {
        // ignore if already disposed
      }
    },
    setVolumeDb: (db: number) => {
      synth.volume.value = db
    },
    dispose: () => {
      try {
        synth.releaseAll()
        synth.dispose()
        filter.dispose()
        reverb.dispose()
      } catch {
        // ignore
      }
    },
  }
}

class SoundPaletteService {
  private engine: SoundVoiceEngine | null = null
  private currentPreset: InstrumentPreset = 'warm-piano'
  private volumeNormalized = 0.72 // 0..1
  private timers: ReturnType<typeof setTimeout>[] = []
  private isPlayingState = false
  private activeNotesListener: ((notes: string[]) => void) | null = null
  private statusListener: ((playing: boolean) => void) | null = null

  private volumeToDb(vol: number): number {
    if (vol <= 0.01) return -60
    // Moderate max volume (-4 dB) to prevent clipping/overlap distortion
    return -36 + vol * 32
  }

  private async ensureReady(): Promise<SoundVoiceEngine> {
    if (Tone.getContext().state !== 'running') {
      await Tone.start()
    }
    if (!this.engine) {
      this.engine = createPolySynthEngine(this.currentPreset, this.volumeToDb(this.volumeNormalized))
    }
    return this.engine
  }

  public setListeners(
    onActiveNotes: ((notes: string[]) => void) | null,
    onPlayingChange: ((playing: boolean) => void) | null
  ) {
    this.activeNotesListener = onActiveNotes
    this.statusListener = onPlayingChange
  }

  public setInstrument(preset: InstrumentPreset) {
    if (this.currentPreset === preset) return
    this.currentPreset = preset
    if (this.engine) {
      this.stop()
      this.engine.dispose()
      this.engine = null
    }
  }

  public setVolume(vol: number) {
    this.volumeNormalized = Math.max(0, Math.min(1, vol))
    if (this.engine) {
      this.engine.setVolumeDb(this.volumeToDb(this.volumeNormalized))
    }
  }

  public stop() {
    this.timers.forEach((t) => clearTimeout(t))
    this.timers = []
    if (this.engine) {
      this.engine.releaseAll()
    }
    this.isPlayingState = false
    this.activeNotesListener?.([])
    this.statusListener?.(false)
  }

  public async playSingleNote(note: string) {
    const engine = await this.ensureReady()
    engine.triggerAttackRelease(note, 0.55, undefined, 0.75)
    this.activeNotesListener?.([note])
    const t = setTimeout(() => {
      if (!this.isPlayingState) {
        this.activeNotesListener?.([])
      }
    }, 520)
    this.timers.push(t)
  }

  public async playNotes(notes: string[], mode: PlaybackMode, bpm = 100) {
    this.stop()
    if (!notes || notes.length === 0) return

    const engine = await this.ensureReady()
    this.isPlayingState = true
    this.statusListener?.(true)

    if (mode === 'simultaneous' || notes.length === 1) {
      const holdSec = Math.max(1.0, Math.min(2.4, (60 / bpm) * 2.5))
      engine.triggerAttackRelease(notes, holdSec, undefined, 0.68)
      this.activeNotesListener?.(notes)

      const endTimer = setTimeout(() => {
        this.isPlayingState = false
        this.activeNotesListener?.([])
        this.statusListener?.(false)
      }, holdSec * 1000 + 180)
      this.timers.push(endTimer)
      return
    }

    // Sequential (Arpeggio or Scale)
    const sequence = buildSequenceOrder(notes, mode)
    const isArp = mode.startsWith('arp-')
    const stepMs = isArp ? (60 / bpm) * 500 : (60 / bpm) * 520
    const noteDurSec = Math.max(0.22, (stepMs / 1000) * (isArp ? 1.35 : 0.92))

    sequence.forEach((note, idx) => {
      const startTimer = setTimeout(() => {
        if (!this.isPlayingState) return
        engine.triggerAttackRelease(note, noteDurSec, undefined, 0.72)
        this.activeNotesListener?.([note])
      }, idx * stepMs)
      this.timers.push(startTimer)
    })

    const finishTimer = setTimeout(() => {
      this.isPlayingState = false
      this.activeNotesListener?.([])
      this.statusListener?.(false)
    }, sequence.length * stepMs + 280)
    this.timers.push(finishTimer)
  }
}

export const soundEngine = new SoundPaletteService()

/**
 * Convenience helper for auditioning a chord symbol directly from the canvas editor
 * without opening the full Sound Palette drawer.
 */
export async function auditionChordText(chordSymbol: string, octave = 4): Promise<boolean> {
  const resolved = resolveChordText(chordSymbol, octave)
  if (!resolved.valid || resolved.notes.length === 0) return false
  await soundEngine.playNotes(resolved.notes, 'simultaneous', 96)
  return true
}

/**
 * Convenience helper for AI Co-Pilot to audition an entire suggested chord progression.
 */
export async function auditionChordProgression(chords: string[], bpm = 90): Promise<void> {
  soundEngine.stop()
  const stepMs = Math.max(550, (60 / Math.max(50, Math.min(180, bpm))) * 1400)

  for (let i = 0; i < chords.length; i++) {
    const resolved = resolveChordText(chords[i], 4)
    if (resolved.valid && resolved.notes.length > 0) {
      await soundEngine.playNotes(resolved.notes, 'simultaneous', bpm)
      await new Promise((r) => setTimeout(r, stepMs))
    }
  }
}
