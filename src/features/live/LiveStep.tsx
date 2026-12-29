import { memo, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Minus, Plus } from 'lucide-react'
import { transposeTo } from '@/data/songKey'
import { usePrefsStore } from '@/data/usePrefsStore'
import { chartSections, withoutDirectives } from '@/domain/chart'
import { minutesOf } from '@/domain/duration'
import { keysFrom } from '@/domain/key'
import type { LiveStepData } from '@/domain/live'
import type { ProgramSong } from '@/domain/program'
import { ChartView, NAMED_ROW } from '@/features/song/ChartView'
import { cn } from '@/lib/utils'
import { AfterLine, WholeAfter } from './AfterLine'
import { MoreBelow } from './MoreBelow'
import { controlTexts, liveTexts as t } from './texts'

interface LiveStepProps {
  programId: string
  step: LiveStepData
  songCount: number
  isCurrent: boolean
  /** Filled with what scrolls in the step on screen */
  sheetRef: RefObject<HTMLDivElement | null>
}

/**
 * One song or moment, filling the stage. The ones beside the current step are laid out too, but
 * hidden, so moving there only shows them.
 */
export const LiveStep = memo(function LiveStep({ programId, step, songCount, isCurrent, sheetRef }: LiveStepProps) {
  const ownRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const [isAfterCut, setIsAfterCut] = useState(false)

  useLayoutEffect(() => {
    if (isCurrent) sheetRef.current = ownRef.current
    // Going back to a song starts it from its top
    else ownRef.current!.scrollTop = 0
  }, [isCurrent, sheetRef])

  return (
    <article className={cn('absolute inset-0 flex flex-col', !isCurrent && 'invisible')}>
      {step.kind === 'song' ? (
        <SongHead programId={programId} row={step.row} order={step.order} songCount={songCount} />
      ) : (
        <Head title={step.item.title}>
          {step.item.durationSec !== null && (
            <span className={cn(FACT, 'order-3 text-[var(--quiet)]')}>{t.minutes(minutesOf(step.item.durationSec))}</span>
          )}
        </Head>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={ownRef}
          data-sheet
          data-current={isCurrent || undefined}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [overflow-wrap:anywhere] [touch-action:var(--touch)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--chart-chord)] md:px-7 md:py-6"
        >
          {step.kind === 'song' ? <SongPart row={step.row} /> : <MomentPart note={step.item.note} next={step.next} />}
          {step.after && isAfterCut && <WholeAfter step={step} />}
          <div ref={endRef} className="h-px" />
        </div>
        <MoreBelow sheetRef={ownRef} endRef={endRef} />
      </div>
      {step.after && <AfterLine step={step} onCut={setIsAfterCut} />}
    </article>
  )
})

const FACT = 'whitespace-nowrap text-[18px] font-bold tabular-nums md:text-[24px] md:short:text-[20px]'
const STEP_KEY =
  'hidden h-12 w-12 items-center justify-center rounded-xl text-[var(--ink)] transition-colors hover:bg-[var(--hover)] md:flex'

/** On a phone the title has a row of its own; the way out stands in the corner, over the room left for it */
function Head({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 border-b border-[var(--line)] py-2.5 pl-4 md:min-h-[76px] md:flex-nowrap md:gap-x-5 md:py-3 md:pl-7 md:pr-[84px] md:short:min-h-[60px] md:short:py-1.5">
      <h1 className="order-1 min-w-0 basis-full pr-[60px] text-[22px] font-extrabold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] md:order-2 md:flex-1 md:basis-0 md:pr-0 md:text-[32px] md:short:text-[24px]">
        {title}
      </h1>
      {children}
    </header>
  )
}

interface SongHeadProps {
  programId: string
  row: ProgramSong
  order: number
  songCount: number
}

function SongHead({ programId, row: { item, song, key, bpm }, order, songCount }: SongHeadProps) {
  const move = (by: number) =>
    transposeTo({ songId: song.id, programId, itemId: item.id }, item.transpose + by)
  const canMove = keysFrom(song.original_key).length > 0

  return (
    <Head title={song.title}>
      <span className={cn(FACT, 'order-2 text-[var(--quiet)] md:order-1')}>{t.place(order, songCount)}</span>
      <div className="order-3 flex items-center">
        {canMove && (
          <button type="button" aria-label={controlTexts.down} onClick={() => move(-1)} className={STEP_KEY}>
            <Minus aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
        {key ? (
          <span
            data-testid="live-key"
            className="text-center text-[24px] font-extrabold leading-none text-[var(--chart-chord)] md:min-w-[2.2em] md:text-[34px] md:short:text-[28px]"
          >
            {key}
          </span>
        ) : (
          <span className="text-[16px] font-semibold text-[var(--quiet)]">{t.noKey}</span>
        )}
        {canMove && (
          <button type="button" aria-label={controlTexts.up} onClick={() => move(1)} className={STEP_KEY}>
            <Plus aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </div>
      {/* Old data can hold a tempo of 0, which is none */}
      {!!bpm && <span className={cn(FACT, 'order-4')}>{t.bpm(bpm)}</span>}
    </Head>
  )
}

/** Memoized: showing or hiding a step must not read its chart again */
const SongPart = memo(function SongPart({ row: { item, song } }: { row: ProgramSong }) {
  const level = usePrefsStore((s) => s.liveLevel)
  const format = usePrefsStore((s) => s.format)
  const isOnlyNotes = level === 'notite'
  const notes = [
    { label: t.songNote, text: song.notes.trim() },
    { label: t.dayNote, text: item.note.trim() },
  ].filter((note) => note.text)

  const sections = isOnlyNotes ? [] : chartSections(withoutDirectives(song.chart))
  const hasChart = sections.some((s) => s.lines.length)
  const hasChords = sections.some((s) => s.chords.length)

  return (
    <>
      <Notes notes={notes} isLarge={isOnlyNotes} />
      {isOnlyNotes && !notes.length && <Missing text={t.noNotes} />}
      {!isOnlyNotes && !hasChart && <Missing text={t.noChart} />}
      {hasChart && (
        <ChartView
          chart={song.chart}
          songKey={song.original_key}
          steps={item.transpose}
          format={format}
          // Words alone would leave nothing but a list of section names
          mode={level === 'foaie' || !hasChords ? 'full' : 'chords'}
        />
      )}
    </>
  )
})

const Missing = ({ text }: { text: string }) => (
  <p className="text-[length:var(--chart-size)] text-[var(--quiet)]">{text}</p>
)

/** What the player wrote, always first and in brass */
function Notes({ notes, isLarge = false }: { notes: { label: string; text: string }[]; isLarge?: boolean }) {
  if (!notes.length) return null
  return (
    <dl
      className={cn(
        'mb-[1.1em] space-y-[0.5em] text-[var(--note)] [container-type:inline-size]',
        isLarge ? 'text-[length:calc(var(--chart-size)*1.3)]' : 'text-[length:var(--chart-size)]'
      )}
    >
      {notes.map(({ label, text }) => (
        <div key={label} className={NAMED_ROW}>
          <dt className="text-[max(15px,0.7em)] font-semibold leading-[1.35] [@container_(min-width:17em)]:pt-[0.2em]">{label}</dt>
          <dd className="max-w-[60ch] whitespace-pre-wrap font-bold leading-[1.35]">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

function MomentPart({ note, next }: { note: string; next: ProgramSong | null }) {
  return (
    <>
      <Notes notes={note.trim() ? [{ label: t.momentNote, text: note.trim() }] : []} isLarge />
      {next && (
        <div role="group" aria-label={t.next} className="text-[length:var(--chart-size)]">
          <p className="text-[max(15px,0.7em)] font-semibold text-[var(--quiet)]">{t.next}</p>
          <h2 className="mt-[0.1em] text-[1.4em] font-extrabold leading-tight tracking-[-0.02em]">{next.song.title}</h2>
          <p className="mt-[0.3em] flex flex-wrap items-baseline gap-x-[0.8em] font-bold tabular-nums">
            {next.key ? (
              <span className="text-[1.4em] font-extrabold text-[var(--chart-chord)]">{next.key}</span>
            ) : (
              <span className="text-[var(--quiet)]">{t.noKey}</span>
            )}
            {!!next.bpm && <span>{t.bpm(next.bpm)}</span>}
          </p>
        </div>
      )}
    </>
  )
}
