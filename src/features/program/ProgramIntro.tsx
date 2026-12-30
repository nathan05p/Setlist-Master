'use client'

import Link from 'next/link'
import { ArrowRight, Check, ListMusic, Metronome, PanelTop, Plus } from 'lucide-react'
import type { Program } from '@/domain/model'
import { minutesOf } from '@/domain/duration'
import { daysUntil, isDate, missingIn, songsForProgram, toLocalDate } from '@/domain/program'
import { BoardPreview } from '@/features/preview/BoardPreview'
import { SheetPreview } from '@/features/preview/SheetPreview'
import { programHref, songHref, TOOLS_HREF } from '@/features/shell/routes'
import { awayFrom, counted } from '@/lib/romanian'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { ProgramClick } from './ProgramClick'
import { headerTexts, introTexts as t, threadTexts } from './texts'

const CARD = 'flex min-h-[116px] flex-col rounded-[20px] border border-[#DFDDD5] bg-[#FDFCFA] p-4 sm:p-5'
const CARD_TITLE = 'text-[14px] font-bold text-[#5C5A54]'
const CARD_LINK =
  'mt-auto inline-flex min-h-11 items-center gap-2 self-start text-[15px] font-bold text-[#354659] underline-offset-4 hover:underline'
const MOST_KEYS = 8
const MOST_MISSING = 2

