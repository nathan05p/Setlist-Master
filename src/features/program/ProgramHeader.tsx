'use client'

import { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { Popover } from '@base-ui/react/popover'
import { ChevronLeft, ListMusic, PanelTop, Pencil, Play } from 'lucide-react'
import { useProgramStore } from '@/data/useProgramStore'
import type { Program } from '@/domain/model'
import { songsForProgram, toLocalDate } from '@/domain/program'
import { DATE_LIMITS } from '@/features/home/dateField'
import { subtitleOf } from '@/features/home/programFacts'
import { PlanNews } from '@/features/planning-center/PlanNews'
import { HOME_HREF, programHref } from '@/features/shell/routes'
import { FIELD, LABEL } from '@/features/song/field'
import { useName } from '@/features/song/useName'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { ProgramMenu } from './ProgramMenu'
import { headerTexts as t, programTexts } from './texts'

interface BackLinkProps {
  href?: string
  label?: string
}

/** On a phone only the arrow is seen, to leave room for the title */
export function BackLink({ href = HOME_HREF, label = programTexts.home }: BackLinkProps) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-xl text-[14px] font-bold text-[#354659] transition-colors hover:bg-[#F0EDE6] sm:pl-1.5 sm:pr-3"
    >
      <ChevronLeft aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4" />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </Link>
  )
}

