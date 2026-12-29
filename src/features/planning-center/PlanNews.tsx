'use client'

import { useEffect, useRef, useState } from 'react'
import { showToast } from '@/components/ui/feedback'
import {
  addNewFromPlan,
  chartsNotBrought,
  dismissFailed,
  dismissNotes,
  dismissOffer,
  keepKey,
  keyQuestions,
  offeredBy,
  planNotes,
  retryCharts,
  usePlanNews,
} from '@/data/bringPlan'
import { useProgramStore } from '@/data/useProgramStore'
import type { Program } from '@/domain/model'
import { announceLast } from '@/features/program/programActions'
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

/** What bringing the plan of this program has found, and what the user has to decide about it. */
export function PlanNews({ program }: { program: Program }) {
  const news = usePlanNews((s) => s.byProgram[program.id])
  const songs = useLibraryStore((s) => s.songs)
  const [isRetrying, setIsRetrying] = useState(false)
  const retryRef = useRef<HTMLButtonElement>(null)
  // The screen is made again for another program, so this also tells that the user has gone to one
  const isHere = useRef(false)
  useEffect(() => {
    isHere.current = true
    return () => {
      isHere.current = false
    }
  }, [])
  if (!news) return null

  const offered = offeredBy(program, news)
  const songCount = offered.filter((i) => i.itemType === 'song').length
  const noChart = chartsNotBrought(program, songs, news)
  // One at a time: each needs its own answer
  const question = keyQuestions(program, songs, news)[0]
  const notes = planNotes(program, songs, news)
  if (!offered.length && !noChart.length && !question && !notes) return null

  const add = () => {
    const rows = addNewFromPlan(program.id)
    if (!rows.length) return
    announceLast(program.id)
    focusRow(rows[0].id)
  }
  const retry = async () => {
    if (isRetrying) return
    setIsRetrying(true)
    const filled = await retryCharts(program.id)
    if (filled.length) showToast(t.chordsBrought(filled.map((s) => s.title)))
    if (!isHere.current) return
    setIsRetrying(false)
    const isStillFailing = !!usePlanNews.getState().byProgram[program.id]?.failed.length
    if (!filled.length) {
      if (isStillFailing) showToast(t.stillNoChords, { tone: 'error' })
      else showToast(t.noChordsThere)
    }
    // Whoever has gone on to something else, such as writing a note, is left there
    const at = document.activeElement
    if (!isStillFailing && (!at || at === document.body || at === retryRef.current)) focusRow()
  }
  const correct = () => {
    if (useProgramStore.getState().correctKey(program.id, question.songId, question.to)) announceLast(program.id)
    focusRow()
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
          <button ref={retryRef} type="button" aria-disabled={isRetrying} onClick={() => void retry()} className={MAIN}>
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
      {question && (
        <Message text={t.wrongKey(question.title, question.from, question.to)}>
          <button type="button" onClick={correct} className={MAIN}>
            {t.correctKey(question.to)}
          </button>
          <button
            type="button"
            onClick={() => {
              keepKey(program.id, question.songId)
              focusRow()
            }}
            className={QUIET}
          >
            {t.keepKey}
          </button>
        </Message>
      )}
      {notes && (
        <Message
          text={[
            notes.keys.length && t.otherKeys(notes.keys),
            notes.arrangements.length && t.otherArrangement(notes.arrangements),
            notes.leftOut.length && t.leftOut(notes.leftOut),
            notes.assumed.length && t.assumedKeys(notes.assumed),
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <button
            type="button"
            onClick={() => {
              dismissNotes(program.id)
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
