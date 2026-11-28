import { Chord, Note, Scale } from '@tonaljs/tonal'

export type PaletteKind = 'note' | 'scale' | 'chord'
export type PlaybackMode =
  | 'simultaneous'
  | 'arp-up'
  | 'arp-down'
  | 'arp-updown'
  | 'scale-up'
  | 'scale-down'
  | 'scale-updown'

export const ROOT_NOTES = [
  { label: 'C', value: 'C' },
  { label: 'C# / Db', value: 'C#' },
  { label: 'D', value: 'D' },
  { label: 'D# / Eb', value: 'Eb' },
  { label: 'E', value: 'E' },
  { label: 'F', value: 'F' },
  { label: 'F# / Gb', value: 'F#' },
  { label: 'G', value: 'G' },
  { label: 'G# / Ab', value: 'Ab' },
  { label: 'A', value: 'A' },
  { label: 'A# / Bb', value: 'Bb' },
  { label: 'B', value: 'B' },
] as const

export const SCALE_TYPES = [
  { id: 'major', label: 'Major' },
  { id: 'minor', label: 'Minor Natural' },
  { id: 'harmonic minor', label: 'Minor Armonic' },
  { id: 'melodic minor', label: 'Minor Melodic' },
  { id: 'dorian', label: 'Dorian' },
  { id: 'phrygian', label: 'Phrygian' },
  { id: 'lydian', label: 'Lydian' },
  { id: 'mixolydian', label: 'Mixolydian' },
  { id: 'locrian', label: 'Locrian' },
  { id: 'major pentatonic', label: 'Pentatonică Major' },
  { id: 'minor pentatonic', label: 'Pentatonică Minor' },
  { id: 'blues', label: 'Blues' },
] as const

export const CHORD_TYPES = [
  { id: '', label: 'Major' },
  { id: 'm', label: 'Minor (m)' },
  { id: 'dim', label: 'dim' },
  { id: 'aug', label: 'aug' },
  { id: 'sus2', label: 'sus2' },
  { id: 'sus4', label: 'sus4' },
  { id: '6', label: '6' },
  { id: 'm6', label: 'm6' },
  { id: '7', label: '7' },
  { id: 'maj7', label: 'maj7' },
  { id: 'm7', label: 'm7' },
  { id: 'm7b5', label: 'm7b5' },
  { id: 'dim7', label: 'dim7' },
  { id: 'add9', label: 'add9' },
  { id: '9', label: '9' },
  { id: 'maj9', label: 'maj9' },
  { id: 'm9', label: 'm9' },
  { id: '11', label: '11' },
  { id: '13', label: '13' },
] as const

export interface ResolvedMusicalSelection {
  valid: boolean
  label: string
  notes: string[]       // Notes with octaves, e.g. ['C4', 'E4', 'G4', 'B4']
  displayNames: string[] // Pitch classes, e.g. ['C', 'E', 'G', 'B']
  error?: string
}

/**
 * Given pitch-class note names from Tonal (e.g. ['G', 'B', 'D']),
 * assign ascending octaves starting from startOctave so voices never fold down awkwardly.
 */
function assignAscendingOctaves(pitchClasses: string[], startOctave: number): string[] {
  const result: string[] = []
  let prevMidi = -1

  for (const raw of pitchClasses) {
    const pc = Note.pitchClass(raw) || raw
    let oct = startOctave
    let candidate = `${pc}${oct}`
    let midi = Note.midi(candidate) ?? 60

    while (prevMidi !== -1 && midi <= prevMidi) {
      oct += 1
      candidate = `${pc}${oct}`
      midi = Note.midi(candidate) ?? midi + 12
    }

    // Simplify double sharps/flats for clean Tone.js & keyboard display
    const simplified = Note.simplify(candidate) || candidate
    result.push(simplified)
    prevMidi = Note.midi(simplified) ?? midi
  }

  return result
}

/**
 * Resolves a single note, scale, or chord selection into exact notes with octaves using Tonal.js.
 */
