import { AccentLevel, ClickConfig, SoundVoiceType, VoiceSettings } from './beatPlan'

export const SOUND_VOICE_OPTIONS: { id: SoundVoiceType; label: string }[] = [
  { id: 'woodblock', label: 'Woodblock' },
  { id: 'classic', label: 'Click Clasic' },
  { id: 'rim', label: 'Rim / Stick' },
  { id: 'cowbell', label: 'Cowbell' },
  { id: 'hihat', label: 'Hi-Hat' },
  { id: 'sine', label: 'Bip Sinusoidal' },
  { id: 'square', label: 'Bip Pătrat' },
  { id: 'clap', label: 'Clap' },
]

// Reusable white-noise buffer per AudioContext/OfflineAudioContext
const noiseBufferCache = new WeakMap<BaseAudioContext, AudioBuffer>()

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const existing = noiseBufferCache.get(ctx)
  if (existing) return existing
  const length = Math.floor(ctx.sampleRate * 0.25)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  noiseBufferCache.set(ctx, buffer)
  return buffer
}

/**
 * Pure Web Audio synthesizer that works identically on live `AudioContext`
 * and offline `OfflineAudioContext`, guaranteeing live playback == exported file.
 */
export function scheduleSynthClick(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  voice: VoiceSettings,
  gainMultiplier: number
) {
  if (gainMultiplier <= 0.001 || voice.volume <= 0.001) return

  const t = Math.max(ctx.currentTime, time)
  const peak = Math.min(0.95, voice.volume * gainMultiplier)
  const pitch = Math.max(0.4, Math.min(2.4, voice.pitch || 1))

  switch (voice.sound) {
    case 'classic': {
      // Crisp percussive transient click (short pitched impulse + filtered click)
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(1400 * pitch, t)
      osc.frequency.exponentialRampToValueAtTime(620 * pitch, t + 0.028)

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak, t + 0.0015)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.036)

      osc.connect(gain)
      gain.connect(destination)
      osc.start(t)
      osc.stop(t + 0.042)
      break
    }

    case 'woodblock': {
      // Warm resonant woodblock using dual partials
      const osc1 = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const gain = ctx.createGain()
      osc1.type = 'sine'
      osc2.type = 'triangle'
      osc1.frequency.setValueAtTime(820 * pitch, t)
      osc1.frequency.exponentialRampToValueAtTime(760 * pitch, t + 0.045)
      osc2.frequency.setValueAtTime(1240 * pitch, t)

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.9, t + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.062)

      const g2 = ctx.createGain()
      g2.gain.value = 0.25

      osc1.connect(gain)
      osc2.connect(g2)
      g2.connect(gain)
      gain.connect(destination)

      osc1.start(t)
      osc2.start(t)
      osc1.stop(t + 0.07)
      osc2.stop(t + 0.07)
      break
    }

    case 'cowbell': {
      // Classic metallic 808-style dual square oscillators through bandpass
      const osc1 = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const bp = ctx.createBiquadFilter()
      const gain = ctx.createGain()

      osc1.type = 'square'
      osc2.type = 'square'
      osc1.frequency.setValueAtTime(545 * pitch, t)
      osc2.frequency.setValueAtTime(815 * pitch, t)

      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(920 * pitch, t)
      bp.Q.value = 2.6

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.65, t + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)

      osc1.connect(bp)
      osc2.connect(bp)
      bp.connect(gain)
      gain.connect(destination)

      osc1.start(t)
      osc2.start(t)
      osc1.stop(t + 0.16)
      osc2.stop(t + 0.16)
      break
    }

    case 'hihat': {
      // Crisp closed hi-hat from highpass filtered noise
      const noise = ctx.createBufferSource()
      noise.buffer = getNoiseBuffer(ctx)

      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.setValueAtTime(6800 * Math.min(1.4, pitch), t)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.6, t + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055)

      noise.connect(hp)
      hp.connect(gain)
      gain.connect(destination)

      noise.start(t)
      noise.stop(t + 0.065)
      break
    }

    case 'rim': {
      // Tight drumstick rim-click: sharp bandpass noise + high transient body
      const noise = ctx.createBufferSource()
      noise.buffer = getNoiseBuffer(ctx)

      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1950 * pitch, t)
      bp.Q.value = 4.2

      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(1650 * pitch, t)
      osc.frequency.exponentialRampToValueAtTime(480 * pitch, t + 0.018)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.9, t + 0.001)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032)

      noise.connect(bp)
      bp.connect(gain)
      osc.connect(gain)
      gain.connect(destination)

      noise.start(t)
      osc.start(t)
      noise.stop(t + 0.04)
      osc.stop(t + 0.04)
      break
    }

    case 'sine': {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880 * pitch, t)

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.78, t + 0.003)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065)

      osc.connect(gain)
      gain.connect(destination)
      osc.start(t)
      osc.stop(t + 0.075)
      break
    }

    case 'square': {
      const osc = ctx.createOscillator()
      const lp = ctx.createBiquadFilter()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(780 * pitch, t)
      lp.type = 'lowpass'
      lp.frequency.setValueAtTime(2600, t)

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(peak * 0.45, t + 0.002)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)

      osc.connect(lp)
      lp.connect(gain)
      gain.connect(destination)
      osc.start(t)
      osc.stop(t + 0.06)
      break
    }

    case 'clap': {
      // Layered multi-burst clap
      const offsets = [0, 0.009, 0.018]
      offsets.forEach((off, i) => {
        const noise = ctx.createBufferSource()
        noise.buffer = getNoiseBuffer(ctx)

        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.setValueAtTime(1250 * pitch, t + off)
        bp.Q.value = 1.6

        const gain = ctx.createGain()
        const isLast = i === offsets.length - 1
        gain.gain.setValueAtTime(0.0001, t + off)
        gain.gain.linearRampToValueAtTime(peak * (isLast ? 0.8 : 0.48), t + off + 0.002)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + off + (isLast ? 0.11 : 0.025))

        noise.connect(bp)
        bp.connect(gain)
        gain.connect(destination)

        noise.start(t + off)
        noise.stop(t + off + 0.12)
      })
      break
    }
  }
}

/**
 * Resolves the right voice + gain multiplier for a given beat event using ClickConfig.
 */
export function triggerClickEvent(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  config: ClickConfig,
  accentLevel: AccentLevel,
  subIndex: number,
  isCountIn: boolean
) {
  if (accentLevel === 0) return

  if (isCountIn) {
    const mult = accentLevel === 3 ? 1.0 : 0.72
    scheduleSynthClick(ctx, destination, time, config.countInVoice, mult)
    return
  }

  if (subIndex > 0) {
    // Subdivisions are gentler than main beats so the pulse stays clear
    scheduleSynthClick(ctx, destination, time, config.normalVoice, 0.38)
    return
  }

  if (accentLevel === 3) {
    scheduleSynthClick(ctx, destination, time, config.accentVoice, 1.0)
  } else if (accentLevel === 2) {
    scheduleSynthClick(ctx, destination, time, config.normalVoice, 0.88)
  } else {
    scheduleSynthClick(ctx, destination, time, config.normalVoice, 0.56)
  }
}
