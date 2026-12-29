import { chartSections, isMarkedRow, lineWords, withoutDirectives, type ChartChunk } from '@/domain/chart'
import { chordLabel } from '@/domain/key'
import type { DisplayFormat } from '@/domain/model'
import { cn } from '@/lib/utils'
import { chartTexts as t } from './texts'

interface ChartViewProps {
  chart: string
  /** The key the chart is written in; '' when unknown */
  songKey: string
  steps: number
  format: DisplayFormat
  /** 'chords' shows only the chords of each section, 'full' also the words under them */
  mode: 'chords' | 'full'
}

const CHORD = 'whitespace-nowrap font-extrabold text-[color:var(--chart-chord,#354659)]'
const QUIET = 'text-[color:var(--chart-quiet,#5C5A54)]'

/** The name beside what it names, or above it where there is no room for both at this size of the text */
export const NAMED_ROW =
  '[@container_(min-width:17em)]:grid [@container_(min-width:17em)]:grid-cols-[minmax(5.2em,0.22fr)_1fr] [@container_(min-width:17em)]:gap-x-[0.8em]'

/** The place it stands in can give it another size and other colors, with the --chart-* variables. */
export function ChartView({ chart, songKey, steps, format, mode }: ChartViewProps) {
  // Where nothing is moved or renamed, a chord reads the way the user wrote it
  const label = (chord: string) =>
    steps === 0 && format === 'letters' ? chord : chordLabel(chord, songKey, steps, format)
  const sections = chartSections(withoutDirectives(chart))

  if (mode === 'chords') {
    const hasNames = sections.some((s) => s.name)
    return (
      <dl className="space-y-[0.7em] text-[length:var(--chart-size,17px)] [container-type:inline-size]">
        {sections.map((section, i) => (
          <div key={i} className={cn(hasNames && NAMED_ROW)}>
            <dt className={cn(QUIET, 'text-[0.88em] font-semibold leading-[1.7] [overflow-wrap:anywhere]', !hasNames && 'sr-only')}>
              {section.name || t.start}
            </dt>
            <dd className="flex flex-wrap gap-x-[1.1em] leading-[1.5]">
              {section.chords.map((chord, j) => (
                <span key={j} className={CHORD}>
                  {label(chord)}
                </span>
              ))}
              {!section.chords.length && <span className={cn(QUIET, 'text-[0.88em] leading-[1.7]')}>{t.noChords}</span>}
            </dd>
          </div>
        ))}
      </dl>
    )
  }

  return (
    <div className="space-y-[1.6em] text-[length:var(--chart-size,17px)]">
      {sections.map((section, i) => (
        <section key={i}>
          {section.name && <h3 className="mb-[0.35em] text-[0.94em] font-extrabold">{section.name}</h3>}
          <div className="space-y-[0.3em]">
            {section.lines.map((line, j) => (
              <Line key={j} line={line} label={label} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function Line({ line, label }: { line: ChartChunk[]; label: (chord: string) => string }) {
  const words = lineWords(line)

  if (isMarkedRow(line)) {
    return (
      <p className="flex flex-wrap gap-x-[0.9em] leading-[1.6]">
        {words.flat().map((chunk, i) => (
          <span key={i} className="whitespace-nowrap">
            {chunk.chord && <span className={CHORD}>{label(chunk.chord)}</span>}
            {chunk.text && <span className={cn(QUIET, chunk.chord && 'ml-[0.5em]')}>{chunk.text}</span>}
          </span>
        ))}
      </p>
    )
  }

  const hasChords = line.some((chunk) => chunk.chord)
  if (!hasChords) return <p className="leading-[1.55]">{line.map((chunk) => chunk.text).join('')}</p>

  return (
    <p className="flex flex-wrap items-end gap-x-[0.28em] leading-[1.35]">
      {words.map((word, i) => (
        // A word stays in one piece, with the chords that stand over it
        <span key={i} className="inline-flex max-w-full flex-wrap items-end">
          {word.map((chunk, j) => (
            <span key={j} className="inline-flex flex-col">
              {chunk.chord && <span className={cn(CHORD, 'pr-[0.35em] text-[0.94em]')}>{label(chunk.chord)}</span>}
              {/* The space is not seen, but keeps the words apart when they are copied */}
              <span>{(chunk.text || '\u00a0') + (j === word.length - 1 ? ' ' : '')}</span>
            </span>
          ))}
        </span>
      ))}
    </p>
  )
}
