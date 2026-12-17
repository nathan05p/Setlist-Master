import { Key, Note } from '@tonaljs/tonal'
import type { CanvasLayer } from '@/types/canvas'
import type { SongSection } from '@/types/database'
import { formatSectionHeader } from './pcoChordPro'

export interface ChordToken {
  id: string
  word: string
  chord?: string
}

export interface SmartLine {
  id: string
  kind: 'section' | 'lyric' | 'blank' | 'comment'
  text: string
  tokens: ChordToken[]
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

const CHORD_ONLY_RE =
  /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add)?[0-9]*(?:(?:add|sus|maj|min|dim|aug|#|\+|b|-)[0-9]*)*(?:\/[A-G][#b]?)?$/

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
 * Parses a single ChordPro lyric line (`[Bm]Eu nu mă [E]tem de niciun [F#m]rău`)
 * into clickable word tokens with attached chords.
 */
function parseLyricLineToTokens(rawLine: string): ChordToken[] {
  const tokens: ChordToken[] = []
  let pendingChord: string | undefined

  // Split preserving `[Chord]` tags and word chunks
  const parts = rawLine.trim().split(/\s+/).filter(Boolean)
  for (const part of parts) {
    // Pure standalone chord token like `[Bm]`
    const standalone = part.match(/^\[([^\]]+)\]$/)
    if (standalone) {
      if (pendingChord) {
        tokens.push({ id: uid(), word: '—', chord: pendingChord })
      }
      pendingChord = standalone[1].trim()
      continue
    }

    // Leading chord attached to word: `[Bm]Eu` or mid-word chord `Numele-[C]Ți`
    const leadMatch = part.match(/^\[([^\]]+)\](.+)$/)
    if (leadMatch) {
      const chordVal = leadMatch[1].trim()
      const restWord = leadMatch[2].replace(/\[([^\]]+)\]/g, '').trim()
      tokens.push({
        id: uid(),
        word: restWord || '—',
        chord: chordVal,
      })
      pendingChord = undefined
      continue
    }

    // Mid-word inline chord like `Numele-[C]Ți`: split cleanly into two tokens so chord sits on exact syllable!
    const midIdx = part.indexOf('[')
    if (midIdx > 0) {
      const endIdx = part.indexOf(']', midIdx)
      if (endIdx > midIdx) {
        const before = part.slice(0, midIdx)
        const chordVal = part.slice(midIdx + 1, endIdx).trim()
        const after = part.slice(endIdx + 1).replace(/\[([^\]]+)\]/g, '')
        tokens.push({ id: uid(), word: before, chord: pendingChord })
        pendingChord = undefined
        tokens.push({ id: uid(), word: after || '—', chord: chordVal })
        continue
      }
    }

    tokens.push({
      id: uid(),
      word: part,
      chord: pendingChord,
    })
    pendingChord = undefined
  }

  if (pendingChord) {
    tokens.push({ id: uid(), word: '—', chord: pendingChord })
  }

  return tokens
}

/**
 * Parses raw lyrics, ChordPro text, or chord-over-lyrics text into interactive SmartLines.
 */
