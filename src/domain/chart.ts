import { formatSectionHeader, isChordToken } from '@/lib/pcoChordPro'

export interface ChartChunk {
  chord: string | null
  text: string
}

export interface ChartSection {
  name: string
  chords: string[]
  lines: ChartChunk[][]
}

export interface OldSection {
  name: string
  progression: string | null
  lyrics: string | null
}

const ROW_MARK_RE = /^(?:[|:]+|[-–—·/%]|x\d+|\d+x|n\.?c\.?)$/i

// Also accepts "C(add9)", which the chord token pattern alone does not
const looksLikeChord = (token: string) => isChordToken(token.replace(/\([^)]*\)/g, ''))

/** Bars, repeats and dashes written between chords */
export const isRowMark = (token: string) => ROW_MARK_RE.test(unwrap(token))

/** Nothing but such marks; also true for an empty text */
const isMarkRow = (text: string) => text.split(/\s+/).every((t) => !t || isRowMark(t))

/** How many times something is played: "x2", "2x" or "(x2)" */
export const isRepeat = (token: string) => /^(?:x\d+|\d+x)$/i.test(unwrap(token))

/** The chord written as a word of a row, without its brackets or parentheses; null for anything else */
export function chordIn(token: string): string | null {
  const chord = unwrap(token.replace(/^\[|\]$/g, ''))
  return looksLikeChord(chord) ? chord : null
}

/** Drops the parentheses around chords, as in "(G D)", but not the one closing "Am7(b5)" */
function unwrap(token: string): string {
  if (/^\((?:[^()]|\([^()]*\))*\)$/.test(token)) return token.slice(1, -1)
  const extra = token.split('(').length - token.split(')').length
  if (extra > 0) return token.replace(/^\(/, '')
  return extra < 0 ? token.replace(/\)$/, '') : token
}

export function headingName(line: string): string | null {
  const known = formatSectionHeader(line, false)
  if (known) return known
  // Section names typed by the user ("Refren final x2") must not be read as a chord
  const name = line.trim().match(/^\[([^\][]+)\]$/)?.[1].trim()
  if (!name || name.length < 2 || looksLikeChord(name) || /^(x\d+|\d+x|n\.?c\.?)$/i.test(name)) return null
  return name
}

/** An unbracketed row made of chords, possibly with bars and repeat marks */
export function isChordRow(line: string): boolean {
  if (line.includes('[')) return false
  const tokens = line.trim().split(/\s+/)
  return (
    // "Amin" alone is the word, not an A minor chord
    tokens.some((t) => looksLikeChord(unwrap(t)) && unwrap(t) !== 'Amin') &&
    tokens.every((t) => isRowMark(t) || looksLikeChord(unwrap(t)))
  )
}

/** The same row with each of its chords in brackets */
export const bracketRow = (line: string) =>
  line.replace(/\S+/g, (t) => (looksLikeChord(unwrap(t)) ? `[${unwrap(t)}]` : t))

/** Places each chord of `row` into `words` at the column it was written above */
function mergeRow(row: string, words: string): string {
  let result = ''
  let taken = 0
  for (const match of row.matchAll(/\S+/g)) {
    result += `${words.slice(taken, match.index)}[${unwrap(match[0])}]`
    taken = match.index
  }
  return result + words.slice(taken)
}

function parseLine(line: string): ChartChunk[] {
  // split with a capture group alternates text and chord: text, chord, text, ...
  const parts = line.split(/\[([^\]]*)\]/)
  const chunks: ChartChunk[] = parts[0] ? [{ chord: null, text: parts[0] }] : []
  for (let i = 1; i < parts.length; i += 2) {
    chunks.push({ chord: parts[i].trim() || null, text: parts[i + 1] })
  }
  return chunks
}

/** A row of chords with nothing to sing, only bars and repeats between them */
export const isMarkedRow = (line: ChartChunk[]): boolean =>
  line.some((c) => c.chord) && line.every((c) => isMarkRow(c.text))

/**
 * What is played in a section: its chords, and how many times. The rows run together, but where
 * something is repeated they stay as written, and a new one starts after each repeat: otherwise it
 * would not be clear what is played again.
 */
export function playedRows({ lines }: ChartSection): string[][] {
  const rows: string[][] = [[]]
  const add = (text: string) => {
    rows[rows.length - 1].push(text)
    if (isRepeat(text)) rows.push([])
  }
  for (const line of lines) {
    // Among words with no chords, "2x" may be part of what is sung
    const isPlayed = line.some((c) => c.chord) || line.every((c) => isMarkRow(c.text))
    if (!isPlayed) continue
    for (const { chord, text } of line) {
      if (chord) add(chord)
      text.split(/\s+/).filter(isRepeat).forEach(add)
    }
    rows.push([])
  }
  const played = rows.filter((row) => row.length)
  return played.flat().some(isRepeat) ? played : [played.flat()].filter((row) => row.length)
}

/** A line cut where it may break on a narrow screen: whole words, each with the chords inside it */
export function lineWords(line: ChartChunk[]): ChartChunk[][] {
  const words: ChartChunk[][] = []
  let isInWord = false
  for (const { chord, text } of line) {
    text.split(/\s+/).forEach((part, i) => {
      if (i > 0) isInWord = false
      const chunk = { chord: i === 0 ? chord : null, text: part }
      if (!chunk.chord && !part) return
      if (isInWord) words[words.length - 1].push(chunk)
      else words.push([chunk])
      isInWord = true
    })
  }
  return words
}

const DIRECTIVE_RE = /^\s*\{[^{}]*\}\s*$/