export function resolveSelectionToNotes(params: {
  kind: PaletteKind
  root: string
  octave: number
  scaleType: string
  chordType: string
  slashBass?: string
}): ResolvedMusicalSelection {
  const { kind, root, octave, scaleType, chordType, slashBass } = params

  if (kind === 'note') {
    const note = Note.simplify(`${root}${octave}`) || `${root}${octave}`
    const pc = Note.pitchClass(note) || root
    return {
      valid: true,
      label: `Notă ${note}`,
      notes: [note],
      displayNames: [pc],
    }
  }

  if (kind === 'scale') {
    const scaleData = Scale.get(`${root} ${scaleType}`)
    if (scaleData.empty || scaleData.notes.length === 0) {
      return {
        valid: false,
        label: `${root} ${scaleType}`,
        notes: [],
        displayNames: [],
        error: `Gama "${root} ${scaleType}" nu a putut fi recunoscută.`,
      }
    }

    const ascending = assignAscendingOctaves(scaleData.notes, octave)
    // Add the octave resolution tonic at top (e.g. C4..B4 + C5)
    const firstMidi = Note.midi(ascending[0])
    if (firstMidi !== null) {
      const topTonic = Note.fromMidi(firstMidi + 12)
      if (topTonic) ascending.push(topTonic)
    }

    const displayNames = ascending.map((n) => Note.pitchClass(n) || n)
    const scaleLabel = SCALE_TYPES.find((s) => s.id === scaleType)?.label || scaleType
    return {
      valid: true,
      label: `${root} ${scaleLabel}`,
      notes: ascending,
      displayNames,
    }
  }

  // Chord mode (with optional slash bass)
  const symbol = `${root}${chordType}${slashBass ? `/${slashBass}` : ''}`
  return resolveChordText(symbol, octave)
}

/**
 * Parses a free-text chord symbol (e.g. "Cmaj7", "F#m7b5", "G/B", "D/F#") via Tonal.js.
 */
export function resolveChordText(rawInput: string, octave = 4): ResolvedMusicalSelection {
  const cleaned = rawInput.trim().replace(/\s+/g, '')
  if (!cleaned) {
    return {
      valid: false,
      label: '',
      notes: [],
      displayNames: [],
      error: 'Introdu un simbol de acord (ex: Cmaj7, F#m7b5, G/B).',
    }
  }

  // Handle slash chord cleanly so the bass note sits below the main voicing
  const slashParts = cleaned.split('/')
  const mainSymbol = slashParts[0]
  const bassRaw = slashParts.length === 2 ? slashParts[1] : undefined

  const chord = Chord.get(cleaned)
  const fallbackMain = Chord.get(mainSymbol)
  const activeChord = !chord.empty ? chord : fallbackMain

  if (activeChord.empty || activeChord.notes.length === 0) {
    return {
      valid: false,
      label: cleaned,
      notes: [],
      displayNames: [],
      error: `Acordul "${cleaned}" nu a fost recunoscut. Exemple valide: Cmaj7, Am7, F#m7b5, D/F#, G/B.`,
    }
  }

  // Validate bass note if slash chord was provided
  let bassNoteWithOctave: string | null = null
  let bassPc: string | null = null
  if (bassRaw) {
    const parsedBassPc = Note.pitchClass(bassRaw)
    if (!parsedBassPc) {
      return {
        valid: false,
        label: cleaned,
        notes: [],
        displayNames: [],
        error: `Nota de bas "/${bassRaw}" nu este validă (folosește A-G cu # sau b).`,
      }
    }
    bassPc = Note.simplify(parsedBassPc) || parsedBassPc
  }

  // Build upper chord notes via Tonal
  const upperPitchClasses = (!fallbackMain.empty ? fallbackMain.notes : activeChord.notes).map(
    (n) => Note.simplify(Note.pitchClass(n) || n) || n
  )
  const upperNotes = assignAscendingOctaves(upperPitchClasses, octave)

  if (bassPc) {
    const lowestUpperMidi = Note.midi(upperNotes[0]) ?? 60
    let bassOct = Math.max(2, octave - 1)
    let candidate = `${bassPc}${bassOct}`
    let bassMidi = Note.midi(candidate) ?? 48
    // Keep bass clearly below the chord root, but not too muddy
    while (bassMidi >= lowestUpperMidi && bassOct > 1) {
      bassOct -= 1
      candidate = `${bassPc}${bassOct}`
      bassMidi = Note.midi(candidate) ?? bassMidi - 12
    }
    while (lowestUpperMidi - bassMidi > 16 && bassOct < 5) {
      bassOct += 1
      candidate = `${bassPc}${bassOct}`
      bassMidi = Note.midi(candidate) ?? bassMidi + 12
    }
    bassNoteWithOctave = Note.simplify(candidate) || candidate
  }

  const finalNotes = bassNoteWithOctave ? [bassNoteWithOctave, ...upperNotes] : upperNotes
  const displayNames = finalNotes.map((n) => Note.pitchClass(n) || n)

  return {
    valid: true,
    label: cleaned,
    notes: finalNotes,
    displayNames,
  }
}

/**
 * Orders notes according to the selected playback direction.
 */
export function buildSequenceOrder(notes: string[], mode: PlaybackMode): string[] {
  if (notes.length <= 1 || mode === 'simultaneous') return notes
  if (mode === 'arp-up' || mode === 'scale-up') return [...notes]
  if (mode === 'arp-down' || mode === 'scale-down') return [...notes].reverse()
  // Up & Down without duplicating the top turning note
  const reversed = [...notes].reverse().slice(1)
  return [...notes, ...reversed]
}
