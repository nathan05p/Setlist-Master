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
  scale?: number
}

const CHORD = 'whitespace-nowrap font-extrabold text-[#354659]'

export function ChartView({ chart, songKey, steps, format, mode, scale = 1 }: ChartViewProps) {
  // Where nothing is moved or renamed, a chord reads the way the user wrote it
  const label = (chord: string) =>
    steps === 0 && format === 'letters' ? chord : chordLabel(chord, songKey, steps, format)
  const sections = chartSections(withoutDirectives(chart))

  if (mode === 'chords') {
    const hasNames = sections.some((s) => s.name)
    return (
      <dl style={{ fontSize: `${17 * scale}px` }} className="space-y-[0.7em]">
        {sections.map((section, i) => (
          <div key={i} className={cn(hasNames && 'grid grid-cols-[minmax(5.2em,0.22fr)_1fr] gap-x-[0.8em]')}>
            <dt className={cn('text-[0.88em] font-semibold leading-[1.7] text-[#5C5A54] [overflow-wrap:anywhere]', !hasNames && 'sr-only')}>
              {section.name || t.start}
            </dt>
            <dd className="flex flex-wrap gap-x-[1.1em] leading-[1.5]">
              {section.chords.map((chord, j) => (
                <span key={j} className={CHORD}>
                  {label(chord)}
                </span>
              ))}
              {!section.chords.length && <span className="text-[0.88em] leading-[1.7] text-[#5C5A54]">{t.noChords}</span>}
            </dd>
          </div>
        ))}
      </dl>
    )
  }

  return (
    <div style={{ fontSize: `${17 * scale}px` }} className="space-y-[1.6em]">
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
            {chunk.text && <span className={cn('text-[#5C5A54]', chunk.chord && 'ml-[0.5em]')}>{chunk.text}</span>}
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
