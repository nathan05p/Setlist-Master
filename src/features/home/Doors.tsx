'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Ellipsis, FileMusic, FileText, ListMusic, Mic, Music2, PanelTop, Piano, Waypoints} from 'lucide-react'
import type { LibrarySong, Program } from '@/domain/model'
import { BoardPreview } from '@/features/preview/BoardPreview'
import { SheetPreview } from '@/features/preview/SheetPreview'
import { ChordIcon } from '@/features/shell/AppNav'
import { CHORDS_HREF, MAP_HREF, moreHref, programHref, SONGS_HREF, TOOLS_HREF } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { homeTexts as t } from './texts'

/** True once the page has had time to show what matters more */
function useSettled() {
  const [isSettled, setIsSettled] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsSettled(true), 350)
    return () => clearTimeout(timer)
  }, [])
  return isSettled
}

// It waits a little before coming in, so that a cursor only passing by does not set it off, and
// leaves at once. On a touch screen nothing hovers, so it is simply there.
const PREVIEW =
  'pointer-events-none absolute inset-0 translate-y-2 opacity-0 transition-[opacity,transform] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100 group-hover:delay-[140ms] group-focus-visible:translate-y-0 group-focus-visible:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-opacity'

interface DoorProps {
  href: string
  title: string
  hint: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  isSmall?: boolean
  children: React.ReactNode
}

function Door({ href, title, hint, icon: Icon, isSmall = false, children }: DoorProps) {
  return (
    <Link
      href={href}
      className={cn(
        'group relative isolate flex flex-col justify-end overflow-hidden rounded-[22px] border border-[#DFDDD5] bg-[#ECE9E2] transition-[border-color,box-shadow] duration-300 hover:border-[#A9A69B] hover:shadow-[0_22px_40px_-28px_rgba(26,26,24,0.55)]',
        isSmall ? 'h-[116px] max-sm:h-[96px]' : 'h-[210px] max-sm:h-[180px]'
      )}
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1.6}
        className={cn(
          'absolute text-[#8E7334] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0 [@media(hover:none)]:opacity-0',
          isSmall ? 'right-5 top-5 h-6 w-6 max-sm:left-3 max-sm:top-3.5' : 'left-5 top-5 h-8 w-8'
        )}
      />
      <div aria-hidden="true" className={PREVIEW}>{children}</div>
      <span
        className={cn(
          'relative flex items-end justify-between gap-3 bg-gradient-to-t from-[#ECE9E2] from-[66%] to-transparent pb-3.5 sm:px-5 sm:pb-4',
          isSmall ? 'px-3 pt-6' : 'px-4 pt-10'
        )}
      >
        <span className="min-w-0">
          <span className={cn('block font-extrabold tracking-[-0.02em]', isSmall ? 'text-[16px] max-sm:text-[14px]' : 'text-[21px]')}>{title}</span>
          <span className={cn('block text-[13px] leading-snug text-[#5C5A54]', isSmall && 'truncate max-lg:hidden')}>{hint}</span>
        </span>
        {!isSmall && <ArrowUpRight
          aria-hidden="true"
          className="mb-0.5 h-5 w-5 shrink-0 text-[#5C5A54] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none max-sm:hidden"
        />}
      </span>
    </Link>
  )
}