/** Where a program is entered: its two ways of working side by side, and under them what it still needs. */
export function ProgramIntro({ program }: { program: Program }) {
  const songs = useLibraryStore((s) => s.songs)
  const { id, metronome } = program
  const rows = songsForProgram(program, songs)
  const missing = missingIn(program, songs)
  const seconds = program.items.reduce((sum, i) => sum + (i.kind === 'moment' ? (i.durationSec ?? 0) : 0), 0)
  const days = isDate(program.date) ? daysUntil(program.date, toLocalDate(new Date())) : null

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[1160px] flex-col justify-center gap-5 px-4 py-6 sm:gap-6 sm:px-8 sm:py-8">
        <div className="rise text-center">
          {days !== null && days >= 0 && <p className="mb-1 text-[15px] font-bold text-[#7A622A]">{awayFrom(days)}</p>}
          <h2 className="text-balance text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold leading-tight tracking-[-0.035em]">{t.title}</h2>
          <p className="mt-1.5 text-[15px] text-[#5C5A54]">{t.hint}</p>
        </div>

        <nav aria-label={headerTexts.views} className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          <Way
            href={programHref(id, 'fir')}
            icon={ListMusic}
            title={headerTexts.thread}
            hint={t.threadHint}
            isLast={!!program.lastOpenedAt && program.lastView === 'fir'}
          >
            <SheetPreview
              program={program}
              songs={songs}
              className="absolute left-1/2 top-7 aspect-[210/297] w-[min(66%,330px)] -translate-x-1/2 rounded-[8px] shadow-[0_26px_50px_-26px_rgba(26,26,24,0.65)] transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 motion-reduce:transition-none"
            />
          </Way>
          <Way
            isDark
            href={programHref(id, 'tabla')}
            icon={PanelTop}
            title={headerTexts.board}
            hint={t.boardHint}
            isLast={!!program.lastOpenedAt && program.lastView === 'tabla'}
          >
            <BoardPreview
              program={program}
              songs={songs}
              className="absolute inset-x-6 top-7 h-[78%] rounded-[14px] shadow-[0_26px_50px_-22px_rgba(0,0,0,0.9)] transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 motion-reduce:transition-none"
            />
          </Way>
        </nav>

        <div className="rise grid gap-3 sm:grid-cols-3 sm:gap-5" style={{ animationDelay: '140ms' }}>
          <section aria-labelledby="intro-order" className={CARD}>
            <h3 id="intro-order" className={CARD_TITLE}>
              {t.order}
            </h3>
            {rows.length > 0 ? (
              <>
                <p className="mt-1 text-[17px] font-extrabold tracking-[-0.02em]">
                  {[counted(rows.length, 'piesă', 'piese'), seconds > 0 && threadTexts.moments(minutesOf(seconds))].filter(Boolean).join(' · ')}
                </p>
                <ol aria-label={t.keys} className="mt-auto flex flex-wrap gap-1.5 pt-3">
                  {rows.slice(0, MOST_KEYS).map(({ item, song, key }) => (
                    <li
                      key={item.id}
                      title={song.title}
                      className="flex h-8 min-w-9 items-center justify-center rounded-[9px] bg-[#ECE9E2] px-2 text-[14px] font-extrabold text-[#354659]"
                    >
                      <span className="sr-only">{song.title}: </span>
                      {key || '–'}
                    </li>
                  ))}
                  {rows.length > MOST_KEYS && <li className="flex h-8 items-center px-1 text-[14px] text-[#5C5A54]">+{rows.length - MOST_KEYS}</li>}
                </ol>
              </>
            ) : (
              <Link href={programHref(id, 'fir')} className={CARD_LINK}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                {t.firstSong}
              </Link>
            )}
          </section>

          <section aria-labelledby="intro-missing" className={CARD}>
            <h3 id="intro-missing" className={CARD_TITLE}>
              {t.missing}
            </h3>
            {missing.length > 0 ? (
              <ul className="mt-1">
                {missing.slice(0, MOST_MISSING).map(({ songId, title, kind }) => (
                  <li key={songId + kind}>
                    <Link href={songHref(songId)} className="group/song flex min-h-11 items-center justify-between gap-3 text-[15px]">
                      <span className="truncate font-bold underline-offset-4 group-hover/song:underline">{title}</span>
                      <span className="shrink-0 text-[#7A622A]">{kind === 'chart' ? t.noChart : t.noKey}</span>
                    </Link>
                  </li>
                ))}
                {missing.length > MOST_MISSING && <li className="text-[14px] text-[#5C5A54]">{t.others(missing.length - MOST_MISSING)}</li>}
              </ul>
            ) : (
              <p id={rows.length > 0 ? undefined : 'live-off'} className="mt-auto flex min-h-11 items-center gap-2 text-[15px]">
                {rows.length > 0 && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-[#556654]" />}
                {rows.length > 0 ? t.nothingMissing : headerTexts.liveNeedsSong}
              </p>
            )}
          </section>

          <section aria-labelledby="intro-click" className={CARD}>
            <h3 id="intro-click" className={CARD_TITLE}>
              {t.metronome}
            </h3>
            {metronome ? (
              <div className="mt-auto pt-3">
                <ProgramClick programId={id} metronome={metronome} />
              </div>
            ) : (
              <Link href={TOOLS_HREF} className={CARD_LINK}>
                <Metronome aria-hidden="true" className="h-4 w-4" />
                {t.addMetronome}
              </Link>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

interface WayProps {
  href: string
  icon: React.ComponentType<{ className?: string }>
  title: string
  hint: string
  isDark?: boolean
  /** It was used the last time the program was open */
  isLast: boolean
  children: React.ReactNode
}

function Way({ href, icon: Icon, title, hint, isDark = false, isLast, children }: WayProps) {
  return (
    <Link
      href={href}
      className={cn(
        'rise group relative isolate flex h-[230px] flex-col justify-end overflow-hidden rounded-[26px] outline-offset-4 transition-shadow duration-300 hover:shadow-[0_34px_60px_-36px_rgba(26,26,24,0.75)] sm:h-[clamp(270px,calc(100dvh-440px),440px)]',
        isDark ? 'bg-[#262624] text-[#FAF9F6]' : 'border border-[#DFDDD5] bg-[#E6E2D8]'
      )}
      style={{ animationDelay: isDark ? '90ms' : '40ms' }}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {children}
      </div>
      <span
        className={cn(
          'flex items-end justify-between gap-4 bg-gradient-to-t from-[62%] to-transparent p-5 pt-16 sm:p-6 sm:pt-20',
          isDark ? 'from-[#262624]' : 'from-[#E6E2D8]'
        )}
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Icon aria-hidden="true" className={cn('h-6 w-6', isDark ? 'text-[#D9CCA8]' : 'text-[#7A622A]')} />
            <span className="text-[26px] font-extrabold leading-none tracking-[-0.03em]">{title}</span>
            {isLast && (
              <span className={cn('rounded-full px-2.5 py-1 text-[12px] font-bold', isDark ? 'bg-white/10 text-[#D9CCA8]' : 'bg-[#FDFCFA] text-[#5C5A54]')}>{t.last}</span>
            )}
          </span>
          <span className={cn('mt-2 block text-[15px] leading-snug', isDark ? 'text-[#C8C5BA]' : 'text-[#4A4944]')}>{hint}</span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none',
            isDark ? 'bg-[#FAF9F6] text-[#1F1F1D]' : 'bg-[#1F1F1D] text-[#FAF9F6]'
          )}
        >
          <ArrowRight className="h-5 w-5" />
        </span>
      </span>
    </Link>
  )
}
