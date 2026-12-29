import { chordLabel, chordOf, heardIn } from '@/domain/key'
import type { CanvasLayer } from '@/types/canvas'
import { formatChord, parseChord } from './chordEngine'
import { createReader, type LabelContext, type Reading } from './boardSongs'

export interface ChordText {
  /** In the key the song is written in, like the chords of its chart */
  chord: string
  /** What to show when the chord alone would be spelled another way, such as Db for C# */
  shownAs?: string
  /** The key that spelling is for, see `heardIn`; without it, the text is never read as a chord */
  shownIn?: string
}

/** What to save for a chord that must read as `text` in letters */
export function chordAs(text: string, { key, steps }: Pick<Reading, 'key' | 'steps'>): ChordText {
  // "b3" is a degree, not a B chord
  const isDegree = /^b\d/.test(text)
  const parsed = isDegree ? null : chordOf(text)
  if (!parsed) return { chord: text, shownAs: isDegree ? text : undefined, shownIn: undefined }

  const written = parseChord(key) ? formatChord(parsed, -steps, key) : chordLabel(text, key, -steps, 'letters')
  const chord = steps ? written : text
  const isSame = chordLabel(chord, key, steps, 'letters').toLowerCase() === text.trim().toLowerCase()
  return { chord, shownAs: isSame ? undefined : text.trim(), shownIn: isSame ? undefined : heardIn(key, steps) }
}

/** Ties a layer to the chosen song and row, so that choosing another one does not change it */
function tieToChosen({ songs, rows, activeSongId, activeItemId }: LabelContext) {
  if (!songs.some((s) => s.id === activeSongId)) return {}
  const ofSong = rows.filter((r) => r.songId === activeSongId)
  const row = ofSong.find((r) => r.itemId === activeItemId) ?? ofSong[0]
  return { songRef: activeSongId!, ...(row && { programItemId: row.itemId }) }
}

/** New chords holding what the user pressed or typed, made to read exactly so */
export function writeHeardChords(
  added: CanvasLayer[],
  onBoard: CanvasLayer[],
  context: LabelContext
): CanvasLayer[] {
  const tied = added.map((l) => ({ ...l, ...tieToChosen(context) }))
  const read = createReader([...onBoard, ...tied], context)
  return tied.map((l) => ({ ...l, content: { ...l.content, ...chordAs(l.content.chord, read(l)) } }))
}

/** What changes on a chord when the user writes `text` over what it shows */
export function editChord(
  layer: CanvasLayer,
  text: string,
  onBoard: CanvasLayer[],
  context: LabelContext
): Partial<CanvasLayer> {
  const reading = createReader(onBoard, context)(layer)
  return {
    ...(reading.isLoose && tieToChosen(context)),
    content: { ...layer.content, ...chordAs(text, reading) },
  }
}
