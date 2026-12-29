'use client'

import Link from 'next/link'
import { Play } from 'lucide-react'
import type { LibrarySong, Program } from '@/domain/model'
import { daysUntil, isDate, missingIn, songsForProgram } from '@/domain/program'
import { programHref, songHref } from '@/features/shell/routes'
import { awayFrom } from '@/lib/romanian'
import { AddDate } from './AddDate'
import { DeleteProgram } from './DeleteProgram'
import { subtitleOf } from './programFacts'
import { homeTexts as t } from './texts'

const ACTION = 'inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold'

interface NextProgramCardProps {
  program: Program
  songs: LibrarySong[]
  today: string
  onDated: (programId: string) => void
  onDeleted: () => void
}

/** The program to prepare now: what it still lacks, and the way to it and to Live. */
export function NextProgramCard({ program, songs, today, onDated, onDeleted }: NextProgramCardProps) {
  const { id, title } = program
  const days = isDate(program.date) ? daysUntil(program.date, today) : null
  const isAhead = days !== null && days >= 0
  const count = songsForProgram(program, songs).length
  const missing = missingIn(program, songs)
  const lacks = [
    { label: t.noChart, items: missing.filter((m) => m.kind === 'chart') },
    { label: t.noKey, items: missing.filter((m) => m.kind === 'key') },
  ].filter(({ items }) => items.length)
  const subtitle = subtitleOf(program, today)

  return (
    <section
      aria-label={isAhead ? t.next : t.lastOpened}
      className="rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-5 shadow-[0_18px_40px_-30px_rgba(26,26,24,0.45)] sm:p-7"
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-6">
          <h2 className="min-w-0 text-balance text-[26px] font-extrabold leading-tight tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[30px]">
            {title}
          </h2>
          <p className="mt-1 shrink-0 text-[15px] font-bold text-[#354659] sm:mt-0">
            {isAhead ? awayFrom(days) : t.lastOpened}
          </p>
        </div>
        <span className="-mr-3 -mt-1.5 sm:-mr-5 sm:mt-0">
          <DeleteProgram program={program} onDeleted={onDeleted} />
        </span>
      </div>
      {subtitle && (
        <p className="mt-1 text-[15px] text-[#5C5A54] [overflow-wrap:anywhere]">{subtitle}</p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 text-[15px]">
        <span className="flex min-h-11 items-center">{t.songs(count)}</span>
        {lacks.map(({ label, items }) => (
          <Link
            key={items[0].kind}
            href={songHref(items[0].songId)}
            className="inline-flex min-h-11 items-center font-bold underline decoration-[#8BA5BE] decoration-2 underline-offset-4 hover:decoration-[#354659]"
          >
            {label(items.length)}
          </Link>
        ))}
        {days === null && <AddDate program={program} today={today} onSaved={onDated} />}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link
          href={programHref(id, 'fir')}
          data-program={id}
          className={`${ACTION} bg-[#1F1F1D] text-[#FAF9F6] transition-colors hover:bg-[#354659]`}
        >
          {t.prepare}
        </Link>
        {count > 0 ? (
          <Link
            href={programHref(id, 'live')}
            className={`${ACTION} bg-[#ECE9E2] text-[#1F1F1D] transition-colors hover:bg-[#DFDDD5]`}
          >
            <Play aria-hidden="true" className="h-4 w-4 fill-current" />
            {t.live}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-describedby="live-off"
            className={`${ACTION} cursor-not-allowed bg-[#ECE9E2] text-[#6C6961]`}
          >
            <Play aria-hidden="true" className="h-4 w-4 fill-current" />
            {t.live}
          </button>
        )}
        {count === 0 && (
          <p id="live-off" className="basis-full text-[14px] text-[#5C5A54]">
            {t.liveNeedsSong}
          </p>
        )}
      </div>
    </section>
  )
}
