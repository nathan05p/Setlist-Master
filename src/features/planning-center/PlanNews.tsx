'use client'

import { useState } from 'react'
import { showToast } from '@/components/ui/feedback'
import {
  addNewFromPlan,
  chartsNotBrought,
  dismissFailed,
  dismissOffer,
  offeredBy,
  retryCharts,
  usePlanNews,
} from '@/data/bringPlan'
import type { Program } from '@/domain/model'
import { useLibraryStore } from '@/store/useLibraryStore'
import { planningCenterTexts as t } from './texts'

const BUTTON = 'h-11 rounded-full px-4 text-[14px] font-bold transition-colors aria-disabled:opacity-60'
const MAIN = `${BUTTON} bg-[#354659] text-[#FAF9F6] hover:bg-[#28384A]`
const QUIET = `${BUTTON} hover:bg-[#D3DBE4]`

/** The pressed button goes away with its message */
const focusRow = (itemId?: string) =>
  requestAnimationFrame(() => {
    const row = itemId ? `[data-row="${CSS.escape(itemId)}"]` : '[data-row]'
    document.querySelector<HTMLElement>(`${row} [data-open-row]`)?.focus()
  })

/** What the plan of this program has and the program does not: new items, or chords that did not load. */
export function PlanNews({ program }: { program: Program }) {
  const news = usePlanNews((s) => s.byProgram[program.id])
  const songs = useLibraryStore((s) => s.songs)
  const [isRetrying, setIsRetrying] = useState(false)
  if (!news) return null

  const offered = offeredBy(program, news)
  const songCount = offered.filter((i) => i.itemType === 'song').length
  const noChart = chartsNotBrought(program, songs, news)
  if (!offered.length && !noChart.length) return null

  const add = () => {
    const rows = addNewFromPlan(program.id)
    if (!rows.length) return
    showToast(t.added(offered.map((i) => i.title)))
    focusRow(rows[0].id)
  }
  const retry = async () => {
    if (isRetrying) return
    setIsRetrying(true)
    const filled = await retryCharts(program.id)
    setIsRetrying(false)
    const isStillFailing = !!usePlanNews.getState().byProgram[program.id]?.failed.length
    if (isStillFailing) showToast(t.stillNoChords, { tone: 'error' })
    else {
      showToast(filled.length ? t.chordsBrought(filled.map((s) => s.title)) : t.noChordsThere)
      focusRow()
    }
  }

  return (
    <section aria-label={t.news} className="space-y-2 px-3 pb-3 sm:px-4">
      {offered.length > 0 && (
        <Message text={t.alsoInPlan(offered.map((i) => i.title))}>
          <button type="button" onClick={add} className={MAIN}>
            {t.addNew(songCount, offered.length - songCount)}
          </button>
          <button
            type="button"
            onClick={() => {
              dismissOffer(program.id)
              focusRow()
            }}
            className={QUIET}
          >
            {t.notNow}
          </button>
        </Message>
      )}
      {noChart.length > 0 && (
        <Message text={t.noChords(noChart.map((s) => s.title))}>
          <button type="button" aria-disabled={isRetrying} onClick={() => void retry()} className={MAIN}>
            {isRetrying ? t.bringingChords : t.retry}
          </button>
          <button
            type="button"
            onClick={() => {
              dismissFailed(program.id)
              focusRow()
            }}
            className={QUIET}
          >
            {t.close}
          </button>
        </Message>
      )}
    </section>
  )
}

function Message({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[856px] flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[#E4E9EF] py-2.5 pl-4 pr-2.5 text-[#28384A]">
      <p className="min-w-[200px] flex-1 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{text}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}
