export interface LandingSetlistSong {
  id: string
  title: string
  key: string
  bpm: number
  meter: string
  progression: string
}

export interface LandingSetlist {
  badge: string
  label: string
  subtitle: string
  songs: LandingSetlistSong[]
}

/** The example program of the landing page. */
export const PREVIEW_SETLIST: LandingSetlist = {
  badge: 'Exemplu · Previzualizare PCO',
  label: 'Duminică',
  subtitle: 'Program demonstrativ · Autentifică-te pentru planul tău',
  songs: [
    {
      id: 'pv-1',
      title: 'Cât de mare ești',
      key: 'G',
      bpm: 72,
      meter: '4/4',
      progression: 'G · Em7 · C · D',
    },
    {
      id: 'pv-2',
      title: 'Numele Tău înălțăm',
      key: 'D',
      bpm: 128,
      meter: '4/4',
      progression: 'D · G · Bm7 · A',
    },
    {
      id: 'pv-3',
      title: 'Mărețul har',
      key: 'A',
      bpm: 96,
      meter: '3/4',
      progression: 'A · D · E · F#m7',
    },
  ],
}

export function formatNextSundayRo(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? 0 : 7 - day
  const target = new Date(now)
  target.setDate(now.getDate() + diff)
  const formatted = target.toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

/**
 * Lightweight zero-dependency Web Audio metronome tick for instant BPM audition on the landing page.
 */
let sharedAudioCtx: AudioContext | null = null

export function playMetronomeTick(accent = false): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx()
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {})
    }
    const now = sharedAudioCtx.currentTime
    const osc = sharedAudioCtx.createOscillator()
    const gain = sharedAudioCtx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1046.5 : 740, now)
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, now + 0.045)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(accent ? 0.16 : 0.08, now + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)

    osc.connect(gain)
    gain.connect(sharedAudioCtx.destination)

    osc.start(now)
    osc.stop(now + 0.075)
  } catch {
    // Audio playback silently ignored if blocked by browser policy
  }
}
