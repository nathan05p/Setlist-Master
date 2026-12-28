import type { Song } from '@/types/database'
import type { CanvasLayer } from '@/types/canvas'

export interface PcoChordProOptions {
  normalizeSectionHeaders?: boolean // Maps [Strofa 1] -> Verse 1, [Refren] -> Chorus for PCO auto-bolding
  includeStickyNotes?: boolean
}

export interface ParsedPreviewLine {
  type: 'section' | 'comment' | 'lyric' | 'blank'
  text: string
  segments?: { chord: string; lyric: string }[]
}

const SECTION_MAP: Record<string, string> = {
  strofa: 'Verse',
  strofă: 'Verse',
  vers: 'Verse',
  verse: 'Verse',
  refren: 'Chorus',
  chorus: 'Chorus',
  prerefren: 'Pre-Chorus',
  'pre-refren': 'Pre-Chorus',
  'pre-chorus': 'Pre-Chorus',
  prechorus: 'Pre-Chorus',
  bridge: 'Bridge',
  punte: 'Bridge',
  intro: 'Intro',
  outro: 'Outro',
  final: 'Ending',
  ending: 'Ending',
  instrumental: 'Instrumental',
  interludiu: 'Interlude',
  interlude: 'Interlude',
  tag: 'Tag',
  vamp: 'Vamp',
  turnaround: 'Turnaround',
}

