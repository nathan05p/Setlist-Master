'use client'

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CalendarPlus, X } from 'lucide-react'
import { showToast } from '@/components/ui/feedback'
import { useProgramStore } from '@/data/useProgramStore'
import type { Program } from '@/domain/model'
import { groupPrograms } from '@/domain/program'
import { dayName } from '@/lib/romanian'
import { DATE_FIELD, DATE_LIMITS } from './dateField'
import { homeTexts as t } from './texts'

interface AddDateProps {
  program: Program
  today: string
  /** The program moves to another list, so this control is gone by then */
  onSaved: (programId: string) => void
}

/** A button that turns into a date field, for a program without a date. */
export function AddDate({ program, today, onSaved }: AddDateProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [date, setDate] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)

  const close = () => {
    flushSync(() => setIsOpen(false))
    buttonRef.current?.focus()
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return
    useProgramStore.getState().updateProgram(program.id, { date })
    const day = dayName(date, today)
    // With nothing ahead, the last program opened keeps its card whatever its date
    const { past } = groupPrograms(useProgramStore.getState().programs, today)
    const isInPast = past.some((p) => p.id === program.id)
    showToast(isInPast ? t.movedToPast(program.title, day) : t.dateSaved(program.title, day))
    onSaved(program.id)
  }

  if (!isOpen) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="relative z-10 -mx-2 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-2 text-[14px] font-bold text-[#354659] transition-colors hover:bg-[#ECE9E2]"
      >
        <CalendarPlus aria-hidden="true" className="h-4 w-4" />
        {t.addDate}
      </button>
    )
  }

  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => e.key === 'Escape' && close()}
      className="relative z-10 order-last flex basis-full flex-wrap items-center gap-2 pb-1 pt-2"
    >
      <input
        type="date"
        autoFocus
        required
        {...DATE_LIMITS}
        aria-label={t.dateFor(program.title)}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className={`${DATE_FIELD} min-w-0 max-w-[180px] flex-1`}
      />
      <button
        type="submit"
        className="h-11 rounded-xl bg-[#1F1F1D] px-4 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
      >
        {t.saveDate}
      </button>
      <button
        type="button"
        onClick={close}
        aria-label={t.cancel}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5C5A54] transition-colors hover:bg-[#ECE9E2]"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </form>
  )
}
