'use client'

import Link from 'next/link'
import { CalendarCheck2, Play } from 'lucide-react'
import type { LibrarySong, Program } from '@/domain/model'
import { daysUntil, isDate, missingIn, songsForProgram, type ProgramSong } from '@/domain/program'
import { isPlayable } from '@/domain/tempo'
import { useStageClick } from '@/features/live/useStageClick'
import { programHref, songHref } from '@/features/shell/routes'
import { awayFrom } from '@/lib/romanian'
import { cn } from '@/lib/utils'
import { AddDate } from './AddDate'
import { DeleteProgram } from './DeleteProgram'
import { subtitleOf } from './programFacts'
import { homeTexts as t } from './texts'

const ACTION = 'inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold'
const SHOWN = 7

interface NextProgramCardProps {
  program: Program
  songs: LibrarySong[]
  today: string
  onDated: (programId: string) => void
  onDeleted: () => void
}

/** The program to prepare now: its songs, what it still lacks, and the way to it and to Live. */
export function NextProgramCard({ program, songs, today, onDated, onDeleted }: NextProgramCardProps) {
  const { id, title } = program
  const days = isDate(program.date) ? daysUntil(program.date, today) : null
  const isAhead = days !== null && days >= 0
  const rows = songsForProgram(program, songs)
  const count = rows.length
  const missing = missingIn(program, songs)
  const lacks = [
    { label: t.noChart, items: missing.filter((m) => m.kind === 'chart') },
    { label: t.noKey, items: missing.filter((m) => m.kind === 'key') },
  ].filter(({ items }) => items.length)
  const subtitle = subtitleOf(program, today)

  return (
    <section
      aria-label={isAhead ? t.next : t.lastOpened}
      className="grid overflow-hidden rounded-[26px] bg-[#1F1F1D] text-[#FAF9F6] shadow-[0_30px_60px_-38px_rgba(26,26,24,0.8)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"
    >
      <div className="flex flex-col p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <p className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-[15px] font-bold text-[#D9CCA8]">
            {isAhead ? awayFrom(days) : t.lastOpened}
            {program.source && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#A9BDCF]">
                <CalendarCheck2 aria-hidden="true" className="h-4 w-4" />
                Planning Center
              </span>
            )}
          </p>
          <span className="-mr-2 [&_button]:text-[#A8A59A] [&_button:hover]:bg-white/10 [&_button:hover]:text-[#FAF9F6]">
            <DeleteProgram program={program} onDeleted={onDeleted} />
          </span>
        </div>
        <h2 className="mt-1 text-balance text-[clamp(1.75rem,3.2vw,2.6rem)] font-extrabold leading-[1.08] tracking-[-0.035em] [overflow-wrap:anywhere]">
          {title}
        </h2>
        {subtitle && <p className="mt-2 text-[15px] text-[#C8C5BA] [overflow-wrap:anywhere]">{subtitle}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-5 text-[15px] text-[#C8C5BA] [&_form_button:first-of-type]:bg-[#FAF9F6] [&_form_button:first-of-type]:text-[#1F1F1D]">
          <span className="flex min-h-11 items-center">{t.songs(count)}</span>
          {lacks.map(({ label, items }) => (
            <Link
              key={items[0].kind}
              href={songHref(items[0].songId)}
              className="inline-flex min-h-11 items-center font-bold text-[#FAF9F6] underline decoration-[#8E7334] decoration-2 underline-offset-4 hover:decoration-[#D9CCA8]"
            >
              {label(items.length)}
            </Link>
          ))}
          {days === null && (
            <span className="[&>button:hover]:bg-white/10 [&>button]:text-[#A9BDCF]">
              <AddDate program={program} today={today} onSaved={onDated} />
            </span>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
          <Link
            href={programHref(id, 'intrare')}
            data-program={id}
            className={`${ACTION} bg-[#FAF9F6] text-[#1F1F1D] transition-colors hover:bg-[#D9CCA8]`}
          >
            {t.prepare}
          </Link>
          {count > 0 ? (
            <Link
              href={programHref(id, 'live')}
              className={`${ACTION} bg-[#33332F] text-[#FAF9F6] transition-colors hover:bg-[#46463F]`}
            >
              <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              {t.live}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-describedby="live-off"
              className={`${ACTION} cursor-not-allowed bg-[#2B2B28] text-[#A8A59A]`}
            >
              <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              {t.live}
            </button>
          )}
          {count === 0 && (
            <p id="live-off" className="basis-full text-[14px] text-[#C8C5BA]">
              {t.liveNeedsSong}
            </p>
          )}
        </div>
      </div>
      {program.items.length > 0 && <Order program={program} rows={rows} />}
    </section>
  )
}

/** The order of the service. The tempo of a song can be heard from here. */
function Order({ program, rows }: { program: Program; rows: ProgramSong[] }) {
  const shown = program.items.slice(0, SHOWN)
  const rest = program.items.length - shown.length

  return (
    <div className="border-t border-white/10 bg-[#262624] p-3 sm:p-4 lg:border-l lg:border-t-0">
      <ol>
        {shown.map((item, i) => {
          const row = rows.find((r) => r.item.id === item.id)
          if (item.kind === 'song' && !row) return null
          return (
            <li
              key={item.id}
              style={{ animationDelay: `${120 + i * 45}ms` }}
              className="rise flex min-h-[52px] items-center gap-3 rounded-[14px] px-3"
            >
              <span className="w-5 shrink-0 text-[14px] font-bold tabular-nums text-[#A8A59A]">{row?.order}</span>
              <span className={cn('min-w-0 flex-1 truncate', row ? 'text-[16px] font-bold' : 'text-[15px] text-[#B8B5AA]')}>
                {row ? row.song.title : item.kind === 'moment' && item.title}
              </span>
              {row?.bpm && isPlayable(row.bpm) ? (
                <Tempo bpm={row.bpm} meter={row.meter} title={row.song.title} />
              ) : null}
              {row && (
                <span className="flex h-9 min-w-10 shrink-0 items-center justify-center rounded-[10px] bg-white/[0.07] px-2 text-[16px] font-extrabold text-[#D9CCA8]">
                  {row.key || '–'}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {rest > 0 && (
        <Link
          href={programHref(program.id, 'fir')}
          className="mt-1 flex h-11 items-center rounded-[14px] px-3 pl-11 text-[14px] font-bold text-[#C8C5BA] transition-colors hover:bg-white/5 hover:text-[#FAF9F6]"
        >
          {t.more(rest)}
        </Link>
      )}
    </div>
  )
}

/** Pressing it plays the click of the song; starting another one stops it. */
function Tempo({ bpm, meter, title }: { bpm: number; meter: string; title: string }) {
  const { isPlaying, beat, toggle } = useStageClick({ bpm, meter, sound: true })
  return (
    <button
      type="button"
      aria-pressed={isPlaying}
      aria-label={t.hear(title, bpm)}
      onClick={toggle}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-3 text-[14px] font-semibold tabular-nums transition-colors',
        isPlaying ? 'bg-[#354659] text-[#FAF9F6]' : 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-2 w-2 rounded-full transition-transform duration-100',
          !isPlaying ? 'bg-[#7F7C72]' : beat === 0 ? 'scale-[1.7] bg-[#D9CCA8]' : 'bg-[#FAF9F6]'
        )}
      />
      {bpm}
    </button>
  )
}
