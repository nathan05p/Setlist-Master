import { useLayoutEffect, useRef } from 'react'
import type { LiveStepData } from '@/domain/live'
import { liveTexts as t } from './texts'

interface AfterLineProps {
  step: LiveStepData
  /** Told whether the text has no room here, so that it can be read whole on the sheet */
  onCut: (isCut: boolean) => void
}

/** What comes after the step. At most three rows, the last one for the next step, so the chords keep their room. */
export function AfterLine({ step: { transition, following }, onCut }: AfterLineProps) {
  const ref = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    const line = ref.current!
    const read = () => onCut([...line.children].some((part) => part.scrollHeight > part.clientHeight + 1))
    // Told at once, and again when the size of the text or of the stage changes
    const observer = new ResizeObserver(read)
    observer.observe(line)
    for (const part of line.children) observer.observe(part)
    return () => observer.disconnect()
  }, [transition, following, onCut])

  return (
    <p
      ref={ref}
      data-after
      className="flex shrink-0 flex-wrap gap-x-[0.35em] border-t border-[var(--line)] px-4 py-2.5 text-[length:calc(17px*var(--after-scale))] font-semibold leading-snug [overflow-wrap:anywhere] md:px-7 md:text-[length:calc(21px*var(--after-scale))] md:short:pt-1.5 md:short:text-[length:calc(17px*var(--after-scale))]"
    >
      {transition && (
        <>
          <span className="line-clamp-2">
            {t.after} {transition}
          </span>{' '}
        </>
      )}
      <span className={transition ? 'line-clamp-1' : 'line-clamp-3'}>
        {transition ? '→' : t.after} {following}
      </span>
    </p>
  )
}

/** The same text on the sheet, with all the room it needs */
export function WholeAfter({ step }: { step: LiveStepData }) {
  return (
    <p className="mt-[1.6em] max-w-[60ch] text-[length:var(--chart-size)] font-semibold leading-[1.35]">
      {t.after} {step.after}
    </p>
  )
}
