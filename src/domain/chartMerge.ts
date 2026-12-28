import { chartSections, composeChart, headingName, sectionKey, type OldSection } from './chart'

export interface OldContent {
  lyrics: string
  structure: OldSection[] | null
}

export const hasLines = (chart: string) => chartSections(chart).some((s) => s.lines.length)

export const sameChart = (a: string, b: string) => {
  const flat = (chart: string) => chart.replace(/[^\S\n]+/g, ' ').replace(/ ?\n[\n ]*/g, '\n').trim()
  return flat(a) === flat(b)
}

/** The chart cut at its headings, each block with its text as written and as read */
function blocksOf(chart: string) {
  const blocks: { heading: string | null; rows: string[] }[] = [{ heading: null, rows: [] }]
  for (const row of chart.split(/\r?\n/)) {
    if (headingName(row)) blocks.push({ heading: row, rows: [] })
    else blocks[blocks.length - 1].rows.push(row)
  }
  return blocks.map(({ heading, rows }) => {
    const sections = chartSections(rows.join('\n'))
    return {
      heading,
      text: rows.join('\n').trim(),
      name: heading && sectionKey(headingName(heading)!),
      chords: sections.flatMap((s) => s.chords),
      // Only letters and digits, so that spacing and punctuation do not matter
      lines: sections
        .flatMap((s) => s.lines)
        .map((line) => line.map((c) => c.text).join('').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))
        .filter(Boolean),
    }
  })
}

const chordsIn = (chart: string) => chartSections(chart).flatMap((s) => s.chords)

const hasRun = (chords: string[], run: string[]) =>
  !run.length || chords.some((_, i) => run.every((chord, j) => chords[i + j] === chord))

/**
 * Appends each section of `extra` that the chart does not fully have: every line, and the chords in
 * the same order, under the same heading. Repeating a line is better than losing one.
 */
function withMissingSections(chart: string, extra: string): string {
  const have = blocksOf(chart)
  // Text without a heading may belong anywhere in the chart
  const whole = { lines: have.flatMap((b) => b.lines), chords: have.flatMap((b) => b.chords) }

  const missing = blocksOf(extra)
    .filter((block) => {
      if (!block.heading && !block.text) return false
      const places = block.name === null ? [whole] : have.filter((b) => b.name === block.name)
      return !places.some(
        (place) => block.lines.every((l) => place.lines.includes(l)) && hasRun(place.chords, block.chords)
      )
    })
    // Without its own heading it would read as part of the chart's last section
    .map((block) => [block.heading ?? '[Versuri]', block.text].filter(Boolean).join('\n'))

  return [chart, ...missing].filter(Boolean).join('\n\n')
}

/**
 * The chart a row shows on the board, when the row holds chords or words of its own.
 * Null when it only repeats what `songChart` already has.
 */
export function ownChart(
  row: { chordChart: string; lyrics: string; structure: OldSection[] | null },
  song: OldContent,
  songChart: string | null
): string | null {
  const chart = row.chordChart.trim()
  const lyrics = row.lyrics.trim()
  if (!chart && !lyrics && !row.structure?.length) return null

  // The board shows the chart first; lyrics lead only when they alone have the chords
  const lyricsLead = !chart || (!chordsIn(chart).length && chordsIn(lyrics).length > 0)
  const main = lyricsLead ? lyrics || song.lyrics : chart
  const other = lyricsLead ? chart : lyrics
  const build = (structure: OldSection[] | null) => withMissingSections(composeChart(main, structure), other)

  // As on the board, the song's structure fills in what the row's text does not have
  const full = build(row.structure ?? song.structure)
  if (songChart === null) return full
  // A song whose chart is just the row's text already has everything the row holds
  const bare = build(row.structure ?? (chordsIn(main).length ? null : song.structure))
  return sameChart(full, songChart) || sameChart(bare, songChart) ? null : full
}
