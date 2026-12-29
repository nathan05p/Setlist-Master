import { formatChord, parseChord, transposeKeyName, type ChordObj } from '@/lib/chordEngine'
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

// Directions written among chords, which start with the letter of a note. Anything else after a note
// counts as a chord, because there are more ways to write one than a list can hold.
const WORDS = new Set(
  `acapella acappella accel accelerando accent accents acoustic ad adlib again all alt alternate amen
  backing ballad band bar bars bass beat beats big bis both brass break breakdown breath bridge build buildup
  call capo cello chant choir chord chords chorus clap claps clean click coda count crash cresc crescendo cue cut
  da dal dc ds decrescendo descant diamond diamonds diminuendo direct dom double down drone drop drum drums duet dynamics
  each easy echo electric end ending everybody everyone extra
  fade fast faster female fermata fill fills final finale fine finish first forte free freely full
  gently girls groove group guitar guitars
  acord acorduri acustic alamuri apoi armonie armonii atentie baieti barbati bas batai baterie
  chitara chitare chitari clape cor coral corul crestere deschis din doar dublu dupa ecou egal
  fara femei fete fin finala finalul flaut gata grup grupul
  add aug dim`.split(/\s+/)
)
const PHRASE_RE = /^(?:a cap+ella|a tempo|d\. ?[cs]\b)/

function isWord(text: string): boolean {
  const plain = text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return PHRASE_RE.test(plain) || WORDS.has(plain.match(/^[a-z]+/)?.[0] ?? '')
}

/** The chord written in `text`; null for anything else, also for words such as "Coda" or "Fade" */
export const chordOf = (text: string): ChordObj | null => (isWord(text) ? null : parseChord(text))

/** Without a key, a flat stays a flat and a sharp a sharp; a plain note goes with the other one, or sharp */
function spelledByItself(chord: ChordObj, steps: number, format: 'letters' | 'solfege'): string {
  const root = chord.originalString.match(/^.([#b]?)/)![1]
  const bass = chord.bassIndex === null ? '' : chord.originalString.match(/([#b]?)$/)![1]
  const write = (note: Partial<ChordObj>, sign: string) =>
    formatChord({ ...chord, bassIndex: null, ...note }, steps, sign === 'b' ? 'F' : 'C', format)
  const top = write({}, root || bass)
  return chord.bassIndex === null ? top : `${top}/${write({ rootIndex: chord.bassIndex, quality: '' }, bass || root)}`
}

/** A chord of a song in `key`, moved by `steps`; anything that is not a chord stays as written */
export function chordLabel(chord: string, key: string, steps: number, format: DisplayFormat): string {
  const parsed = chordOf(chord)
  if (!parsed) return chord
  if (parseChord(key)) {
    return formatChord(parsed, steps, format === 'nashville' ? key : transposeKeyName(key, steps), format)
  }
  // Without a key there are no degrees to number
  if (format === 'solfege') return spelledByItself(parsed, steps, format)
  return steps === 0 ? chord : spelledByItself(parsed, steps, 'letters')
}

/** Names what a chord is heard in: the key, or only the steps where there is no key */
export const heardIn = (key: string, steps: number): string =>
  parseChord(key) ? transposeKeyName(key, steps) : String(normalizeSteps(steps))

const HALF_STEPS = Array.from({ length: 12 }, (_, i) => i)

/** Every key a song can be given, the major ones first */
export const KEY_CHOICES: string[] = ['C', 'Cm'].flatMap((key) =>
  HALF_STEPS.map((steps) => transposeKeyName(key, steps))
)

/** True for a key written with letters. "Mi" is none, and "Do" is not a D. */
export const isKey = (text: string): boolean => /^[A-G][#b]?m?$/.test(text)

/** The keys a song in `original` can be moved to, from C up; major stays major and minor minor */
export function keysFrom(original: string): string[] {
  const root = parseChord(original)?.rootIndex
  if (root === undefined) return []
  return HALF_STEPS.map((note) => transposeKeyName(original, normalizeSteps(note - root)))
}
