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

const ROW_MARK_RE = /^(?:[|:]+|[-–—·/%]|x\d+|\d+x)$/i

// Also accepts "C(add9)", which the chord token pattern alone does not
const looksLikeChord = (token: string) => isChordToken(token.replace(/\([^)]*\)/g, ''))

const unwrap = (token: string) => token.replace(/^\(|\)$/g, '')

function headingName(line: string): string | null {
  const known = formatSectionHeader(line, false)
  if (known) return known
  // Section names typed by the user ("Refren final x2") must not be read as a chord
  const name = line.trim().match(/^\[([^\][]+)\]$/)?.[1].trim()
  if (!name || name.length < 2 || looksLikeChord(name) || /^(x\d+|\d+x|n\.?c\.?)$/i.test(name)) return null
  return name
}

/** An unbracketed row made of chords, possibly with bars and repeat marks */
function isChordRow(line: string): boolean {
  if (line.includes('[')) return false
  const tokens = line.trim().split(/\s+/)
  return (
    tokens.some((t) => looksLikeChord(unwrap(t))) &&
    tokens.every((t) => ROW_MARK_RE.test(t) || looksLikeChord(unwrap(t)))
  )
}

const bracketRow = (line: string) =>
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
      const pure = line.trim().split(/\s+/).every((t) => !ROW_MARK_RE.test(t))
      if (pure && next.trim() && !next.includes('[') && !headingName(next) && !isChordRow(next)) {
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

const sectionKey = (name: string) =>
  (formatSectionHeader(name, true) ?? formatSectionHeader(`[${name}]`, true) ?? name)
    .trim()
    .toLowerCase()

const progressionLine = (progression: string | null) =>
  (progression ?? '')
    .replace(/\|/g, ' | ')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((t) => {
      const bare = t.replace(/^\[|\]$/g, '')
      return looksLikeChord(bare) ? `[${bare}]` : t
    })
    .join('   ')

const comparable = (text: string) => `\n${text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').trim()}\n`.toLowerCase()

/** Builds one chart from the old `lyrics` and `structure` fields */
export function composeChart(lyrics: string | null, structure: OldSection[] | null): string {
  const words = (lyrics ?? '').replace(/\r\n/g, '\n').trim()
  if (chartSections(words).some((s) => s.chords.some(looksLikeChord))) return words

  const known = comparable(words)
  const newText = (section: OldSection) => {
    const text = (section.lyrics ?? '').trim()
    return text && !known.includes(comparable(text)) ? text : ''
  }
  const sections = structure ?? []
  const placed = new Set<OldSection>()
  const written = new Set<string>()

  const out = words ? words.split('\n') : []
  for (let i = 0; i < out.length; i++) {
    const heading = headingName(out[i])
    if (!heading) continue
    const same = sections.filter((s) => sectionKey(s.name) === sectionKey(heading))
    const rows = new Set(same.map((s) => progressionLine(s.progression)).filter(Boolean))
    for (const section of same) {
      placed.add(section)
      const text = newText(section)
      if (text && !written.has(text)) {
        written.add(text)
        rows.add(text)
      }
    }
    out.splice(i + 1, 0, ...rows)
    i += rows.size
  }

  const rest = sections
    .filter((s) => !placed.has(s))
    // Next to existing words, a section with nothing to add would be an empty heading
    .filter((s) => !words || progressionLine(s.progression) || newText(s))
    .map((s) =>
      [`[${s.name}]`, progressionLine(s.progression), newText(s).replace(/\r\n/g, '\n')]
        .filter(Boolean)
        .join('\n')
    )

  return [out.join('\n'), ...rest].filter(Boolean).join('\n\n')
}