const CHORD_TOKEN_RE =
  /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add)?[0-9]*(?:(?:add|sus|maj|min|dim|aug|#|\+|b|-)[0-9]*)*(?:\/[A-G][#b]?)?$/

export function isChordToken(token: string): boolean {
  return CHORD_TOKEN_RE.test(token)
}

/**
 * Normalizes a section header line like `[Strofa 1]` or `Refren:` into Planning Center's
 * native Chord Chart section format (e.g. `Verse 1`, `Chorus`, `Bridge`).
 */
export function formatSectionHeader(rawLine: string, normalizeToEnglish = true): string | null {
  const trimmed = rawLine.trim()
  if (!trimmed) return null

  // Match [Header], (Header), or Header:
  const bracketMatch = trimmed.match(/^\[([^\]]+)\]:?$/)
  const colonMatch = trimmed.match(/^([A-Za-zĂÂÎȘȚăâîșț\-\s]+\d*):$/)
  const plainCandidate = bracketMatch ? bracketMatch[1].trim() : colonMatch ? colonMatch[1].trim() : trimmed

  // Do not confuse an inline chord like [G] or [Cmaj7] with a section header
  if (bracketMatch && CHORD_TOKEN_RE.test(plainCandidate)) return null

  const parts = plainCandidate.match(/^([A-Za-zĂÂÎȘȚăâîșț\-]+)(?:\s+(\d+|[A-Za-z]))?$/)
  if (!parts) return null

  const key = parts[1].toLowerCase()
  const mapped = SECTION_MAP[key]
  if (!mapped) {
    // Only accept unknown bracket headers if explicitly wrapped in [...] and longer than 2 chars
    if (bracketMatch && plainCandidate.length >= 3 && !/\s{2,}/.test(plainCandidate)) {
      return plainCandidate
    }
    return null
  }

  const suffix = parts[2] ? ` ${parts[2]}` : ''
  if (normalizeToEnglish) {
    return `${mapped}${suffix}`
  }
  // Keep original language nicely capitalized without brackets (PCO expects no brackets around section names)
  const cap = parts[1].charAt(0).toUpperCase() + parts[1].slice(1)
  return `${cap}${suffix}`
}

/**
 * Inserts chords placed spatially above a lyric line at their exact character offsets.
 */
function mergeSpatialChordsIntoLine(
  lineText: string,
  chords: { chord: string; charIdx: number }[]
): string {
  if (chords.length === 0) return lineText
  const sorted = [...chords].sort((a, b) => a.charIdx - b.charIdx)

  // If line has no lyrics (pure instrumental chord row), space them cleanly
  if (!lineText.trim()) {
    return sorted.map((c) => `[${c.chord}]`).join('   ')
  }

  // Insert from right to left so indices stay valid
  let result = lineText
  for (let i = sorted.length - 1; i >= 0; i--) {
    const { chord, charIdx } = sorted[i]
    const safeIdx = Math.max(0, Math.min(result.length, charIdx))
    result = `${result.slice(0, safeIdx)}[${chord}]${result.slice(safeIdx)}`
  }
  return result
}

/**
 * Converts a Song from SetlistMaster's library into Planning Center-compatible ChordPro text.
 */
export function buildPcoChordProFromSong(
  song: Song,
  options: PcoChordProOptions = {}
): string {
  const normalize = options.normalizeSectionHeaders ?? true
  const outLines: string[] = []

  const rawLyrics = (song.lyrics || '').trim()
  if (rawLyrics) {
    const lines = rawLyrics.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const trimmed = line.trim()
      if (!trimmed) {
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('')
        }
        continue
      }

      const section = formatSectionHeader(trimmed, normalize)
      if (section) {
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('')
        }
        outLines.push(section)
        continue
      }

      // Detect chord-over-lyrics style (a line consisting solely of chord tokens followed by a lyric line)
      const tokens = trimmed.split(/\s+/)
      const isChordOnlyLine =
        tokens.length > 0 &&
        tokens.every((t) => CHORD_TOKEN_RE.test(t.replace(/^[\[(]|[\])]$/g, '')))

      if (isChordOnlyLine && i + 1 < lines.length && lines[i + 1].trim() && !formatSectionHeader(lines[i + 1], normalize)) {
        const nextLine = lines[i + 1]
        const positioned: { chord: string; charIdx: number }[] = []
        const re = /\S+/g
        let m: RegExpExecArray | null
        while ((m = re.exec(line)) !== null) {
          const clean = m[0].replace(/^[\[(]|[\])]$/g, '')
          positioned.push({ chord: clean, charIdx: m.index })
        }
        outLines.push(mergeSpatialChordsIntoLine(nextLine, positioned))
        i += 1
        continue
      }

      if (isChordOnlyLine) {
        outLines.push(
          tokens.map((t) => `[${t.replace(/^[\[(]|[\])]$/g, '')}]`).join('   ')
        )
        continue
      }

      outLines.push(line)
    }
  }

  // If song has structured progressions but no inline chords in lyrics yet, append clean section chord map
  const hasInlineChords = outLines.some((l) => /\[[A-G][#b]?[^\]]*\]/.test(l))
  if (!hasInlineChords && Array.isArray(song.structure) && song.structure.length > 0) {
    if (outLines.length > 0) outLines.push('')
    for (const sec of song.structure) {
      const header = formatSectionHeader(`[${sec.name}]`, normalize) || sec.name
      outLines.push(header)
      if (sec.progression?.trim()) {
        const chords = sec.progression
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((c) => (c.startsWith('[') ? c : `[${c}]`))
          .join('   ')
        outLines.push(chords)
      }
      if (sec.lyrics?.trim()) {
        outLines.push(sec.lyrics.trim())
      }
      outLines.push('')
    }
  }

  return outLines.join('\n').trim()
}

/**
 * Converts Whiteboard Canvas layers (TEXT lyric blocks, spatial CHORD blocks, and NOTE stickies)
 * into clean Planning Center-compatible ChordPro text by aligning each chord above its exact syllable!
 */
export function buildPcoChordProFromBoard(
  allLayers: CanvasLayer[],
  boardId: string,
  fallbackSong?: Song | null,
  options: PcoChordProOptions = {}
): string {
  const normalize = options.normalizeSectionHeaders ?? true
  const includeNotes = options.includeStickyNotes ?? true

  const boardLayers = allLayers.filter((l) => l.song_id === boardId)
  const textLayers = boardLayers
    .filter((l) => l.type === 'TEXT' && l.content?.text?.trim())
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const chordLayers = boardLayers
    .filter((l) => l.type === 'CHORD' && l.content?.chord?.trim())
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const noteLayers = boardLayers
    .filter((l) => l.type === 'NOTE' && l.content?.text?.trim())
    .sort((a, b) => a.y - b.y || a.x - b.x)

  if (textLayers.length === 0 && chordLayers.length === 0) {
    return fallbackSong ? buildPcoChordProFromSong(fallbackSong, options) : ''
  }

  const usedChordIds = new Set<string>()
  const outputLines: string[] = []

  for (const tl of textLayers) {
    const fontSize = Number(tl.content?.fontSize) || 18
    const lineHeightPx = fontSize * (Number(tl.content?.lineHeight) || 1.55)
    const approxCharWidth = fontSize * 0.56
    const lines = String(tl.content.text).split(/\r?\n/)

    lines.forEach((rawLine, lineIdx) => {
      const lineY = tl.y + lineIdx * lineHeightPx
      const trimmed = rawLine.trim()
      if (!trimmed) {
        if (outputLines.length > 0 && outputLines[outputLines.length - 1] !== '') {
          outputLines.push('')
        }
        return
      }

      const section = formatSectionHeader(trimmed, normalize)
      if (section) {
        if (outputLines.length > 0 && outputLines[outputLines.length - 1] !== '') {
          outputLines.push('')
        }
        outputLines.push(section)
        return
      }

      // Find any CHORD layers sitting directly above this lyric line (within 44px above to 14px below)
      const matchedChords: { chord: string; charIdx: number }[] = []
      for (const cl of chordLayers) {
        if (usedChordIds.has(cl.id)) continue
        const dy = lineY - cl.y
        const dx = cl.x - tl.x
        const maxLineWidth = Math.max(240, rawLine.length * approxCharWidth + 80)
        if (dy >= -14 && dy <= 48 && dx >= -35 && dx <= maxLineWidth) {
          usedChordIds.add(cl.id)
          const charIdx = Math.max(0, Math.round(dx / approxCharWidth))
          matchedChords.push({
            chord: String(cl.content.chord).trim(),
            charIdx,
          })
        }
      }

      outputLines.push(mergeSpatialChordsIntoLine(rawLine, matchedChords))
    })

    if (outputLines.length > 0 && outputLines[outputLines.length - 1] !== '') {
      outputLines.push('')
    }
  }

  // Group any standalone CHORD layers (not attached to a text block) by vertical row
  const remainingChords = chordLayers.filter((c) => !usedChordIds.has(c.id))
  if (remainingChords.length > 0) {
    const rows: CanvasLayer[][] = []
    for (const ch of remainingChords) {
      const existingRow = rows.find((r) => Math.abs(r[0].y - ch.y) < 34)
      if (existingRow) existingRow.push(ch)
      else rows.push([ch])
    }
    outputLines.push(normalize ? 'Instrumental' : 'Progresie Acorduri')
    for (const row of rows) {
      row.sort((a, b) => a.x - b.x)
      outputLines.push(row.map((c) => `[${String(c.content.chord).trim()}]`).join('   '))
    }
    outputLines.push('')
  }

  // Append Sticky Notes as PCO performance cues in parentheses
  if (includeNotes && noteLayers.length > 0) {
    for (const nl of noteLayers) {
      const clean = String(nl.content.text).replace(/\s+/g, ' ').trim()
      if (clean) {
        outputLines.push(`(${clean})`)
      }
    }
  }

  return outputLines.join('\n').trim()
}

/**
 * Parses ChordPro text into structured lines for a live Planning Center Music Stand preview.
 */
export function parsePcoPreview(chordPro: string): {
  lines: ParsedPreviewLine[]
  chordCount: number
  sectionCount: number
} {
  const rawLines = chordPro.split(/\r?\n/)
  const lines: ParsedPreviewLine[] = []
  let chordCount = 0
  let sectionCount = 0

  for (const raw of rawLines) {
    const trimmed = raw.trim()
    if (!trimmed) {
      lines.push({ type: 'blank', text: '' })
      continue
    }

    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      lines.push({ type: 'comment', text: trimmed.slice(1, -1) })
      continue
    }

    const sec = formatSectionHeader(trimmed, false)
    if (sec && !/\[[A-G][#b]?[^\]]*\]/.test(trimmed)) {
      sectionCount += 1
      lines.push({ type: 'section', text: sec })
      continue
    }

    // Split inline `[Chord]lyric` segments
    const segments: { chord: string; lyric: string }[] = []
    const regex = /\[([^\]]+)\]/g
    let lastIdx = 0
    let match: RegExpExecArray | null

    while ((match = regex.exec(raw)) !== null) {
      if (match.index > lastIdx) {
        const leadingText = raw.slice(lastIdx, match.index)
        if (segments.length === 0) {
          segments.push({ chord: '', lyric: leadingText })
        } else {
          segments[segments.length - 1].lyric += leadingText
        }
      }
      chordCount += 1
      segments.push({ chord: match[1].trim(), lyric: '' })
      lastIdx = regex.lastIndex
    }

    if (lastIdx < raw.length) {
      const tail = raw.slice(lastIdx)
      if (segments.length === 0) {
        segments.push({ chord: '', lyric: tail })
      } else {
        segments[segments.length - 1].lyric += tail
      }
    }

    lines.push({ type: 'lyric', text: raw, segments })
  }

  return { lines, chordCount, sectionCount }
}
