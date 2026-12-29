'use client'

import { useEffect, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { readBackup, restoreBackup } from '@/data/backup'
import { restoreTexts as t } from './texts'

export const COPY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors'
const LIGHT = `${COPY_BUTTON} border border-[#DFDDD5] bg-[#FAF9F6] text-[#1F1F1D] hover:bg-[#ECE9E2]`

/** Several times what a browser keeps for one site */
const MAX_FILE = 50_000_000

type Copy = Extract<ReturnType<typeof readBackup>, { ok: true }>

interface RestoreCopyProps {
  /** How many programs are here now; null when they cannot be read */
  programCount: number | null
  /** Saves what is here now into a file */
  onDownload: () => void
}

/** The button that puts the data back from a file, with its question and its refusals. */
export function RestoreCopy({ programCount, onDownload }: RestoreCopyProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const restoreRef = useRef<HTMLButtonElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  // Kept while the window closes, so that its text does not change on the way out
  const [copy, setCopy] = useState<Copy | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // On a phone it can be below what is seen
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'nearest' })
  }, [error])

  const choose = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // The same file can be chosen again
    e.target.value = ''
    if (!file) return
    setError(null)
    if (file.size > MAX_FILE) return setError(t.refused(t.tooLarge))
    const text = await file.text().catch(() => null)
    if (text === null) return setError(t.refused(t.cannotOpen))
    const reading = readBackup(text)
    if (!reading.ok) return setError(t.refused(reading.message))
    setCopy(reading)
    setIsAsking(true)
  }

  const replace = () => {
    const result = copy && restoreBackup(copy.data)
    if (result?.ok) {
      window.location.reload()
      return
    }
    setIsAsking(false)
    if (result) setError(result.message)
  }

  return (
    <>
      <button
        ref={restoreRef}
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-describedby={error ? 'copy-error' : undefined}
        className={LIGHT}
      >
        <Upload aria-hidden="true" className="h-4 w-4" />
        {t.restore}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label={t.file}
        onChange={(e) => void choose(e)}
        className="hidden"
      />
      {error && (
        <p
          ref={errorRef}
          id="copy-error"
          role="alert"
          className="order-last w-full max-w-[65ch] scroll-mb-5 rounded-2xl bg-[#F7E9E5] px-4 py-3 text-left text-[14px] leading-relaxed text-[#7A2B20]"
        >
          {error}
        </p>
      )}

      <Dialog open={isAsking} onOpenChange={setIsAsking}>
        <DialogContent showCloseButton={false} finalFocus={restoreRef} className="w-[calc(100%-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold leading-snug">
              {copy && t.replaceTitle(programCount, copy.programs)}
            </DialogTitle>
            <DialogDescription className="leading-relaxed">{t.replaceText}</DialogDescription>
            {!!copy?.leftOut.length && (
              <p className="text-sm leading-relaxed text-[#7A2B20]">{t.leftOut(copy.leftOut)}</p>
            )}
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setIsAsking(false)} className={LIGHT}>
              {t.cancel}
            </button>
            <button type="button" onClick={onDownload} className={LIGHT}>
              {t.download}
            </button>
            <button
              type="button"
              onClick={replace}
              className={`${COPY_BUTTON} bg-[#A33E2F] text-white hover:bg-[#8A3226]`}
            >
              {t.replace}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
