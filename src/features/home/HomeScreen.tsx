'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { CalendarCheck2, Plus } from 'lucide-react'
import { addExample } from '@/data/examples'
import { useProgramStore } from '@/data/useProgramStore'
import { groupPrograms, toLocalDate } from '@/domain/program'
import { programHref } from '@/features/shell/routes'
import { capitalized, dayName } from '@/lib/romanian'
import { useAuthStore } from '@/store/useAuthStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { AddProgramDialog } from './AddProgramDialog'
import { Doors } from './Doors'
import { firstNameOf } from './greeting'
import { NextProgramCard } from './NextProgramCard'
import { ProgramList } from './ProgramList'
import { homeTexts as t } from './texts'

const PlanPicker = dynamic(
  () => import('@/features/planning-center/PlanPicker').then((m) => ({ default: m.PlanPicker })),
  { ssr: false }
)

/** The local day, also after midnight on a page left open */
function useToday(): string {
  const [today, setToday] = useState(() => toLocalDate(new Date()))
  useEffect(() => {
    const check = () => setToday(toLocalDate(new Date()))
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

export function HomeScreen() {
  const router = useRouter()
  const programs = useProgramStore((s) => s.programs)
  const songs = useLibraryStore((s) => s.songs)
  const name = firstNameOf(useAuthStore((s) => s.currentAccount))
  const today = useToday()
  const groups = useMemo(() => groupPrograms(programs, today), [programs, today])

  const [isAdding, setIsAdding] = useState(false)
  const [planning, setPlanning] = useState<'unused' | 'open' | 'closed'>('unused')
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The control that was pressed is gone after these; without a new place, focus would be lost
  const focusHeading = () =>
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }))
  const focusProgram = (id: string) =>
    requestAnimationFrame(() => {
      const link = document.querySelector<HTMLElement>(`[data-program="${CSS.escape(id)}"]`)
      // In a folded list the link is not shown, so its title takes the focus
      const target = link?.getClientRects().length
        ? link
        : link?.closest('section')?.querySelector<HTMLElement>('[aria-expanded]')
      ;(target ?? headingRef.current)?.focus()
    })

  const openPlanning = () => setPlanning('open')
  // What is on screen stays until the example opens: a second press would land on what took its place
  const [isLeaving, setIsLeaving] = useState(false)
  const showExample = () => {
    if (isLeaving) return
    setIsLeaving(true)
    router.push(programHref(addExample(), 'intrare'))
  }
  const shared = { songs, today, onDated: focusProgram, onDeleted: focusHeading }

  return (
    <main className="mx-auto min-h-full max-w-[1180px] px-5 py-6 sm:px-9 sm:py-9">
      {programs.length === 0 || isLeaving ? (
        <div className="flex min-h-[min(70dvh,560px)] flex-col items-center justify-center text-center">
          {name && <p className="mb-2 text-[17px] font-bold text-[#354659]">{t.helloFirst(name)}</p>}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-balance text-[clamp(1.8rem,3vw,2.5rem)] font-extrabold leading-tight tracking-[-0.035em] outline-none"
          >
            {t.emptyTitle}
          </h1>
          <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-[#5C5A54]">{t.emptyHint}</p>
          <div className="mt-7 flex w-full max-w-[420px] flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={openPlanning}
              className="h-12 rounded-full sm:flex-1 bg-[#1F1F1D] px-6 text-[15px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
            >
              {t.fromPlanningCenter}
            </button>
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="h-12 rounded-full sm:flex-1 bg-[#ECE9E2] px-6 text-[15px] font-bold transition-colors hover:bg-[#DFDDD5]"
            >
              {t.newProgram}
            </button>
          </div>
          <button
            type="button"
            onClick={showExample}
            className="mt-4 h-11 rounded-xl px-4 text-[15px] font-bold text-[#354659] underline decoration-[#8BA5BE] decoration-2 underline-offset-4 hover:decoration-[#354659]"
          >
            {t.example}
          </button>
          {/* On a phone the bar at the bottom leads there */}
          <div className="mt-12 w-full text-left max-md:hidden">
            <Doors program={null} songs={songs} />
          </div>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="rise min-w-0">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-balance text-[clamp(1.6rem,3vw,2.5rem)] font-extrabold leading-tight tracking-[-0.035em] outline-none"
              >
                {t.hello(name)}
              </h1>
              <p className="mt-1 text-[15px] text-[#5C5A54]">{capitalized(dayName(today, today))}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openPlanning}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C9C6BC] bg-[#FAF9F6] pl-4 pr-5 text-[14px] font-bold transition-colors hover:border-[#354659] max-sm:pl-3 max-sm:pr-3.5 max-sm:text-[13px]"
              >
                <CalendarCheck2 aria-hidden="true" className="h-4 w-4 text-[#354659]" />
                {t.fromPlanningCenter}
              </button>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C9C6BC] bg-[#FAF9F6] pl-4 pr-5 text-[14px] font-bold transition-colors hover:border-[#354659] max-sm:pl-3 max-sm:pr-3.5 max-sm:text-[13px]"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                {t.add}
              </button>
            </div>
          </div>
          <div className="space-y-8">
            {(groups.next ?? programs[0]) && (
              <div className="space-y-4">
                {groups.next && <NextProgramCard key={groups.next.id} program={groups.next} {...shared} />}
                <Doors program={groups.next ?? programs[0]} songs={songs} />
              </div>
            )}
            <ProgramList title={t.upcoming} programs={groups.upcoming} {...shared} />
            <ProgramList title={t.undated} programs={groups.undated} {...shared} />
            <ProgramList title={t.past} programs={groups.past} isFolded {...shared} />
          </div>
        </>
      )}

      <AddProgramDialog open={isAdding} onOpenChange={setIsAdding} onPlanningCenter={openPlanning} />
      {planning !== 'unused' && (
        <PlanPicker open={planning === 'open'} onOpenChange={(open) => setPlanning(open ? 'open' : 'closed')} />
      )}
    </main>
  )
}
