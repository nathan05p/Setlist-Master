import { Metronome } from 'lucide-react'
import { usePrefsStore } from '@/data/usePrefsStore'
import type { LiveStepData } from '@/domain/live'
import { parseBpm } from '@/domain/tempo'
import { parseMeter } from '@/lib/click/songClick'
import { cn } from '@/lib/utils'
import { BAR_BUTTON } from './barButton'
import { controlTexts as t } from './texts'
import { useStageClick } from './useStageClick'

/** The click of the step on screen. On its own, because it is drawn again on every beat; needs a key for each step. */
export function LiveClick({ step }: { step: LiveStepData }) {
  const row = step.kind === 'song' ? step.row : null
  const bpm = row?.bpm ?? null
  const meter = row?.meter ?? '4/4'
  const sound = usePrefsStore((s) => s.clickSound)
  const { isPlaying, beat, toggle } = useStageClick({ bpm, meter, sound })
  const canPlay = bpm !== null && !!parseBpm(String(bpm))

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isPlaying}
        aria-disabled={!canPlay}
        aria-label={canPlay ? t.click : row ? t.clickNeedsBpm : t.clickInMoment}
        className={cn(BAR_BUTTON, 'lg:px-4', isPlaying && 'bg-[var(--chosen)] text-[var(--on-chosen)]')}
      >
        <Metronome aria-hidden="true" className="h-5 w-5" />
        <span className="hidden lg:inline">{t.click}</span>
      </button>
      {isPlaying && (
        // As wide as the stage, to be seen without looking at it
        <span aria-hidden="true" data-testid="live-beats" className="pointer-events-none absolute inset-x-0 bottom-full flex h-2.5 gap-1 bg-[var(--stage)]">
          {parseMeter(meter).accents.map((accent, i) => (
            <span
              key={i}
              className={cn(
                'flex-1',
                accent === 3 ? 'bg-[var(--ink)]' : 'bg-[var(--chart-chord)]',
                i !== beat && 'opacity-20'
              )}
            />
          ))}
        </span>
      )}
    </>
  )
}
