import { formatChord, parseChord, transposeKeyName, type ChordObj } from '@/lib/chordEngine'
import { looksLikeChord } from './chart'
import type { DisplayFormat } from './model'

/** The same interval as the shortest move, from -5 to 6 semitones */
export const normalizeSteps = (n: number): number => (((n + 5) % 12) + 12) % 12 - 5

const isMinor = (quality: string) => /^m(?!aj)/.test(quality)

/** Null when either key is unknown or one is major and the other minor */
export function semitonesBetween(from: string, to: string): number | null {
  const a = parseChord(from)
  const b = parseChord(to)
  if (!a || !b || isMinor(a.quality) !== isMinor(b.quality)) return null
  return normalizeSteps(b.rootIndex - a.rootIndex)
}

// What can follow the note in chords the token check does not know, such as "Cm(maj7)" or "G7alt"
const QUALITY_RE =
  /^(?:maj|min|m|dim|aug|sus|add|dom|alt|omit|no(?=\d)|o(?=\d|$)|[bx](?=\d)|[^\p{L}])*$/iu

/** The chord written in `text`; null for anything else, also for words such as "Coda" or "Fade" */
export function chordOf(text: string): ChordObj | null {
  const parsed = parseChord(text)
  const [first] = text.trim().split(/\s+/)
  if (!parsed || looksLikeChord(first) || !/^\p{L}{2,}[\d.!:]*$/u.test(first)) return parsed
  return QUALITY_RE.test(first.replace(/^[A-G][#b]?/i, '')) ? parsed : null
}

/** A chord of a song in `key`, moved by `steps`; anything that is not a chord stays as written */
export function chordLabel(chord: string, key: string, steps: number, format: DisplayFormat): string {
  const parsed = chordOf(chord)
  if (!parsed) return chord
  const isKeyKnown = !!parseChord(key)
  // Without a key there are no degrees to number
  const shown: DisplayFormat = format === 'nashville' && !isKeyKnown ? 'letters' : format
  // Nor a reason to write Bb as A#
  if (!isKeyKnown && steps === 0) {
    return shown === 'letters' ? chord : formatChord(parsed, 0, /[A-G]b/.test(chord) ? 'F' : 'C', shown)
  }
  return formatChord(parsed, steps, shown === 'nashville' ? key : transposeKeyName(key, steps), shown)
}

const HALF_STEPS = Array.from({ length: 12 }, (_, i) => i)

/** Every key a song can be given, the major ones first */
export const KEY_CHOICES: string[] = ['C', 'Cm'].flatMap((key) =>
  HALF_STEPS.map((steps) => transposeKeyName(key, steps))
)

/** The keys a song in `original` can be moved to, from C up; major stays major and minor minor */
export function keysFrom(original: string): string[] {
  const root = parseChord(original)?.rootIndex
  if (root === undefined) return []
  return HALF_STEPS.map((note) => transposeKeyName(original, normalizeSteps(note - root)))
}
