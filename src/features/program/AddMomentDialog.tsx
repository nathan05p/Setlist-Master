import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProgramStore } from '@/data/useProgramStore'
import { parseMinutes } from '@/domain/duration'
import { FIELD, LABEL } from '@/features/song/field'
import { cn } from '@/lib/utils'
import { addTexts as t, momentTexts } from './texts'

interface AddMomentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  programId: string
  onAdded: (itemId: string) => void
}

export function AddMomentDialog({ open, onOpenChange, ...rest }: AddMomentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-[440px] gap-5 overflow-y-auto bg-[#FAF9F6]"
        closeButtonClassName="right-3 top-3 size-11 rounded-xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em]">
            {t.momentTitle}
          </DialogTitle>
        </DialogHeader>
        <MomentForm {...rest} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

type MomentFormProps = Pick<AddMomentDialogProps, 'programId' | 'onAdded'> & { onCancel: () => void }

function MomentForm({ programId, onAdded, onCancel }: MomentFormProps) {
  const id = useId()
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('')
  const [isSent, setIsSent] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const minutesRef = useRef<HTMLInputElement>(null)
  const isAdded = useRef(false)

  const durationSec = parseMinutes(minutes)
  const isUnnamed = isSent && !title.trim()
  const isWrong = isSent && durationSec === undefined

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    // The form is still there while the window closes, and can be sent again
    if (isAdded.current) return
    setIsSent(true)
    if (!title.trim()) titleRef.current?.focus()
    else if (durationSec === undefined) minutesRef.current?.focus()
    else {
      isAdded.current = true
      onAdded(useProgramStore.getState().addMoment(programId, title.trim(), durationSec))
    }
  }

  return (
    <form onSubmit={add} noValidate className="space-y-5">
      <div role="group" aria-label={t.kindsLabel} className="flex flex-wrap gap-2">
        {t.kinds.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={title === kind}
            onClick={() => setTitle(kind)}
            className={cn(
              'h-11 rounded-full border px-4 text-[15px] font-bold transition-colors',
              title === kind
                ? 'border-[#354659] bg-[#354659] text-[#FAF9F6]'
                : 'border-[#C9C6BC] bg-white hover:border-[#354659]'
            )}
          >
            {kind}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor={`${id}-title`} className={LABEL}>
          {t.name}
        </label>
        <input
          ref={titleRef}
          id={`${id}-title`}
          autoComplete="off"
          placeholder={t.nameExample}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={isUnnamed}
          aria-describedby={isUnnamed ? `${id}-unnamed` : undefined}
          className={FIELD}
        />
        {isUnnamed && (
          <p id={`${id}-unnamed`} role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
            {t.needsName}
          </p>
        )}
      </div>
      <div>
        <label htmlFor={`${id}-minutes`} className={LABEL}>
          {t.minutes}
        </label>
        <input
          ref={minutesRef}
          id={`${id}-minutes`}
          inputMode="numeric"
          autoComplete="off"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          aria-invalid={isWrong}
          aria-describedby={isWrong ? `${id}-wrong` : undefined}
          className={cn(FIELD, 'w-[110px] tabular-nums')}
        />
        {isWrong && (
          <p id={`${id}-wrong`} role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
            {momentTexts.minutesWrong}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" className="h-11 rounded-xl px-4 font-bold" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" className="h-11 rounded-xl px-6 font-bold hover:bg-[#354659]">
          {t.add}
        </Button>
      </div>
    </form>
  )
}
