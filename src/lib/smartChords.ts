import { Key, Note } from '@tonaljs/tonal'
import { bracketRow, chartStamp, chordIn, headingName, isChordRow, isRowMark } from '@/domain/chart'
import type { CanvasLayer } from '@/types/canvas'
import { chordPillWidth } from './boardGeometry'
import { formatSectionHeader, isSpacedOver } from './pcoChordPro'

export interface ChordToken {
  id: string
  word: string
  chord?: string
  /** No word was written here: the "—" only holds the chord */
  isGap?: boolean
  /** Continues the word before it, as "ne" does in "Doam[D]ne" */
  isJoined?: boolean
}

export interface SmartLine {
  id: string
  kind: 'section' | 'lyric' | 'blank' | 'comment'
  text: string
  tokens: ChordToken[]
  /** The rows of the chart it was read from, exactly as they were written */
  source?: string
}

export interface SmartSectionGroup {
  sectionLineIdx: number // -1 if lines before first explicit section header
  header: string
  family: string // normalized group key: 'verse', 'chorus', 'bridge', 'pre-chorus', etc.
  lyricLineIndices: number[]
}

export interface KeyPalette {
  keyLabel: string
  diatonic: { chord: string; degree: string }[]
  extras: string[]
  popularProgressions: { label: string; chords: string[] }[]
}

const uid = () => Math.random().toString(36).substring(2, 10)

/**
 * Generates diatonic chords (1-6), popular worship/pop slash & sus variants,
 * and quick 1-click progressions for any Major or Minor key using Tonal.js.
 */