/** The ways into the app. Each one shows, when the cursor rests on it, what it opens. */
export function Doors({ program, songs }: { program: Program | null; songs: LibrarySong[] }) {
  const isSettled = useSettled()
  return (
    <nav aria-label={t.doors} className="grid grid-cols-6 gap-3 sm:gap-4 md:grid-cols-10">
      {program && (
        <>
      <div className="col-span-3 md:col-span-5">
        <Door href={programHref(program.id, 'fir')} icon={ListMusic} title={t.thread} hint={t.threadHint}>
          {isSettled && (
            <SheetPreview
              program={program}
              songs={songs}
              className="absolute right-[8%] top-5 aspect-[210/297] w-[min(62%,240px)] rounded-[6px] shadow-[0_16px_34px_-18px_rgba(26,26,24,0.6)]"
            />
          )}
        </Door>
      </div>
      <div className="col-span-3 md:col-span-5">
        <Door href={programHref(program.id, 'tabla')} icon={PanelTop} title={t.board} hint={t.boardHint}>
          {isSettled && <BoardPreview program={program} songs={songs} className="h-full w-full" />}
        </Door>
      </div>
        </>
      )}
      <div className="col-span-2 max-md:hidden">
        <Door isSmall href={SONGS_HREF} icon={Music2} title={t.songsPlace} hint={t.songsHint}>
          <ul className="space-y-1.5 px-5 pt-3.5 text-[13px] font-bold">
            {songs.slice(0, 3).map((song) => (
              <li key={song.id} className="flex justify-between gap-3">
                <span className="truncate">{song.title}</span>
                <span className="text-[#354659]">{song.original_key}</span>
              </li>
            ))}
          </ul>
        </Door>
      </div>
      <div className="col-span-2">
        <Door isSmall href={CHORDS_HREF} icon={ChordIcon} title={t.chords} hint={t.chordsHint}>
          <div className="space-y-2.5 px-5 pt-4 text-[14px]">
            <p className="flex gap-7 font-mono text-[13px] font-bold text-[#354659]">
              {['G', 'D/F♯', 'Em7', 'C'].map((chord) => (
                <span key={chord} className="rounded-lg border border-[#B9C6D2] bg-[#F4F6F8] px-2 py-0.5">{chord}</span>
              ))}
            </p>
            <p aria-hidden="true" className="flex gap-3">
              {[52, 74, 40, 60].map((width, i) => (
                <span key={i} style={{ width }} className="h-2 rounded-full bg-[#CBC8BD]" />
              ))}
            </p>
          </div>
        </Door>
      </div>
      <div className="col-span-2">
        <Door isSmall href={MAP_HREF} icon={Waypoints} title={t.map} hint={t.mapHint}>
          <svg aria-hidden="true" viewBox="0 0 320 132" preserveAspectRatio="xMidYMin slice" className="h-full w-full bg-[#242422]">
            <path d="M92 40 C140 40 130 26 178 26 M92 40 C140 40 130 78 196 78" fill="none" stroke="#8BA5BE" strokeWidth="2" />
            <rect x="26" y="26" width="66" height="28" rx="8" fill="#D9CCA8" />
            <rect x="178" y="10" width="72" height="34" rx="8" fill="#FAF9F6" />
            <rect x="196" y="58" width="32" height="44" rx="6" fill="#FAF9F6" />
          </svg>
        </Door>
      </div>
      <div className="col-span-2">
        <Door isSmall href={TOOLS_HREF} icon={Piano} title={t.tools} hint={t.toolsHint}>
          <svg aria-hidden="true" viewBox="0 0 320 132" preserveAspectRatio="xMidYMin slice" className="h-full w-full">
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={i * 27 - 2} y="-8" width="25" height="104" rx="5" fill={[2, 4, 6].includes(i) ? '#D9CCA8' : '#FDFCFA'} />
            ))}
            {[0, 1, 3, 4, 5, 7, 8, 10].map((i) => (
              <rect key={i} x={i * 27 + 16} y="-8" width="16" height="62" rx="4" fill="#262623" />
            ))}
          </svg>
        </Door>
      </div>
      <div className="col-span-2 max-md:hidden">
        <Door isSmall href={moreHref()} icon={Ellipsis} title={t.morePlace} hint={t.moreHint}>
          <div className="grid grid-cols-3 gap-2 px-5 pt-4 text-[#354659]">
            {[FileMusic, Mic, FileText].map((Icon, i) => (
              <span key={i} className="flex h-11 items-center justify-center rounded-xl bg-[#FDFCFA]">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
            ))}
          </div>
        </Door>
      </div>
    </nav>
  )
}