/** The chart without the rows a ChordPro file keeps for programs, such as {title: ...} or {comment: ...} */
export const withoutDirectives = (chart: string): string =>
  chart
    .split(/\r?\n/)
    .filter((row) => !DIRECTIVE_RE.test(row))
    .join('\n')

export function chartSections(chart: string): ChartSection[] {
  const sections: ChartSection[] = []
  const rows = chart.split(/\r?\n/).map((r) => r.trimEnd())
  const open = (name: string) => {
    const section: ChartSection = { name, chords: [], lines: [] }
    sections.push(section)
    return section
  }
  let current: ChartSection | null = null

  for (let i = 0; i < rows.length; i++) {
    let line = rows[i]
    if (!line.trim()) continue

    const name = headingName(line)
    if (name) {
      current = open(name)
      continue
    }

    if (isChordRow(line)) {
      const next = rows[i + 1] ?? ''
      // Columns only mean something for a row of pure chords above plain words
      const pure = line.trim().split(/\s+/).every((t) => !isRowMark(t))
      if (pure && next.trim() && !isMarkRow(next) && !next.includes('[') && !headingName(next) && !isChordRow(next)) {
        line = mergeRow(line, next)
        i += 1
      } else {
        line = bracketRow(line)
      }
    }

    const chunks = parseLine(line)
    current ??= open('')
    current.lines.push(chunks)
    current.chords.push(...chunks.flatMap((c) => (c.chord ? [c.chord] : [])))
  }

  return sections
}

export const sectionKey = (name: string) =>
  (formatSectionHeader(name, true) ?? formatSectionHeader(`[${name}]`, true) ?? name)
    .trim()
    .toLowerCase()

function bracketProgressionToken(token: string): string {
  const bare = unwrap(token.replace(/^\[|\]$/g, ''))
  if (looksLikeChord(bare)) return `[${bare}]`
  // "G-D-Em-C": split only when every part is a chord, so hyphenated words stay whole
  const parts = token.split(/([-–—])/)
  const chords = parts.filter((_, i) => i % 2 === 0).map(unwrap)
  if (!chords.every(looksLikeChord)) return token
  return parts.map((part, i) => (i % 2 ? part : `[${chords[i / 2]}]`)).join('')
}

const progressionLine = (progression: string | null) =>
  (progression ?? '')
    .replace(/\|/g, ' | ')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(bracketProgressionToken)
    .join('   ')

const comparable = (text: string) => `\n${text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').trim()}\n`.toLowerCase()

const chordsOf = (text: string) =>
  chartSections(text).flatMap((s) => s.chords.filter(looksLikeChord))

const plainWords = (text: string) =>
  text
    .split('\n')
    .filter((line) => !isChordRow(line) && !headingName(line))
    .join('\n')
    .replace(/\[[^\]]*\]/g, '')

const includesRun = (chords: string[], run: string[]) =>
  chords.some((_, i) => run.every((chord, j) => chords[i + j] === chord))

/**
 * Builds one chart from the old `lyrics` and `structure` fields.
 * A section of the lyrics that already has chords is never changed.
 */
export function composeChart(lyrics: string | null, structure: OldSection[] | null): string {
  const words = (lyrics ?? '').replace(/\r\n/g, '\n').trim()
  const sections = structure ?? []

  const known = comparable(words)
  const knownPlain = comparable(plainWords(words))
  const newText = (section: OldSection) => {
    const text = (section.lyrics ?? '').replace(/\r\n/g, '\n').trim()
    const wanted = comparable(text)
    // Text with its own chords is only "there" if the chords are there too
    const present = known.includes(wanted) || (!chordsOf(text).length && knownPlain.includes(wanted))
    return present ? '' : text
  }

  const blocks: { heading: string | null; lines: string[] }[] = [{ heading: null, lines: [] }]
  for (const line of words ? words.split('\n') : []) {
    if (headingName(line)) blocks.push({ heading: line, lines: [] })
    else blocks[blocks.length - 1].lines.push(line)
  }

  const matched = new Set<OldSection>()
  const written = new Set<string>()
  for (const block of blocks) {
    if (!block.heading) continue
    const key = sectionKey(headingName(block.heading)!)
    const same = sections.filter((s) => sectionKey(s.name) === key)
    same.forEach((s) => matched.add(s))
    if (chordsOf(block.lines.join('\n')).length) continue

    const rows = new Set(same.map((s) => progressionLine(s.progression)).filter(Boolean))
    for (const text of same.map(newText)) {
      if (text && !written.has(text)) {
        written.add(text)
        rows.add(text)
      }
    }
    block.lines.unshift(...rows)
  }

  // Without headings there is no section to match, so compare the chords themselves
  const loose = blocks.length === 1 ? chordsOf(words) : []
  const rest: string[] = []
  for (const section of sections) {
    const text = newText(section)
    let progression = ''
    if (matched.has(section)) {
      // Its section keeps its chords; only words found nowhere else still need a place
      if (!text || written.has(text)) continue
      written.add(text)
    } else {
      progression = progressionLine(section.progression)
      const chords = chordsOf(progression)
      if (!text && chords.length && includesRun(loose, chords)) progression = ''
      // Next to existing words, a section with nothing to add would be an empty heading
      if (words && !progression && !text) continue
    }
    rest.push([`[${section.name}]`, progression, text].filter(Boolean).join('\n'))
  }

  const out = blocks.flatMap((b) => (b.heading ? [b.heading, ...b.lines] : b.lines))
  return [out.join('\n'), ...rest].filter(Boolean).join('\n\n')
}

/** A short mark of what the chart says; spaces at the end of a line do not count */
export function chartStamp(chart: string): string {
  const text = chart.replace(/[^\S\n]*(?:\r?\n|$)/g, '\n').trim()
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return `${text.length.toString(36)}-${(hash >>> 0).toString(36)}`
}