/** The name and the day of the program; pressing them opens the fields to change them. */
export function ProgramTitle({ program }: { program: Program }) {
  const subtitle = subtitleOf(program, toLocalDate(new Date()))
  const ref = useRef<HTMLDivElement>(null)
  return (
    <Popover.Root>
      <div ref={ref} className="relative flex min-h-11 min-w-0 max-w-full flex-col justify-center rounded-xl px-2 py-1 transition-colors hover:bg-[#F0EDE6]">
        <h1 className="flex items-center gap-2 text-[16px] font-extrabold leading-tight tracking-tight text-[#1A1A18] sm:text-lg">
          <Popover.Trigger
            title={t.edit}
            className="line-clamp-2 min-w-0 text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[#354659] sm:line-clamp-1"
          >
            {program.title}
          </Popover.Trigger>
          <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#6C6961]" />
        </h1>
        <p className="truncate text-[13px] leading-snug text-[#5C5A54]">{subtitle || (!program.date && t.noDate)}</p>
      </div>
      <Popover.Portal>
        <Popover.Positioner anchor={ref} sideOffset={8} align="start" collisionPadding={12} className="z-50">
          <Popover.Popup className="w-[360px] max-w-[calc(100vw-24px)] origin-[var(--transform-origin)] rounded-2xl border border-[#DFDDD5] bg-[#FAF9F6] p-5 text-[#1A1A18] shadow-apple-card outline-none transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <Popover.Title className="sr-only">{t.edit}</Popover.Title>
            <ProgramFields program={program} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function ProgramFields({ program }: { program: Program }) {
  const id = useId()
  const [date, setDate] = useState(program.date ?? '')
  const update = (patch: Partial<Pick<Program, 'title' | 'date' | 'details'>>) =>
    useProgramStore.getState().updateProgram(program.id, patch)
  const name = useName(program.title, (title) => update({ title }))

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${id}-title`} className={LABEL}>
          {t.name}
        </label>
        <input
          id={`${id}-title`}
          autoComplete="off"
          {...name}
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${id}-date`} className={LABEL}>
          {t.date}
        </label>
        <input
          id={`${id}-date`}
          type="date"
          {...DATE_LIMITS}
          value={date}
          onChange={(e) => {
            const written = e.target.value
            setDate(written)
            // A year is typed digit by digit, and passes through the first century
            if (!written || (written >= DATE_LIMITS.min && written <= DATE_LIMITS.max)) update({ date: written || null })
          }}
          onBlur={() => setDate(program.date ?? '')}
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${id}-details`} className={LABEL}>
          {t.details}
        </label>
        <input
          id={`${id}-details`}
          autoComplete="off"
          placeholder={t.detailsExample}
          value={program.details}
          onChange={(e) => update({ details: e.target.value })}
          className={FIELD}
        />
      </div>
    </div>
  )
}

interface ViewSwitchProps {
  programId: string
  view: Program['lastView']
  className?: string
}

/** The same program seen in two ways. It is not a step forward, so Back still leads out of it. */
export function ViewSwitch({ programId, view, className }: ViewSwitchProps) {
  return (
    <nav aria-label={t.views} className={cn('flex shrink-0 rounded-full bg-[#ECE9E2]', className)}>
      {(
        [
          ['fir', t.thread, ListMusic],
          ['tabla', t.board, PanelTop],
        ] as const
      ).map(([id, label, Icon]) => (
        <Link
          key={id}
          href={programHref(programId, id)}
          replace
          aria-current={view === id ? 'page' : undefined}
          className={cn(
            'flex h-11 min-w-11 flex-1 items-center justify-center gap-2 rounded-full px-3.5 text-[14px] font-bold transition-colors sm:px-4 lg:px-6 lg:text-[15px]',
            view === id ? 'bg-[#354659] text-[#FAF9F6]' : 'text-[#4A4944] hover:text-[#1A1A18]'
          )}
        >
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0 max-lg:hidden" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

const LIVE = 'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl text-[14px] font-bold'

interface LiveLinkProps {
  programId: string
  className?: string
  /** Where there is little room, only the sign is seen */
  isShort?: boolean
}

export function LiveLink({ programId, className, isShort = false }: LiveLinkProps) {
  return (
    <Link
      href={programHref(programId, 'live')}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
        // The page is already here. The router would ask the server for it, and there may be no network.
        e.preventDefault()
        window.history.pushState(null, '', programHref(programId, 'live'))
      }}
      className={cn(LIVE, 'min-w-11 bg-[#1F1F1D] text-[#FAF9F6] transition-colors hover:bg-[#354659]', isShort ? 'sm:px-4' : 'px-4', className)}
    >
      <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
      <span className={cn(isShort && 'sr-only sm:not-sr-only')}>{t.live}</span>
    </Link>
  )
}

interface ProgramHeaderProps {
  program: Program
  /** Null where the view is still to be chosen */
  view: Program['lastView'] | null
  /** The program is gone, and the screen with it */
  onDeleted: () => void
}

/** The header of the entrance and of the thread. On a phone, how the program is seen goes under its name. */
export function ProgramHeader({ program, view, onDeleted }: ProgramHeaderProps) {
  const songs = useLibraryStore((s) => s.songs)
  const hasSongs = songsForProgram(program, songs).length > 0

  return (
    <header
      className="z-30 shrink-0 border-b border-[#DFDDD5] bg-[#FDFCFA]"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="flex min-h-[60px] flex-wrap items-center gap-x-2 px-2 py-1.5 sm:flex-nowrap sm:gap-x-3 sm:px-4">
        <div className={cn('flex min-w-0 flex-1 items-center gap-x-2 sm:basis-0 sm:gap-x-3', view && 'max-sm:basis-[calc(100%-56px)]')}>
          <BackLink />
          <ProgramTitle program={program} />
        </div>
        {view && <ViewSwitch programId={program.id} view={view} className="order-last mb-1 ml-1 mt-1.5 max-sm:flex-1 sm:order-none sm:m-0" />}
        <div className={cn('flex shrink-0 items-center gap-2 sm:gap-3 lg:flex-1 lg:basis-0 lg:justify-end', view && 'max-sm:contents')}>
          <span className={cn('flex', view && 'max-sm:order-last max-sm:mb-1 max-sm:mr-1 max-sm:mt-1.5')}>
          {hasSongs ? (
            <LiveLink programId={program.id} />
          ) : (
            <button
              type="button"
              disabled
              aria-describedby="live-off"
              className={cn(LIVE, 'cursor-not-allowed bg-[#ECE9E2] px-4 text-[#6C6961]')}
            >
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              {t.live}
            </button>
          )}
          </span>
          <ProgramMenu program={program} onDeleted={onDeleted} />
        </div>
      </div>
      <PlanNews program={program} />
    </header>
  )
}
