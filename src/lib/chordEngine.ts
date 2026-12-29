export interface ChordObj {
  rootIndex: number;
  quality: string;
  bassIndex: number | null;
  originalString: string;
}

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const NOTES_FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

// Keys that traditionally use sharps
const SHARP_KEYS = ['G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m']
// Keys that traditionally use flats
const FLAT_KEYS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']

export function getNoteIndex(note: string): number {
  let idx = NOTES_SHARP.indexOf(note)
  if (idx === -1) idx = NOTES_FLAT.indexOf(note)
  return idx
}

export function parseChord(chordString: string): ChordObj | null {
  const trimmed = chordString.trim()
  if (!trimmed) return null

  // Matches: 
  // 1. Root Note (A-G followed by optional # or b)
  // 2. Quality/Extension (everything in between)
  // 3. Optional Bass Note (starts with / followed by A-G and optional # or b)
  const regex = /^([CDEFGAB][#b]?)(.*?)(?:\/([CDEFGAB][#b]?))?$/i
  const match = trimmed.match(regex)

  if (!match) return null

  const rootNote = match[1]
  const rootIndex = getNoteIndex(
    rootNote.charAt(0).toUpperCase() + rootNote.slice(1).toLowerCase()
  )
  
  if (rootIndex === -1) return null

  const quality = match[2] || ''
  
  let bassIndex: number | null = null
  if (match[3]) {
    const bassNote = match[3]
    bassIndex = getNoteIndex(
      bassNote.charAt(0).toUpperCase() + bassNote.slice(1).toLowerCase()
    )
  }

  return {
    rootIndex,
    quality,
    bassIndex,
    originalString: trimmed
  }
}

export function formatChord(
  chord: ChordObj, 
  transpose_steps: number, 
  targetKey?: string,
  display_format: 'letters' | 'nashville' | 'solfege' = 'letters'
): string {
  // Nashville numbers describe the degree inside the key, so transposing the song never changes them
  const steps = display_format === 'nashville' ? 0 : transpose_steps
  const transposedRoot = (chord.rootIndex + steps + 120) % 12
  const useFlats = targetKey ? FLAT_KEYS.includes(targetKey) : false
  const notesArray = useFlats ? NOTES_FLAT : NOTES_SHARP

  let rootStr = notesArray[transposedRoot]
  
  // Solfege translation
  if (display_format === 'solfege') {
    const solfegeMap: Record<string, string> = {
      'C': 'Do', 'C#': 'Do#', 'Db': 'Reb',
      'D': 'Re', 'D#': 'Re#', 'Eb': 'Mib',
      'E': 'Mi',
      'F': 'Fa', 'F#': 'Fa#', 'Gb': 'Solb',
      'G': 'Sol', 'G#': 'Sol#', 'Ab': 'Lab',
      'A': 'La', 'A#': 'La#', 'Bb': 'Sib',
      'B': 'Si'
    }
    rootStr = solfegeMap[rootStr] || rootStr
  }

  // Nashville Number System (1-7)
  if (display_format === 'nashville' && targetKey) {
    const keyParsed = parseChord(targetKey)
    if (keyParsed) {
      const keyIndex = keyParsed.rootIndex
      const diff = (transposedRoot - keyIndex + 12) % 12
      // Standard major scale intervals: 0, 2, 4, 5, 7, 9, 11
      const nashvilleMap: Record<number, string> = {
        0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7'
      }
      rootStr = nashvilleMap[diff] || rootStr
    }
  }

  let result = rootStr + chord.quality

  if (chord.bassIndex !== null) {
    const transposedBass = (chord.bassIndex + steps + 120) % 12
    let bassStr = notesArray[transposedBass]
    
    if (display_format === 'solfege') {
      const solfegeMap: Record<string, string> = {
        'C': 'Do', 'C#': 'Do#', 'Db': 'Reb',
        'D': 'Re', 'D#': 'Re#', 'Eb': 'Mib',
        'E': 'Mi',
        'F': 'Fa', 'F#': 'Fa#', 'Gb': 'Solb',
        'G': 'Sol', 'G#': 'Sol#', 'Ab': 'Lab',
        'A': 'La', 'A#': 'La#', 'Bb': 'Sib',
        'B': 'Si'
      }
      bassStr = solfegeMap[bassStr] || bassStr
    } else if (display_format === 'nashville' && targetKey) {
      const keyParsed = parseChord(targetKey)
      if (keyParsed) {
        const keyIndex = keyParsed.rootIndex
        const diff = (transposedBass - keyIndex + 12) % 12
        const nashvilleMap: Record<number, string> = {
          0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7'
        }
        bassStr = nashvilleMap[diff] || bassStr
      }
    }
    
    result += `/${bassStr}`
  }

  return result
}

const CHROMATIC_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MINOR_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']

/** Name of `key` after moving it by `steps` semitones, e.g. ('D', 2) => 'E' */
export function transposeKeyName(key: string, steps: number): string {
  const parsed = parseChord(key)
  if (!parsed || steps === 0) return key
  const names = /^m(?!aj)/.test(parsed.quality) ? MINOR_KEYS : CHROMATIC_KEYS
  return names[(parsed.rootIndex + steps + 120) % 12] + parsed.quality
}

export function getDiatonicChords(keyString: string): string[] {
  const keyChord = parseChord(keyString)
  if (!keyChord) return ['C', 'Dm', 'Em', 'F', 'G', 'Am'] // Fallback to C major

  const rootIndex = keyChord.rootIndex
  const isMinor = keyChord.quality.toLowerCase().includes('m') && !keyChord.quality.toLowerCase().includes('maj')

  const useFlats = FLAT_KEYS.includes(keyString)
  const notesArray = useFlats ? NOTES_FLAT : NOTES_SHARP

  const chords: string[] = []

  if (isMinor) {
    // Minor diatonic: i, ii°, III, iv, v, VI, VII
    const intervals = [0, 2, 3, 5, 7, 8, 10]
    const qualities = ['m', 'dim', '', 'm', 'm', '', '']
    for (let i = 0; i < intervals.length; i++) {
      if (i === 1 || i === 6) continue; // Skip dim and VII for basic 6-grid palette usually used
      // Actually standard 6 minor chords: i, III, iv, v, VI, VII
      // Wait, standard palette for minor: Am, C, Dm, Em, F, G
      // Let's just output the 6 primary chords
    }
    // Simplest: just build standard 6
    chords.push(
      notesArray[(rootIndex + 0) % 12] + 'm', // i
      notesArray[(rootIndex + 3) % 12] + '',  // III
      notesArray[(rootIndex + 5) % 12] + 'm', // iv
      notesArray[(rootIndex + 7) % 12] + 'm', // v
      notesArray[(rootIndex + 8) % 12] + '',  // VI
      notesArray[(rootIndex + 10) % 12] + ''  // VII
    )
  } else {
    // Major diatonic: I, ii, iii, IV, V, vi
    chords.push(
      notesArray[(rootIndex + 0) % 12] + '',  // I
      notesArray[(rootIndex + 2) % 12] + 'm', // ii
      notesArray[(rootIndex + 4) % 12] + 'm', // iii
      notesArray[(rootIndex + 5) % 12] + '',  // IV
      notesArray[(rootIndex + 7) % 12] + '',  // V
      notesArray[(rootIndex + 9) % 12] + 'm'  // vi
    )
  }

  return chords
}
