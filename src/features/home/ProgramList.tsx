'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { LibrarySong, Program } from '@/domain/model'
import { daysUntil, isDate, songsForProgram } from '@/domain/program'
import { programHref } from '@/features/shell/routes'
import { awayFrom } from '@/lib/romanian'
import { cn } from '@/lib/utils'
import { AddDate } from './AddDate'
import { DeleteProgram } from './DeleteProgram'
import { DOT, subtitleOf } from './programFacts'
import { homeTexts as t } from './texts'

interface ProgramListProps {
  title: string
  programs: Program[]
  songs: LibrarySong[]
  today: string
  /** Closed at first, opened from its title */
  isFolded?: boolean
  onDated: (programId: string) => void
  onDeleted: () => void
}

export function ProgramList({ title, programs, isFolded = false, ...rest }: ProgramListProps) {
  const [isOpen, setIsOpen] = useState(!isFolded)
  const id = useId()
  if (!programs.length) return null

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-[17px] font-extrabold tracking-[-0.01em]">
        {isFolded ? (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={`${id}-list`}
            onClick={() => setIsOpen(!isOpen)}
            className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-xl px-2 transition-colors hover:bg-[#ECE9E2]"
          >
            {title}
            <ChevronRight
              aria-hidden="true"
              className={cn(
                'h-4 w-4 transition-transform duration-200 motion-reduce:transition-none',
                isOpen && 'rotate-90'
              )}
            />
          </button>
        ) : (
          title
        )}
      </h2>
      <ul
        id={`${id}-list`}
        hidden={!isOpen}
        className={cn(
          'divide-y divide-[#DFDDD5] overflow-hidden rounded-[20px] border border-[#DFDDD5] bg-[#FAF9F6]',
          isFolded ? 'mt-1' : 'mt-3'
        )}
      >
        {programs.map((program) => (
          <ProgramRow key={program.id} program={program} {...rest} />
        ))}
      </ul>
    </section>
  )
}

type ProgramRowProps = Omit<ProgramListProps, 'title' | 'programs' | 'isFolded'> & { program: Program }

function ProgramRow({ program, songs, today, onDated, onDeleted }: ProgramRowProps) {
  const days = isDate(program.date) ? daysUntil(program.date, today) : null
  // For an older program the date says more than the count
  const isNear = days !== null && days >= -30
  const facts = [subtitleOf(program, today), t.songs(songsForProgram(program, songs).length)]

  return (
    <li className="relative flex flex-wrap items-center gap-x-4 py-2.5 pl-5 pr-2 transition-colors hover:bg-[#F3F1EB]">
      <div className="min-w-0 flex-1 py-1 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <Link
            href={programHref(program.id, 'intrare')}
            data-program={program.id}
            className="text-[16px] font-bold leading-snug [overflow-wrap:anywhere] after:absolute after:inset-0"
          >
            {program.title}
          </Link>
          <p className="mt-0.5 text-[14px] text-[#5C5A54] [overflow-wrap:anywhere]">
            {facts.filter(Boolean).join(DOT)}
          </p>
        </div>
        {isNear && (
          <p className="mt-0.5 shrink-0 text-[14px] font-semibold text-[#354659] sm:mt-0">
            {awayFrom(days)}
          </p>
        )}
      </div>
      {days === null && (
        // Under the title on a phone, where it would leave too little room for a long one
        <div className="order-last basis-full sm:contents">
          <AddDate program={program} today={today} onSaved={onDated} />
        </div>
      )}
      <DeleteProgram program={program} onDeleted={onDeleted} />
    </li>
  )
}
