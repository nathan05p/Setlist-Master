'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Link2, Minus, Play, Plus, SlidersHorizontal, Square } from 'lucide-react'
import { showToast } from '@/components/ui/feedback'
import { useProgramStore } from '@/data/useProgramStore'
import { BPM_MAX, BPM_MIN, bpmOfTaps, isPlayable } from '@/domain/tempo'
import { useStageClick } from '@/features/live/useStageClick'
import { programHref } from '@/features/shell/routes'
import { TIME_SIGNATURE_PRESETS } from '@/lib/click/beatPlan'
import { applySongClick, parseMeter } from '@/lib/click/songClick'
import { cn } from '@/lib/utils'
import { useClickStore } from '@/store/useClickStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { ProgramPicker } from './ProgramPicker'
import { toolsTexts as t } from './texts'

const ROUND = 'flex h-12 w-12 items-center justify-center rounded-full bg-[#33332F] text-[#FAF9F6] transition-colors hover:bg-[#46463F]'

/** The click, on its own; its tempo and meter are the ones of the click generator. */
export function MetronomeTool() {
  const router = useRouter()
  const { bpm, numerator, denominator } = useClickStore((s) => s.config)
  const meter = `${numerator}/${denominator}`
  const { isPlaying, beat, toggle } = useStageClick({ bpm, meter, sound: true })
  const taps = useRef<number[]>([])
  const { accents } = parseMeter(meter)

  const setBpm = (next: number) => {
    if (isPlayable(next)) applySongClick({ bpm: next })
  }
  const tap = () => {
    const now = performance.now()
    const last = taps.current.at(-1)
    // After a pause a new tempo begins
    taps.current = last && now - last < 2000 ? [...taps.current.slice(-7), now] : [now]
    const heard = bpmOfTaps(taps.current)
    if (heard) setBpm(heard)
  }

  return (
    <section aria-label={t.metronome} className="flex flex-col rounded-[24px] bg-[#1F1F1D] p-5 text-[#FAF9F6] sm:p-6">
      <h2 className="text-[17px] font-extrabold">{t.metronome}</h2>

      <div className="mt-5 flex items-center justify-between gap-2">
        <button type="button" aria-label={t.slower} onClick={() => setBpm(bpm - 1)} className={ROUND}>
          <Minus aria-hidden="true" className="h-5 w-5" />
        </button>
        <p className="text-center">
          <span className="block text-[72px] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{bpm}</span>
          <span className="mt-1 block text-[14px] text-[#C8C5BA]">BPM</span>
        </p>
        <button type="button" aria-label={t.faster} onClick={() => setBpm(bpm + 1)} className={ROUND}>
          <Plus aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      <div aria-hidden="true" className="mt-5 flex h-6 items-center justify-center gap-2">
        {accents.map((accent, i) => (
          <span
            key={i}
            className={cn(
              'rounded-full transition-[transform,background-color] duration-150 motion-reduce:transition-none',
              accent === 3 ? 'h-4 w-4' : 'h-3 w-3',
              i === beat ? 'scale-125 bg-[#D9CCA8]' : 'bg-[#4A4944]'
            )}
          />
        ))}
      </div>

      <input
        type="range"
        aria-label={t.tempo}
        min={BPM_MIN}
        max={Math.min(BPM_MAX, 240)}
        value={bpm}
        onChange={(e) => setBpm(Number(e.target.value))}
        className="mt-3 h-11 w-full cursor-pointer accent-[#D9CCA8]"
      />

      <div role="group" aria-label={t.meter} className="mt-1 flex flex-wrap justify-center gap-1">
        {TIME_SIGNATURE_PRESETS.map(({ label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={meter === label}
            onClick={() => {
              useClickStore.getState().updateConfig(parseMeter(label))
            }}
            className={cn(
              'h-11 min-w-11 rounded-full px-2.5 text-[14px] font-bold tabular-nums transition-colors',
              meter === label ? 'bg-[#FAF9F6] text-[#1F1F1D]' : 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={isPlaying}
          onClick={toggle}
          className={cn(
            'inline-flex h-[52px] items-center justify-center gap-2 rounded-full text-[15px] font-bold transition-colors',
            isPlaying ? 'bg-[#D9CCA8] text-[#1F1F1D]' : 'bg-[#FAF9F6] text-[#1F1F1D] hover:bg-[#D9CCA8]'
          )}
        >
          {isPlaying ? <Square aria-hidden="true" className="h-3.5 w-3.5 fill-current" /> : <Play aria-hidden="true" className="h-4 w-4 fill-current" />}
          {isPlaying ? t.stop : t.start}
        </button>
        <button type="button" title={t.tapHint} onPointerDown={tap} onClick={(e) => e.detail === 0 && tap()} className="h-[52px] rounded-full bg-[#33332F] text-[15px] font-bold transition-[background-color,transform] hover:bg-[#46463F] active:scale-[0.97] motion-reduce:transition-none">
          {t.tap}
        </button>
      </div>

      <div className="mt-auto space-y-1 pt-5">
        <ProgramPicker
          label={t.attach}
          icon={<Link2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[#D9CCA8]" />}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
          onPick={(program) => {
            useProgramStore.getState().updateProgram(program.id, { metronome: { bpm, meter } })
            showToast(t.attached(program.title), {
              action: { label: t.open, onClick: () => router.push(programHref(program.id, 'intrare')) },
            })
          }}
        />
        <button
          type="button"
          onClick={() => useWorkspaceStore.getState().setClickModalOpen(true)}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-bold transition-colors hover:bg-white/10"
        >
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8BA5BE]" />
          {t.sounds}
        </button>
      </div>
    </section>
  )
}