export function parseToSmartLines(rawText: string): SmartLine[] {
  if (!rawText || !rawText.trim()) return []
  const rawLines = rawText.split(/\r?\n/)
  const result: SmartLine[] = []

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i]
    const trimmed = raw.trim()

    if (!trimmed) {
      if (result.length > 0 && result[result.length - 1].kind !== 'blank') {
        result.push({ id: uid(), kind: 'blank', text: '', tokens: [] })
      }
      continue
    }

    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      result.push({ id: uid(), kind: 'comment', text: trimmed.slice(1, -1).trim(), tokens: [] })
      continue
    }

    const sectionHeader = formatSectionHeader(trimmed, true)
    if (sectionHeader && !/\[[A-G][#b]?[^\]]*\]/.test(trimmed)) {
      result.push({ id: uid(), kind: 'section', text: sectionHeader, tokens: [] })
      continue
    }

    // Detect chord-over-lyrics pair (line of chords followed by a lyric line)
    const rawTokens = trimmed.split(/\s+/)
    const isChordOnly =
      rawTokens.length > 0 &&
      rawTokens.every((t) => CHORD_ONLY_RE.test(t.replace(/^[\[(]|[\])]$/g, '')))

    if (
      isChordOnly &&
      i + 1 < rawLines.length &&
      rawLines[i + 1].trim() &&
      !formatSectionHeader(rawLines[i + 1], false)
    ) {
      const nextLyric = rawLines[i + 1]
      const words = nextLyric.trim().split(/\s+/).filter(Boolean)
      const chordMatches: { chord: string; charIdx: number }[] = []
      const re = /\S+/g
      let m: RegExpExecArray | null
      while ((m = re.exec(raw)) !== null) {
        chordMatches.push({
          chord: m[0].replace(/^[\[(]|[\])]$/g, ''),
          charIdx: m.index,
        })
      }

      // Compute starting char index of each word in nextLyric
      const wordStarts: number[] = []
      let searchFrom = 0
      for (const w of words) {
        const pos = nextLyric.indexOf(w, searchFrom)
        wordStarts.push(pos >= 0 ? pos : searchFrom)
        searchFrom = (pos >= 0 ? pos : searchFrom) + w.length
      }

      const tokens: ChordToken[] = words.map((w) => ({ id: uid(), word: w }))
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
          tokens[bestIdx].chord = cm.chord
        }
      }

      result.push({ id: uid(), kind: 'lyric', text: nextLyric, tokens })
      i += 1
      continue
    }

    const tokens = parseLyricLineToTokens(trimmed)
    result.push({ id: uid(), kind: 'lyric', text: trimmed, tokens })
  }

  return result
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

    const chunks = line.tokens.map((t) => {
      if (t.word === '—') {
        return t.chord ? `[${t.chord}]` : ''
      }
      return t.chord ? `[${t.chord}]${t.word}` : t.word
    })
    out.push(chunks.filter(Boolean).join(' '))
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
  startZ = 10
): CanvasLayer[] {
  const created: CanvasLayer[] = []
  let curY = startY
  let z = startZ
  const gid = `sc-${Date.now()}`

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
      curY += 32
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
    if (hasChords) curY += 24 // leave clean breathing room for chords above the lyric line

    let charCursor = 0
    const plainWords: string[] = []
    for (const tok of line.tokens) {
      const displayWord = tok.word === '—' ? '   ' : tok.word
      if (tok.chord) {
        created.push({
          id: `${gid}-ch-${uid()}`,
          song_id: boardId,
          type: 'CHORD',
          content: {
            chord: tok.chord,
            fontSize: 16,
            fill: '#354659',
            fontFamily: 'JetBrains Mono',
            fontStyle: 'bold',
          },
          x: startX + Math.round(charCursor * approxCharPx),
          y: curY - 24,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
      }
      plainWords.push(displayWord)
      charCursor += displayWord.length + 1
    }

    const plainLineText = plainWords.join(' ').trim()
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

  return created
}

export interface SongBoardDropInput {
  title: string
  songKey?: string | null
  bpm?: number | null
  meter?: string | null
  lyrics?: string | null
  chordChart?: string | null
  structure?: SongSection[] | null
  note?: string | null
}

/**
 * Builds clean, complete Whiteboard layers (Title + Structure outline + Section headers +
 * Progression chords + Lyrics with inline chords) when dropping a song onto the board.
 */
export function buildBoardSongDropLayers(
  song: SongBoardDropInput,
  boardId: string,
  startX = 120,
  startY = 95,
  startZ = 10
): CanvasLayer[] {
  const gid = `drop-${Date.now()}-${uid()}`
  const rawContent = (song.chordChart || song.lyrics || '').trim()
  const structure = Array.isArray(song.structure) ? song.structure.filter((s) => s?.name?.trim()) : []

  // Case 1: Rich lyrics/ChordPro present — parse into SmartLines & enrich with structure progressions
  if (rawContent) {
    const parsedLines = parseToSmartLines(rawContent)
    const sectionOrderFromLyrics = parsedLines
      .filter((l) => l.kind === 'section')
      .map((l) => l.text.trim())

    const layers = buildCanvasLayersFromSmartLines(
      parsedLines,
      boardId,
      song.title,
      song.songKey || undefined,
      song.bpm ?? null,
      startX,
      startY,
      startZ
    )

    let nextY = layers.reduce((max, l) => Math.max(max, l.y), startY) + 42
    let nextZ = startZ + layers.length + 1

    // Add a clean Structure Overview strip right under the Title if sections exist
    const structureNames =
      structure.length > 0
        ? structure.map((s) => s.name.trim())
        : sectionOrderFromLyrics

    if (structureNames.length > 0) {
      // Shift body layers down slightly by 26px to make room for the compact structure roadmap
      for (let i = 1; i < layers.length; i++) {
        layers[i] = { ...layers[i], y: layers[i].y + 26 }
      }
      nextY += 26
      layers.splice(1, 0, {
        id: `${gid}-roadmap`,
        song_id: boardId,
        type: 'TEXT',
        content: {
          text: `Structură: ${structureNames.join('  →  ')}`,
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
      })
    }

    // Append any extra structure sections that have progressions/lyrics not already in rawContent
    const lowerLyricSections = new Set(sectionOrderFromLyrics.map((n) => n.toLowerCase()))
    const missingSections = structure.filter(
      (sec) => !lowerLyricSections.has(sec.name.trim().toLowerCase())
    )

    for (const sec of missingSections) {
      layers.push({
        id: `${gid}-msec-${uid()}`,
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
        y: nextY,
        rotation: 0,
        z_index: nextZ++,
        is_locked: false,
      })
      nextY += 30

      if (sec.progression?.trim()) {
        const chords = sec.progression.trim().split(/[\s,]+/).filter(Boolean)
        chords.forEach((ch, idx) => {
          layers.push({
            id: `${gid}-mch-${uid()}`,
            song_id: boardId,
            type: 'CHORD',
            content: {
              chord: ch,
              fontSize: 16,
              fill: '#354659',
              fontFamily: 'JetBrains Mono',
              fontStyle: 'bold',
            },
            x: startX + idx * 72,
            y: nextY,
            rotation: 0,
            z_index: nextZ++,
            is_locked: false,
          })
        })
        nextY += 34
      }

      if (sec.lyrics?.trim()) {
        layers.push({
          id: `${gid}-mlyr-${uid()}`,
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
          y: nextY,
          rotation: 0,
          z_index: nextZ++,
          is_locked: false,
        })
        nextY += sec.lyrics.trim().split('\n').length * 26 + 24
      }
    }

    return layers
  }

  // Case 2: No full lyrics text, build cleanly from Song.structure (or provide an editable skeleton)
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
    },
    x: startX,
    y: curY,
    rotation: 0,
    z_index: z++,
    is_locked: false,
  })
  curY += 38

  const sectionsToRender: SongSection[] =
    structure.length > 0
      ? structure
      : [
          { id: 'def-1', name: 'Verse 1', progression: '', lyrics: 'Dublu-click pentru a adăuga versurile...' },
          { id: 'def-2', name: 'Chorus', progression: '', lyrics: '' },
        ]

  created.push({
    id: `${gid}-roadmap`,
    song_id: boardId,
    type: 'TEXT',
    content: {
      text: `Structură: ${sectionsToRender.map((s) => s.name.trim()).join('  →  ')}`,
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

  for (const sec of sectionsToRender) {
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

    if (sec.progression?.trim()) {
      const chords = sec.progression.trim().split(/[\s,]+/).filter(Boolean)
      chords.forEach((ch, idx) => {
        created.push({
          id: `${gid}-ch-${uid()}`,
          song_id: boardId,
          type: 'CHORD',
          content: {
            chord: ch,
            fontSize: 16,
            fill: '#354659',
            fontFamily: 'JetBrains Mono',
            fontStyle: 'bold',
          },
          x: startX + idx * 72,
          y: curY,
          rotation: 0,
          z_index: z++,
          is_locked: false,
        })
      })
      curY += 32
    }

    if (sec.lyrics?.trim()) {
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