export function getKeyPalette(keyInput: string): KeyPalette {
  const raw = (keyInput || 'G').trim()
  const isMinor = /m(in)?$/i.test(raw) && !/maj/i.test(raw)
  const rootMatch = raw.match(/^([A-G][#b]?)/)
  const root = rootMatch ? rootMatch[1] : 'G'

  try {
    if (isMinor) {
      const mk = Key.minorKey(root)
      // Use clean triads (Am, C, Dm, Em, F, G) — never force 7ths by default!
      const ch = Array.from(mk.natural.triads)
      const scale = Array.from(mk.natural.scale)
      const c1 = ch[0] || `${root}m`
      const c3 = ch[2] || ''
      const c4 = ch[3] || ''
      const c5 = ch[4] || ''
      const c6 = ch[5] || ''
      const c7 = ch[6] || ''
      const thirdNote = Note.simplify(scale[2] || '')
      const fifthNote = Note.simplify(scale[4] || '')

      const diatonic = [
        { chord: c1, degree: 'i' },
        { chord: c3, degree: 'III' },
        { chord: c4, degree: 'iv' },
        { chord: c5, degree: 'v' },
        { chord: c6, degree: 'VI' },
        { chord: c7, degree: 'VII' },
      ].filter((d) => d.chord)

      const extras = [
        c3 && fifthNote ? `${c3}/${fifthNote}` : '',
        c7 && thirdNote ? `${c7}/${thirdNote}` : '',
        c6 ? `${c6}2` : '',
        c7 ? `${c7}sus4` : '',
      ].filter(Boolean)

      return {
        keyLabel: `${root}m`,
        diatonic,
        extras,
        popularProgressions: [
          { label: 'i – VI – III – VII', chords: [c1, c6, c3, c7].filter(Boolean) },
          { label: 'i – iv – VI – VII', chords: [c1, c4, c6, c7].filter(Boolean) },
          { label: 'VI – VII – i – III', chords: [c6, c7, c1, c3].filter(Boolean) },
        ],
      }
    }

    const maj = Key.majorKey(root)
    // Use clean triads (C, Dm, Em, F, G, Am) — never force maj7/m7 by default!
    const ch = Array.from(maj.triads)
    const scale = Array.from(maj.scale)
    const I = ch[0] || root
    const ii = ch[1] || ''
    const iii = ch[2] || ''
    const IV = ch[3] || ''
    const V = ch[4] || ''
    const vi = ch[5] || ''

    const deg3 = Note.simplify(scale[2] || '')
    const deg7 = Note.simplify(scale[6] || '')

    const diatonic = [
      { chord: I, degree: 'I' },
      { chord: ii, degree: 'ii' },
      { chord: iii, degree: 'iii' },
      { chord: IV, degree: 'IV' },
      { chord: V, degree: 'V' },
      { chord: vi, degree: 'vi' },
    ].filter((d) => d.chord)

    const extras = [
      deg3 ? `${I}/${deg3}` : '',
      deg7 ? `${V}/${deg7}` : '',
      IV ? `${IV}2` : '',
      V ? `${V}sus4` : '',
      I ? `${I}sus4` : '',
    ].filter(Boolean)

    return {
      keyLabel: root,
      diatonic,
      extras,
      popularProgressions: [
        { label: 'I – V – vi – IV', chords: [I, V, vi, IV].filter(Boolean) },
        { label: 'vi – IV – I – V', chords: [vi, IV, I, V].filter(Boolean) },
        { label: 'IV – I – V – vi', chords: [IV, I, V, vi].filter(Boolean) },
        { label: 'I – I/3 – IV – V', chords: [I, deg3 ? `${I}/${deg3}` : iii, IV, V].filter(Boolean) },
      ],
    }
  } catch {
    return {
      keyLabel: root,
      diatonic: [
        { chord: 'G', degree: 'I' },
        { chord: 'Am', degree: 'ii' },
        { chord: 'Bm', degree: 'iii' },
        { chord: 'C', degree: 'IV' },
        { chord: 'D', degree: 'V' },
        { chord: 'Em', degree: 'vi' },
      ],
      extras: ['G/B', 'D/F#', 'Cadd9', 'Dsus4', 'Em7'],
      popularProgressions: [
        { label: 'I – V – vi – IV', chords: ['G', 'D', 'Em', 'C'] },
        { label: 'vi – IV – I – V', chords: ['Em', 'C', 'G', 'D'] },
      ],
    }
  }
}

/**
 * Parses a single ChordPro lyric line (`A[G]mazing grace, how [C]sweet the [G]sound`)
 * into clickable word tokens with attached chords.
 */
function parseLyricLineToTokens(rawLine: string): ChordToken[] {
  const tokens: ChordToken[] = []
  let pendingChord: string | undefined
  let isInWord = false
  const flush = () => {
    if (pendingChord) tokens.push({ id: uid(), word: '—', chord: pendingChord, isGap: true })
    pendingChord = undefined
  }

  for (const [part, tag] of rawLine.matchAll(/\[([^\]]*)\]|[^\s[]+|\[|\s+/g)) {
    if (!part.trim()) {
      isInWord = false
      continue
    }
    if (tag !== undefined) {
      flush()
      pendingChord = tag.trim() || undefined
      continue
    }
    // Bars and dashes stand between chords, not under them
    const isMark = isRowMark(part)
    if (isMark) flush()
    tokens.push({ id: uid(), word: part, chord: pendingChord, ...(isInWord && !isMark && { isJoined: true }) })
    pendingChord = undefined
    isInWord = !isMark
  }
  flush()

  return tokens
}

/**
 * Parses raw lyrics, ChordPro text, or chord-over-lyrics text into interactive SmartLines.
 */
export function parseToSmartLines(rawText: string): SmartLine[] {
  if (!rawText || !rawText.trim()) return []
  const rawLines = rawText.split(/\r?\n/)
  const result: SmartLine[] = []
  const blanksAbove: string[] = []
  const add = (line: Omit<SmartLine, 'id' | 'source'>, ...rows: string[]) =>
    result.push({ id: uid(), ...line, source: [...blanksAbove.splice(0), ...rows].join('\n') })

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i]
    const trimmed = raw.trim()

    if (!trimmed) {
      const last = result[result.length - 1]
      if (!last) blanksAbove.push(raw)
      else if (last.kind === 'blank') last.source += `\n${raw}`
      else add({ kind: 'blank', text: '', tokens: [] }, raw)
      continue
    }

    const isRow = isChordRow(raw)
    if (trimmed.startsWith('(') && trimmed.endsWith(')') && !isRow && !raw.includes('[')) {
      add({ kind: 'comment', text: trimmed.slice(1, -1).trim(), tokens: [] }, raw)
      continue
    }

    const sectionHeader = formatSectionHeader(trimmed, true) ?? headingName(trimmed)
    if (sectionHeader) {
      add({ kind: 'section', text: sectionHeader, tokens: [] }, raw)
      continue
    }

    // Detect chord-over-lyrics pair (line of chords followed by a lyric line)
    const rawTokens = trimmed.split(/\s+/)
    const next = rawLines[i + 1] ?? ''
    // A row in brackets stands on its own, like the progressions of migrated songs, unless its
    // spacing places the chords
    const isPlaced =
      (isRow || isSpacedOver(raw, next)) && rawTokens.every((t) => !isRowMark(t) && chordIn(t))

    if (isPlaced && next.trim() && !next.includes('[') && !headingName(next) && !isChordRow(next)) {
      const words = next.trim().split(/\s+/).filter(Boolean)
      const chordMatches: { chord: string; charIdx: number }[] = []
      const re = /\S+/g
      let m: RegExpExecArray | null
      while ((m = re.exec(raw)) !== null) {
        chordMatches.push({
          chord: chordIn(m[0])!,
          charIdx: m.index,
        })
      }

      // Compute starting char index of each word in next
      const wordStarts: number[] = []
      let searchFrom = 0
      for (const w of words) {
        const pos = next.indexOf(w, searchFrom)
        wordStarts.push(pos >= 0 ? pos : searchFrom)
        searchFrom = (pos >= 0 ? pos : searchFrom) + w.length
      }

      const tokens: ChordToken[] = words.map((w) => ({ id: uid(), word: w }))
      let collided = false
      for (const cm of chordMatches) {
        let bestIdx = 0
        let bestDist = Infinity
        wordStarts.forEach((ws, idx) => {
          const dist = Math.abs(ws - cm.charIdx)
          if (dist < bestDist) {
            bestDist = dist
            bestIdx = idx
          }
        })
        if (tokens[bestIdx]) {
          collided ||= !!tokens[bestIdx].chord
          tokens[bestIdx].chord = cm.chord
        }
      }

      // A row with more chords than places keeps them all by standing on its own
      if (!collided) {
        add({ kind: 'lyric', text: next, tokens }, raw, next)
        i += 1
        continue
      }
    }

    const tokens = parseLyricLineToTokens(isRow ? bracketRow(trimmed) : trimmed)
    add({ kind: 'lyric', text: trimmed, tokens }, raw)
  }

  return result
}

/** Whether the word before token `i` goes on in it, or after the chords standing there */
const isInsideWord = (tokens: ChordToken[], i: number) =>
  !!tokens.slice(i).find((t) => !t.isGap)?.isJoined

/** The words of a line with each chord in brackets before its own */
function lyricText({ tokens }: SmartLine): string {
  let text = ''
  tokens.forEach((t, i) => {
    const chunk = `${t.chord ? `[${t.chord}]` : ''}${t.isGap ? '' : t.word}`
    if (chunk) text += `${text && !isInsideWord(tokens, i) ? ' ' : ''}${chunk}`
  })
  return text
}

/** Only the words and chords of a line can be changed in the studio */
const isAsWritten = (line: SmartLine) =>
  line.source !== undefined &&
  (line.kind !== 'lyric' || lyricText(line) === lyricText(parseToSmartLines(line.source)[0]))

/**
 * The chart of lines worked on in the chord studio. Everything that was not changed stays exactly as
 * the user wrote it: section names, spaces, empty rows and text the studio only passes along.
 */
export function writeChart(lines: SmartLine[]): string {
  const rewritten = (line: SmartLine) =>
    // The empty rows at the top of a chart belong to its first line
    `${line.kind === 'blank' ? '' : (line.source?.match(/^(?:[^\S\n]*\n)+/)?.[0] ?? '')}${serializeToChordPro([line])}`
  const textOf = (line: SmartLine) =>
    line.source !== undefined && isAsWritten(line) ? line.source : rewritten(line)
  return lines
    .map((line, i) => {
      const next = lines[i + 1]
      const text = textOf(line)
      if (!next || isAsWritten(next) || !isRowOfChords(line)) return text
      // Words that have just lost their chords must not take those of the row above them
      return parseToSmartLines(`${text}\n${textOf(next)}`).length > 1 ? text : rewritten(line)
    })
    .join('\n')
}

/**
 * Serializes interactive SmartLines into 100% valid Planning Center ChordPro text.
 */
export function serializeToChordPro(
  lines: SmartLine[],
  normalizePcoHeaders = true
): string {
  const out: string[] = []
  for (const line of lines) {
    if (line.kind === 'blank') {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('')
      continue
    }
    if (line.kind === 'comment') {
      out.push(`(${line.text})`)
      continue
    }
    if (line.kind === 'section') {
      const normalized = formatSectionHeader(line.text, normalizePcoHeaders) || line.text
      if (out.length > 0 && out[out.length - 1] !== '') out.push('')
      out.push(normalized)
      continue
    }

    out.push(lyricText(line))
  }
  return out.join('\n').trim()
}

function getSectionFamily(header: string): string {
  const h = header.toLowerCase().trim()
  if (/pre[\s-]*(refren|chorus)/.test(h)) return 'pre-chorus'
  if (/strof|vers/.test(h)) return 'verse'
  if (/refren|chorus/.test(h)) return 'chorus'
  if (/bridge|punte/.test(h)) return 'bridge'
  if (/intro/.test(h)) return 'intro'
  if (/outro|final|ending/.test(h)) return 'outro'
  if (/tag|vamp/.test(h)) return 'tag'
  return h.replace(/\s+\d+$/, '')
}

/**
 * Groups SmartLines into logical sections so each section gets its own
 * "Distribute Progression" and "Sync Repeated Sections" controls.
 */
export function groupSmartSections(lines: SmartLine[]): SmartSectionGroup[] {
  const groups: SmartSectionGroup[] = []
  let current: SmartSectionGroup | null = null

  lines.forEach((line, idx) => {
    if (line.kind === 'section') {
      current = {
        sectionLineIdx: idx,
        header: line.text,
        family: getSectionFamily(line.text),
        lyricLineIndices: [],
      }
      groups.push(current)
    } else if (line.kind === 'lyric') {
      if (!current) {
        current = {
          sectionLineIdx: -1,
          header: 'Verse 1',
          family: 'verse',
          lyricLineIndices: [],
        }
        groups.push(current)
      }
      current.lyricLineIndices.push(idx)
    }
  })

  return groups
}

/**
 * Smartly distributes a chord progression (e.g. `['Bm', 'E', 'F#m', 'D']`) across
 * all lyric lines of a section!
 */
export function distributeProgressionToSection(
  lines: SmartLine[],
  group: SmartSectionGroup,
  chords: string[]
): SmartLine[] {
  const cleanChords = chords.map((c) => c.trim()).filter(Boolean)
  if (cleanChords.length === 0 || group.lyricLineIndices.length === 0) return lines

  const next = lines.map((l) => ({
    ...l,
    tokens: l.tokens.map((t) => ({ ...t })),
  }))

  const lyricCount = group.lyricLineIndices.length
  const chordsPerLine =
    cleanChords.length <= lyricCount ? 1 : Math.min(3, Math.ceil(cleanChords.length / lyricCount))

  let chordCursor = 0

  for (const lineIdx of group.lyricLineIndices) {
    const line = next[lineIdx]
    // Clear existing chords on this line first
    line.tokens.forEach((t) => {
      t.chord = undefined
    })

    const wCount = line.tokens.length
    if (wCount === 0) continue

    for (let slot = 0; slot < chordsPerLine; slot++) {
      const chord = cleanChords[chordCursor % cleanChords.length]
      chordCursor += 1
      const targetWordIdx =
        chordsPerLine === 1
          ? 0
          : Math.min(wCount - 1, Math.round((slot / chordsPerLine) * wCount))
      line.tokens[targetWordIdx].chord = chord
    }
  }

  return next
}

/**
 * Copies the chord pattern (chords + relative word positions) from one section
 * (e.g. Strofa 1 or Refren 1) to EVERY other section of the same family (Strofa 2, 3 / Refren 2, 3)!
 */
export function syncSectionChordsToMatching(
  lines: SmartLine[],
  sourceGroup: SmartSectionGroup
): { lines: SmartLine[]; updatedCount: number } {
  const groups = groupSmartSections(lines)
  const targets = groups.filter(
    (g) => g.sectionLineIdx !== sourceGroup.sectionLineIdx && g.family === sourceGroup.family
  )
  if (targets.length === 0) return { lines, updatedCount: 0 }

  // Capture relative chord positions from each line of sourceGroup
  const sourcePatterns = sourceGroup.lyricLineIndices.map((lIdx) => {
    const tokens = lines[lIdx].tokens
    const total = Math.max(1, tokens.length)
    const placements: { ratio: number; chord: string }[] = []
    tokens.forEach((t, idx) => {
      if (t.chord) {
        placements.push({ ratio: idx / total, chord: t.chord })
      }
    })
    return placements
  })

  if (sourcePatterns.every((p) => p.length === 0)) {
    return { lines, updatedCount: 0 }
  }

  const next = lines.map((l) => ({
    ...l,
    tokens: l.tokens.map((t) => ({ ...t })),
  }))

  for (const target of targets) {
    target.lyricLineIndices.forEach((lineIdx, relLineIdx) => {
      const pattern = sourcePatterns[relLineIdx % sourcePatterns.length]
      const tokens = next[lineIdx].tokens
      tokens.forEach((t) => {
        t.chord = undefined
      })
      if (tokens.length === 0) return

      for (const p of pattern) {
        const mappedIdx = Math.min(
          tokens.length - 1,
          Math.max(0, Math.round(p.ratio * tokens.length))
        )
        tokens[mappedIdx].chord = p.chord
      }
    })
  }

  return { lines: next, updatedCount: targets.length }
}

/** Chords without words, possibly with bars and repeat marks between them */
const isRowOfChords = (line: SmartLine) =>
  line.tokens.some((t) => t.chord) &&
  line.tokens.every((t) => t.isGap || (!t.chord && isRowMark(t.word)))

const CHORD_FONT_SIZE = 16

/**
 * Converts interactive SmartLines into perfectly aligned Whiteboard Canvas layers
 * (section headers, lyric rows, and spatial CHORD tags hovering right above each exact word!).
 */
export function buildCanvasLayersFromSmartLines(
  lines: SmartLine[],
  boardId: string,
  title: string,
  keyLabel?: string,
  bpm?: number | null,
  startX = 120,
  startY = 95,
  startZ = 10,
  tags: Partial<PlacementTags> = {}
): CanvasLayer[] {
  const created: CanvasLayer[] = []
  let curY = startY
  let z = startZ
  const gid = `sc-${Date.now()}-${uid()}`

  // Title banner
  created.push({
    id: `${gid}-title`,
    song_id: boardId,
    type: 'TEXT',
    content: {
      text: `${title || 'Piesă'}${keyLabel ? `  (${keyLabel})` : ''}${bpm ? `  •  ${bpm} BPM` : ''}`,
      fontSize: 24,
      fill: '#1A1A18',
      fontFamily: 'Plus Jakarta Sans',
      fontStyle: 'bold',
      ...(keyLabel && { songKey: keyLabel }),
    },
    x: startX,
    y: curY,
    rotation: 0,
    z_index: z++,
    is_locked: false,
  })
  curY += 50

  const lyricFontSize = 18
  const approxCharPx = lyricFontSize * 0.54

  for (const line of lines) {
    if (line.kind === 'blank') {
      curY += 16
      continue
    }

    if (line.kind === 'section') {
      curY += 10
      created.push({
        id: `${gid}-sec-${uid()}`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: `[${line.text}]`,
          fontSize: 15,
          fill: '#4A5248',
          fontFamily: 'Plus Jakarta Sans',
          fontStyle: 'bold',
        },
        x: startX,
        y: curY,
        rotation: 0,
        z_index: z++,
        is_locked: false,
      })
      curY += 30
      continue
    }

    if (line.kind === 'comment') {
      created.push({
        id: `${gid}-cmt-${uid()}`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: `(${line.text})`,
          fontSize: 14,
          fill: '#7E6A3A',
          fontFamily: 'Plus Jakarta Sans',
          fontStyle: 'italic',
        },
        x: startX,
        y: curY,
        rotation: 0,
        z_index: z++,
        is_locked: false,
      })
      curY += 28
      continue
    }

    // Lyric line + spatially aligned CHORD layers above it
    const hasChords = line.tokens.some((t) => !!t.chord)
    const isChordRow = isRowOfChords(line)
    if (hasChords && !isChordRow) curY += 24 // leave clean breathing room for chords above the lyric line

    let charCursor = 0
    // Where the next chord may start without covering the one before it
    let freeX = startX
    let plainText = ''
    for (const [i, tok] of line.tokens.entries()) {
      const isInside = isInsideWord(line.tokens, i)
      const displayWord = !tok.isGap ? tok.word : isInside ? '' : '   '
      if (i > 0 && !isInside) {
        charCursor += 1
        plainText += ' '
      }
      if (tok.chord) {
        const x = isChordRow ? freeX : Math.max(freeX, startX + Math.round(charCursor * approxCharPx))
        created.push({
          id: `${gid}-ch-${uid()}`,
          song_id: boardId,
          type: 'CHORD',
          content: {
            chord: tok.chord,
            fontSize: CHORD_FONT_SIZE,
            fill: '#354659',
            fontFamily: 'JetBrains Mono',
            fontStyle: 'bold',
          },
          x,
          y: isChordRow ? curY : curY - 24,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
        const width = Math.ceil(chordPillWidth(tok.chord, CHORD_FONT_SIZE))
        // Chords on their own stand in columns, unless a mark follows
        const isColumn = isChordRow && !!line.tokens[i + 1]?.chord
        freeX = x + (isColumn ? Math.max(72, width + 12) : width + 4)
      } else if (isChordRow) {
        created.push({
          id: `${gid}-mark-${uid()}`,
          song_id: boardId,
          type: 'TEXT',
          content: { text: tok.word, fontSize: 16, fill: '#6F6D66', fontFamily: 'Plus Jakarta Sans' },
          x: freeX,
          y: curY - 5,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
        freeX += tok.word.length * 9 + 20
      }
      plainText += displayWord
      charCursor += displayWord.length
    }

    const plainLineText = isChordRow ? '' : plainText.trim()
    if (plainLineText) {
      created.push({
        id: `${gid}-lyr-${uid()}`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: plainLineText,
          fontSize: lyricFontSize,
          fill: '#1A1A18',
          fontFamily: 'Plus Jakarta Sans',
          lineHeight: 1.4,
        },
        x: startX,
        y: curY,
        rotation: 0,
        z_index: z++,
        is_locked: false,
      })
    }

    curY += 34
  }

  return created.map((layer) => ({ ...layer, ...tags }))
}

type PlacementTags = Pick<CanvasLayer, 'placementId' | 'chartStamp' | 'songRef' | 'programItemId'>

/** What the layers of a placed song know: which song, which row, and the chart they were made from */
export const placementTags = (of: { chart: string; songRef?: string; itemId?: string }): PlacementTags => ({
  placementId: `song-${Date.now()}-${uid()}`,
  chartStamp: chartStamp(of.chart),
  ...(of.songRef ? { songRef: of.songRef } : {}),
  ...(of.itemId ? { programItemId: of.itemId } : {}),
})

export interface SongBoardDropInput {
  title: string
  songKey?: string | null
  bpm?: number | null
  meter?: string | null
  chordChart?: string | null
  note?: string | null
  librarySongId?: string
  /** Row of the program the song is placed for */
  itemId?: string
}

/**
 * Builds clean, complete Whiteboard layers (Title + Structure outline + Section headers +
 * Lyrics with inline chords) when dropping a song onto the board.
 */
function buildSongLayers(
  song: SongBoardDropInput,
  boardId: string,
  startX = 120,
  startY = 95,
  startZ = 10
): CanvasLayer[] {
  const gid = `drop-${Date.now()}-${uid()}`
  const chart = (song.chordChart || '').trim()

  if (chart) {
    const lines = parseToSmartLines(chart)
    const layers = buildCanvasLayersFromSmartLines(
      lines,
      boardId,
      song.title,
      song.songKey || undefined,
      song.bpm ?? null,
      startX,
      startY,
      startZ
    )
    const names = lines.filter((l) => l.kind === 'section').map((l) => l.text.trim())
    if (names.length === 0) return layers

    // The song body moves down to make room for the outline under the title
    const [title, ...body] = layers
    return [
      title,
      {
        id: `${gid}-roadmap`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: `Structură: ${names.join('  →  ')}`,
          fontSize: 12.5,
          fill: '#6F6D66',
          fontFamily: 'Plus Jakarta Sans',
          fontStyle: 'italic',
        },
        x: startX,
        y: startY + 34,
        rotation: 0,
        z_index: startZ + 1,
        is_locked: false,
      },
      ...body.map((l) => ({ ...l, y: l.y + 26 })),
    ]
  }

  // Nothing written yet: an editable skeleton
  const created: CanvasLayer[] = []
  let curY = startY
  let z = startZ

  const metaParts = [
    song.songKey ? `(${song.songKey})` : '',
    song.bpm ? `${song.bpm} BPM` : '',
    song.meter || '',
  ].filter(Boolean)

  created.push({
    id: `${gid}-title`,
    song_id: boardId,
    type: 'TEXT',
    content: {
      text: `${song.title || 'Piesă'}${metaParts.length ? `  •  ${metaParts.join(' • ')}` : ''}`,
      fontSize: 24,
      fill: '#1A1A18',
      fontFamily: 'Plus Jakarta Sans',
      fontStyle: 'bold',
      ...(song.songKey && { songKey: song.songKey }),
    },
    x: startX,
    y: curY,
    rotation: 0,
    z_index: z++,
    is_locked: false,
  })
  curY += 38

  const sections = [
    { name: 'Verse 1', lyrics: 'Dublu-click pentru a adăuga versurile...' },
    { name: 'Chorus', lyrics: '' },
  ]

  created.push({
    id: `${gid}-roadmap`,
    song_id: boardId,
    type: 'TEXT',
    content: {
      text: `Structură: ${sections.map((s) => s.name.trim()).join('  →  ')}`,
      fontSize: 12.5,
      fill: '#6F6D66',
      fontFamily: 'Plus Jakarta Sans',
      fontStyle: 'italic',
    },
    x: startX,
    y: curY,
    rotation: 0,
    z_index: z++,
    is_locked: false,
  })
  curY += 36

  for (const sec of sections) {
    created.push({
      id: `${gid}-sec-${uid()}`,
      song_id: boardId,
      type: 'TEXT',
      content: {
        text: `[${sec.name.trim()}]`,
        fontSize: 15,
        fill: '#4A5248',
        fontFamily: 'Plus Jakarta Sans',
        fontStyle: 'bold',
      },
      x: startX,
      y: curY,
      rotation: 0,
      z_index: z++,
      is_locked: false,
    })
    curY += 28

    if (sec.lyrics) {
      created.push({
        id: `${gid}-lyr-${uid()}`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: sec.lyrics.trim(),
          fontSize: 17,
          fill: '#1A1A18',
          fontFamily: 'Plus Jakarta Sans',
          lineHeight: 1.5,
        },
        x: startX,
        y: curY,
        rotation: 0,
        z_index: z++,
        is_locked: false,
      })
      curY += sec.lyrics.trim().split('\n').length * 26 + 24
    } else {
      curY += 16
    }
  }

  return created
}

/** Builds the layers for one song and tags them so the board knows which song they belong to. */
export function buildBoardSongDropLayers(
  song: SongBoardDropInput,
  boardId: string,
  startX = 120,
  startY = 95,
  startZ = 10
): CanvasLayer[] {
  const tags = placementTags({
    chart: song.chordChart ?? '',
    songRef: song.librarySongId,
    itemId: song.itemId,
  })
  return buildSongLayers(song, boardId, startX, startY, startZ).map((layer) => ({ ...layer, ...tags }))
}

export type SetlistLayoutDirection = 'horizontal' | 'vertical' | 'grid'

export interface SetlistSongLayoutItem extends SongBoardDropInput {
  id?: string
  pcoSongId?: string
  /** 1-based position shown before the title; defaults to the index in `songs` */
  order?: number
  boardId?: string
}

export interface StructuredSetlistOptions {
  songs: SetlistSongLayoutItem[]
  boardId: string
  startX: number
  startY: number
  direction: SetlistLayoutDirection
  startZ?: number
  includeFrames?: boolean
  includeConnectors?: boolean
  cardWidth?: number
  gapX?: number
  gapY?: number
  setlistTitle?: string
}

export interface SetlistPreviewCard {
  index: number
  title: string
  songKey?: string | null
  bpm?: number | null
  sectionsCount: number
  x: number
  y: number
  width: number
  height: number
}

const DEFAULT_CARD_WIDTH = 520
const DEFAULT_CARD_PAD_X = 28
const DEFAULT_CARD_PAD_TOP = 24
const DEFAULT_CARD_PAD_BOTTOM = 26
const DEFAULT_GAP_X = 76
const DEFAULT_GAP_Y = 64

/**
 * Estimates the exact vertical pixel height of a single song's layers produced by
 * buildBoardSongDropLayers so cards wrap content tightly with uniform geometry.
 */
function measureLayersVerticalSpan(songLayers: CanvasLayer[], originY: number): {
  minY: number
  maxY: number
  maxX: number
} {
  let minY = originY
  let maxY = originY + 80
  let maxX = DEFAULT_CARD_WIDTH - DEFAULT_CARD_PAD_X * 2

  for (const l of songLayers) {
    minY = Math.min(minY, l.y)
    if (l.type === 'TEXT') {
      const text: string = l.content?.text || ''
      const fs: number = l.content?.fontSize || 18
      const lh: number = l.content?.lineHeight || 1.45
      const lines = text.split('\n')
      const blockH = Math.max(1, lines.length) * fs * lh
      maxY = Math.max(maxY, l.y + blockH)
      const longest = Math.max(0, ...lines.map((ln) => ln.length))
      const approxW = longest * fs * 0.54
      maxX = Math.max(maxX, l.x + approxW)
    } else if (l.type === 'CHORD') {
      const chord: string = l.content?.chord || ''
      const fs: number = l.content?.fontSize || 16
      maxY = Math.max(maxY, l.y + fs * 1.55)
      maxX = Math.max(maxX, l.x + Math.max(chord.length * fs * 0.68 + 16, 40))
    } else if (l.type === 'SHAPE' || l.type === 'NOTE') {
      maxY = Math.max(maxY, l.y + (l.height || 40))
      maxX = Math.max(maxX, l.x + (l.width || 120))
    }
  }

  return { minY, maxY, maxX }
}

/**
 * Computes exact preview card rectangles (relative to 0, 0) for live ghost cursor preview
 * and for the final buildStructuredSetlistLayers layout.
 */
export function estimateSetlistPreviewCards(
  songs: SetlistSongLayoutItem[],
  direction: SetlistLayoutDirection,
  cardWidth = DEFAULT_CARD_WIDTH,
  gapX = DEFAULT_GAP_X,
  gapY = DEFAULT_GAP_Y
): { cards: SetlistPreviewCard[]; totalWidth: number; totalHeight: number } {
  if (songs.length === 0) {
    return { cards: [], totalWidth: 0, totalHeight: 0 }
  }

  // First estimate each card's exact content height using a dry-run layout at (0, 0)
  const measured = songs.map((song, idx) => {
    const lines = parseToSmartLines(song.chordChart || '')
    let contentHeight = 196 // The skeleton of a song without a chart
    if (lines.length > 0) {
      contentHeight = 50 + 26 // Title + outline
      for (const line of lines) {
        if (line.kind === 'blank') contentHeight += 16
        else if (line.kind === 'section') contentHeight += 42
        else if (line.kind === 'comment') contentHeight += 28
        else contentHeight += line.tokens.some((t) => !!t.chord) && !isRowOfChords(line) ? 58 : 34
      }
    }
    const estimatedContentH = Math.max(160, contentHeight + 12)
    const height = Math.round(DEFAULT_CARD_PAD_TOP + estimatedContentH + DEFAULT_CARD_PAD_BOTTOM)
    const sectionsCount = lines.length > 0 ? lines.filter((l) => l.kind === 'section').length : 2

    return {
      index: idx,
      title: song.title || `Piesa ${idx + 1}`,
      songKey: song.songKey,
      bpm: song.bpm,
      sectionsCount,
      width: cardWidth,
      height,
    }
  })

  const cards: SetlistPreviewCard[] = []
  let totalWidth = 0
  let totalHeight = 0

  if (direction === 'horizontal') {
    let curX = 0
    for (const m of measured) {
      cards.push({ ...m, x: curX, y: 0 })
      totalWidth = curX + m.width
      totalHeight = Math.max(totalHeight, m.height)
      curX += m.width + gapX
    }
  } else if (direction === 'vertical') {
    let curY = 0
    for (const m of measured) {
      cards.push({ ...m, x: 0, y: curY })
      totalWidth = Math.max(totalWidth, m.width)
      totalHeight = curY + m.height
      curY += m.height + gapY
    }
  } else {
    // 2-column geometrically aligned grid
    const cols = 2
    let curY = 0
    for (let i = 0; i < measured.length; i += cols) {
      const rowItems = measured.slice(i, i + cols)
      let rowMaxH = 0
      rowItems.forEach((m, colIdx) => {
        const x = colIdx * (cardWidth + gapX)
        cards.push({ ...m, x, y: curY })
        totalWidth = Math.max(totalWidth, x + m.width)
        rowMaxH = Math.max(rowMaxH, m.height)
      })
      totalHeight = curY + rowMaxH
      curY += rowMaxH + gapY
    }
  }

  return { cards, totalWidth, totalHeight }
}

/**
 * Computes a clean, collision-free origin point directly next to existing layers on the board.
 * - For 'horizontal' (left -> right): places to the right of existing elements (top-aligned).
 * - For 'vertical' / 'grid': places cleanly below or to the right depending on board occupancy.
 */
export function computeNextToExistingOrigin(
  existingLayers: CanvasLayer[],
  direction: SetlistLayoutDirection,
  fallbackX = 120,
  fallbackY = 110
): { x: number; y: number } {
  if (existingLayers.length === 0) {
    return { x: fallbackX, y: fallbackY }
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const l of existingLayers) {
    const lx = l.x || 0
    const ly = l.y || 0
    let lw = l.width || 0
    let lh = l.height || 0

    if (l.type === 'TEXT') {
      const text: string = l.content?.text || ''
      const fs: number = l.content?.fontSize || 18
      const lhMult: number = l.content?.lineHeight || 1.45
      const lines = text.split('\n')
      const longest = Math.max(4, ...lines.map((ln) => ln.length))
      lw = Math.max(lw, Math.min(540, longest * fs * 0.56))
      lh = Math.max(lh, Math.max(1, lines.length) * fs * lhMult)
    } else if (l.type === 'CHORD') {
      const fs: number = l.content?.fontSize || 20
      const ch: string = l.content?.chord || 'C'
      lw = Math.max(lw, ch.length * fs * 0.68 + 20)
      lh = Math.max(lh, fs * 1.5)
    } else if (l.type === 'NOTE') {
      lw = l.width || 180
      lh = l.height || 160
    } else if (l.type === 'DRAWING') {
      const pts: number[] = l.content?.points || []
      let dMaxX = 40
      let dMaxY = 40
      for (let i = 0; i < pts.length; i += 2) {
        dMaxX = Math.max(dMaxX, pts[i])
        dMaxY = Math.max(dMaxY, pts[i + 1] || 0)
      }
      lw = dMaxX
      lh = dMaxY
    } else {
      lw = Math.max(lw, 120)
      lh = Math.max(lh, 60)
    }

    minX = Math.min(minX, lx)
    minY = Math.min(minY, ly)
    maxX = Math.max(maxX, lx + lw)
    maxY = Math.max(maxY, ly + lh)
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { x: fallbackX, y: fallbackY }
  }

  // Snap cleanly to 20px studio grid
  const snap20 = (v: number) => Math.round(v / 20) * 20

  if (direction === 'horizontal') {
    return {
      x: snap20(maxX + 84),
      y: snap20(minY),
    }
  }

  return {
    x: snap20(minX),
    y: snap20(maxY + 76),
  }
}

/**
 * Generates a geometrically exact, logically structured arrangement of ALL songs in a setlist
 * onto the Studio Canvas (either left-to-right, top-to-bottom, or 2-column grid), complete with
 * numbered song headers, optional architectural frames, flow arrows, and per-song grouping.
 */
export function buildStructuredSetlistLayers({
  songs,
  boardId,
  startX,
  startY,
  direction,
  startZ = 10,
  includeFrames = true,
  includeConnectors = true,
  cardWidth = DEFAULT_CARD_WIDTH,
  gapX = DEFAULT_GAP_X,
  gapY = DEFAULT_GAP_Y,
  setlistTitle,
}: StructuredSetlistOptions): {
  layers: CanvasLayer[]
  bounds: { x: number; y: number; width: number; height: number }
} {
  if (songs.length === 0) {
    return { layers: [], bounds: { x: startX, y: startY, width: 0, height: 0 } }
  }

  const batchId = `slb-${Date.now()}-${uid()}`
  const allLayers: CanvasLayer[] = []
  let z = startZ

  // Optional crisp Setlist Title Header banner above the first song(s)
  let contentStartY = startY
  if (setlistTitle?.trim()) {
    allLayers.push({
      id: `${batchId}-header`,
      song_id: boardId,
      type: 'TEXT',
      content: {
        text: `${setlistTitle.trim()}  •  ${songs.length} ${songs.length === 1 ? 'piesă' : 'piese'}`,
        fontSize: 14,
        fill: '#6F6D66',
        fontFamily: 'JetBrains Mono',
        fontStyle: 'bold',
      },
      x: startX,
      y: startY,
      rotation: 0,
      z_index: z++,
      is_locked: false,
    })
    contentStartY = startY + 34
  }

  // Step 1: Build raw layers for each song at origin (0, 0) so we measure EXACT pixel bounds
  const builtSongs = songs.map((song, idx) => {
    const orderPrefix = String(song.order ?? idx + 1).padStart(2, '0')
    const numberedTitle = `${orderPrefix}  ${song.title || `Piesa ${idx + 1}`}`
    const rawLayers = buildBoardSongDropLayers(
      {
        ...song,
        title: numberedTitle,
      },
      boardId,
      0,
      0,
      1
    )
    const span = measureLayersVerticalSpan(rawLayers, 0)
    const measuredW = Math.max(cardWidth, Math.min(680, Math.ceil(span.maxX + DEFAULT_CARD_PAD_X * 2)))
    const measuredH = Math.max(
      176,
      Math.ceil(span.maxY - Math.min(0, span.minY) + DEFAULT_CARD_PAD_TOP + DEFAULT_CARD_PAD_BOTTOM)
    )
    return {
      song,
      idx,
      rawLayers,
      width: measuredW,
      height: measuredH,
    }
  })

  // Use a clean uniform card width across the entire setlist for razor-sharp visual alignment
  const uniformWidth = Math.max(cardWidth, ...builtSongs.map((b) => b.width))

  // Step 2: Position each song card geometrically according to chosen direction
  const placements: { x: number; y: number; width: number; height: number; idx: number }[] = []

  if (direction === 'horizontal') {
    let curX = startX
    for (const item of builtSongs) {
      placements.push({ x: curX, y: contentStartY, width: uniformWidth, height: item.height, idx: item.idx })
      curX += uniformWidth + gapX
    }
  } else if (direction === 'vertical') {
    let curY = contentStartY
    for (const item of builtSongs) {
      placements.push({ x: startX, y: curY, width: uniformWidth, height: item.height, idx: item.idx })
      curY += item.height + gapY
    }
  } else {
    const cols = 2
    let curY = contentStartY
    for (let i = 0; i < builtSongs.length; i += cols) {
      const rowSlice = builtSongs.slice(i, i + cols)
      const rowMaxH = Math.max(...rowSlice.map((s) => s.height))
      rowSlice.forEach((item, colIdx) => {
        placements.push({
          x: startX + colIdx * (uniformWidth + gapX),
          y: curY,
          width: uniformWidth,
          height: rowMaxH,
          idx: item.idx,
        })
      })
      curY += rowMaxH + gapY
    }
  }

  // Step 3: Emit frames (lowest z per card), content layers (grouped per song), and subtle flow arrows
  for (let i = 0; i < builtSongs.length; i++) {
    const item = builtSongs[i]
    const box = placements[i]
    const songGroupId = `${batchId}-song-${i}`

    if (includeFrames) {
      allLayers.push({
        id: `${batchId}-frame-${i}`,
        song_id: boardId,
        type: 'SHAPE',
        content: {
          shapeType: 'rect',
          stroke: '#D6D3C9',
          strokeDark: '#363632',
          strokeWidth: 1.5,
          fill: 'rgba(253, 252, 250, 0.92)',
          fillDark: 'rgba(30, 30, 27, 0.88)',
          cornerRadius: 20,
          isSongCard: true,
        },
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        rotation: 0,
        z_index: z++,
        is_locked: false,
        groupId: songGroupId,
        placementId: item.rawLayers[0].placementId,
        songRef: item.rawLayers[0].songRef,
        programItemId: item.rawLayers[0].programItemId,
        chartStamp: item.rawLayers[0].chartStamp,
      })
    }

    const offsetX = box.x + (includeFrames ? DEFAULT_CARD_PAD_X : 0)
    const offsetY = box.y + (includeFrames ? DEFAULT_CARD_PAD_TOP : 0)

    for (const l of item.rawLayers) {
      allLayers.push({
        ...l,
        id: `${batchId}-s${i}-${l.id}`,
        song_id: boardId,
        x: Math.round(l.x + offsetX),
        y: Math.round(l.y + offsetY),
        z_index: z++,
        groupId: songGroupId,
      })
    }
  }

  // Step 4: Clean geometric flow connectors between sequential songs
  if (includeConnectors && placements.length > 1) {
    for (let i = 0; i < placements.length - 1; i++) {
      const a = placements[i]
      const b = placements[i + 1]

      if (direction === 'horizontal') {
        const arrowStartX = a.x + a.width + 14
        const arrowLen = Math.max(24, b.x - arrowStartX - 14)
        const arrowY = a.y + 42
        allLayers.push({
          id: `${batchId}-arrow-${i}`,
          song_id: boardId,
          type: 'SHAPE',
          content: {
            shapeType: 'arrow',
            stroke: '#8BA5BE',
            strokeDark: '#8BA5BE',
            strokeWidth: 2,
            fill: '#8BA5BE',
          },
          x: Math.round(arrowStartX),
          y: Math.round(arrowY),
          width: Math.round(arrowLen),
          height: 0,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
      } else if (direction === 'vertical') {
        const arrowX = a.x + a.width / 2
        const arrowStartY = a.y + a.height + 12
        const arrowLen = Math.max(20, b.y - arrowStartY - 12)
        allLayers.push({
          id: `${batchId}-arrow-${i}`,
          song_id: boardId,
          type: 'SHAPE',
          content: {
            shapeType: 'arrow',
            stroke: '#8BA5BE',
            strokeDark: '#8BA5BE',
            strokeWidth: 2,
            fill: '#8BA5BE',
          },
          x: Math.round(arrowX),
          y: Math.round(arrowStartY),
          width: 0,
          height: Math.round(arrowLen),
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
      } else if (i % 2 === 0 && a.y === b.y) {
        // Horizontal connector within each 2-column row
        const arrowStartX = a.x + a.width + 14
        const arrowLen = Math.max(24, b.x - arrowStartX - 14)
        const arrowY = a.y + 42
        allLayers.push({
          id: `${batchId}-arrow-${i}`,
          song_id: boardId,
          type: 'SHAPE',
          content: {
            shapeType: 'arrow',
            stroke: '#8BA5BE',
            strokeDark: '#8BA5BE',
            strokeWidth: 2,
            fill: '#8BA5BE',
          },
          x: Math.round(arrowStartX),
          y: Math.round(arrowY),
          width: Math.round(arrowLen),
          height: 0,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
      }
    }
  }

  const totalRight = Math.max(...placements.map((p) => p.x + p.width))
  const totalBottom = Math.max(...placements.map((p) => p.y + p.height))

  return {
    layers: allLayers,
    bounds: {
      x: startX,
      y: startY,
      width: totalRight - startX,
      height: totalBottom - startY,
    },
  }
}
