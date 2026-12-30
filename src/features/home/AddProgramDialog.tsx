'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck2, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProgramStore } from '@/data/useProgramStore'
import { toLocalDate } from '@/domain/program'
import { programHref } from '@/features/shell/routes'
import { capitalized, dayName } from '@/lib/romanian'
import { DATE_FIELD, DATE_LIMITS } from './dateField'
import { homeTexts as t } from './texts'

interface AddProgramDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPlanningCenter: () => void
}

export function AddProgramDialog({ open, onOpenChange, onPlanningCenter }: AddProgramDialogProps) {
  const nameRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // On a phone the keyboard would cover the choice
        initialFocus={(type) => (type === 'touch' ? true : nameRef.current)}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[460px] gap-5 overflow-y-auto bg-[#FAF9F6]"
        closeButtonClassName="right-3 top-3 size-11 rounded-xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em]">
            {t.add}
          </DialogTitle>
        </DialogHeader>

        <button
          type="button"
          onClick={() => {
            onOpenChange(false)
            onPlanningCenter()
          }}
          className="flex min-h-[68px] items-center gap-3.5 rounded-2xl border border-[#DFDDD5] bg-white px-4 py-3 text-left transition-colors hover:border-[#354659]"
        >
          <CalendarCheck2 aria-hidden="true" className="h-5 w-5 shrink-0 text-[#354659]" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">{t.fromPlanningCenter}</span>
            <span className="block text-[13px] text-[#5C5A54]">{t.fromPlanningCenterHint}</span>
          </span>
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#6C6961]" />
        </button>

        <p className="flex items-center gap-3 text-[13px] text-[#5C5A54] before:h-px before:flex-1 before:bg-[#DFDDD5] after:h-px after:flex-1 after:bg-[#DFDDD5]">
          {t.or}
        </p>

        <NewProgramForm nameRef={nameRef} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

interface NewProgramFormProps {
  nameRef: React.RefObject<HTMLInputElement | null>
  onCancel: () => void
}

function NewProgramForm({ nameRef, onCancel }: NewProgramFormProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const isCreated = useRef(false)
  const showError = isMissing && !name.trim() && !date

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    // The form stays on screen until the program's page is ready, and can be sent again
    if (isCreated.current) return
    // A program is often known only by its day
    const title = name.trim() || (date && capitalized(dayName(date, toLocalDate(new Date()))))
    if (!title) {
      setIsMissing(true)
      nameRef.current?.focus()
      return
    }
    isCreated.current = true
    const id = useProgramStore.getState().createProgram({ title, date: date || null })
    router.push(programHref(id, 'intrare'))
  }

  return (
    <form onSubmit={create} className="space-y-4">
      <div>
        <label htmlFor="program-name" className="mb-1.5 block text-[14px] font-bold">
          {t.name}
        </label>
        <input
          ref={nameRef}
          id="program-name"
          autoComplete="off"
          placeholder={t.nameExample}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={showError}
          aria-describedby={showError ? 'program-name-error' : undefined}
          className={`${DATE_FIELD} w-full placeholder:text-[#6C6961]`}
        />
        {showError && (
          <p id="program-name-error" role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
            {t.needsNameOrDate}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="program-date" className="mb-1.5 block text-[14px] font-bold">
          {t.date}
        </label>
        <input
          id="program-date"
          type="date"
          {...DATE_LIMITS}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={`${DATE_FIELD} w-full`}
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" className="h-11 rounded-xl px-4 font-bold" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" className="h-11 rounded-xl px-6 font-bold hover:bg-[#354659]">
          {t.create}
        </Button>
      </div>
    </form>
  )
}
