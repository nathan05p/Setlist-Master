'use client'

import { Metronome, Square, X } from 'lucide-react'
import { showToast } from '@/components/ui/feedback'
import { useProgramStore } from '@/data/useProgramStore'
import { useStageClick } from '@/features/live/useStageClick'
import { cn } from '@/lib/utils'
import { threadTexts as t } from './texts'

interface ProgramClickProps {
  programId: string
  metronome: { bpm: number; meter: string }
}

/** The metronome attached to the program in Instrumente: it plays from here, or is taken off. */
export function ProgramClick({ programId, metronome }: ProgramClickProps) {
  const { isPlaying, beat, toggle } = useStageClick({ ...metronome, sound: true })
  const save = (value: ProgramClickProps['metronome'] | null) =>
    useProgramStore.getState().updateProgram(programId, { metronome: value })

  return (
    <div className="inline-flex items-center rounded-full border border-[#DFDDD5] bg-[#F5F4F0]">
      <button
        type="button"
        aria-pressed={isPlaying}
        aria-label={t.programClick(metronome.bpm, metronome.meter)}
        onClick={toggle}
        className={cn(
          'inline-flex h-11 items-center gap-2 rounded-full pl-4 pr-3 text-[14px] font-bold tabular-nums transition-colors',
          isPlaying ? 'bg-[#354659] pr-4 text-[#FAF9F6]' : 'text-[#354659] hover:bg-[#ECE9E2]'
        )}
      >
        {isPlaying ? (
          <Square
            aria-hidden="true"
            className={cn('h-3 w-3 fill-current transition-transform duration-100', beat === 0 && 'scale-[1.35]')}
          />
        ) : (
          <Metronome aria-hidden="true" className="h-4 w-4" />
        )}
        {metronome.bpm}
        <span className={cn('font-medium', !isPlaying && 'text-[#5C5A54]')}>{metronome.meter}</span>
      </button>
      <button
        type="button"
        aria-label={t.removeClick}
        title={t.removeClick}
        onClick={() => {
          save(null)
          showToast(t.clickRemoved, { action: { label: t.undo, onClick: () => save(metronome) } })
        }}
        className="flex h-11 w-9 items-center justify-center rounded-full text-[#6C6961] transition-colors hover:text-[#1A1A18]"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  )
}
