import { useId, type RefObject } from 'react'
import { ChevronLeft, ChevronRight, ChevronsDown, Minus, Pause, Plus, SlidersHorizontal } from 'lucide-react'
import { transposeTo } from '@/data/songKey'
import { usePrefsStore } from '@/data/usePrefsStore'
import { keysFrom } from '@/domain/key'
import type { LiveStepData } from '@/domain/live'
import type { ProgramSong } from '@/domain/program'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { BAR_BUTTON } from './barButton'
import { LiveClick } from './LiveClick'
import { controlTexts as t } from './texts'

const LEVELS = ['notite', 'acorduri', 'foaie'] as const
const NOTATIONS = ['letters', 'nashville', 'solfege'] as const
const LIGHTS = ['dark', 'light'] as const
const SPEEDS = [0.5, 1, 1.8]
const SCALE = { min: 0.8, max: 2, step: 0.1 }

interface LiveControlsProps {
  programId: string
  step: LiveStepData
  isFirst: boolean
  isLast: boolean
  onStep: (by: 1 | -1) => void
  onScroll: () => void
  isPanelOpen: boolean
  onPanelToggle: () => void
  settingsRef: RefObject<HTMLButtonElement | null>
}

/** What is needed while playing stays in the bar; the rest is one press away, in the settings. */
export function LiveControls({
  programId,
  step,
  isFirst,
  isLast,
  onStep,
  onScroll,
  isPanelOpen,
  onPanelToggle,
  settingsRef,
}: LiveControlsProps) {
  const panelId = useId()
  const isScrolling = useWorkspaceStore((s) => s.liveAutoScroll)

  return (
    <div
      role="group"
      aria-label={t.controls}
      className="relative z-20 shrink-0 border-t border-[var(--line)] bg-[var(--raised)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
        <button
          type="button"
          aria-label={t.back}
          aria-disabled={isFirst}
          onClick={() => onStep(-1)}
          className={cn(BAR_BUTTON, 'w-[68px]')}
        >
          <ChevronLeft aria-hidden="true" className="h-8 w-8" />
        </button>

        <div className="hidden md:block">
          <LevelChoice />
        </div>
        <div className="hidden md:block">
          <SizeButtons />
        </div>
        <LiveClick key={step.itemId} step={step} />
        <button
          type="button"
          aria-label={t.scrollLong}
          aria-pressed={isScrolling}
          onClick={onScroll}
          className={cn(BAR_BUTTON, 'lg:px-4', isScrolling && 'bg-[var(--chosen)] text-[var(--on-chosen)]')}
        >
          {isScrolling ? (
            <Pause aria-hidden="true" className="h-5 w-5" />
          ) : (
            <ChevronsDown aria-hidden="true" className="h-5 w-5" />
          )}
          <span className="hidden lg:inline">{t.scroll}</span>
        </button>
        <button
          ref={settingsRef}
          type="button"
          aria-label={t.settings}
          aria-expanded={isPanelOpen}
          aria-controls={isPanelOpen ? panelId : undefined}
          onClick={onPanelToggle}
          className={cn(BAR_BUTTON, isPanelOpen && 'bg-[var(--hover)]')}
        >
          <SlidersHorizontal aria-hidden="true" className="h-5 w-5" />
        </button>

        <button
          type="button"
          aria-label={t.forward}
          aria-disabled={isLast}
          onClick={() => onStep(1)}
          className={cn(BAR_BUTTON, 'w-[68px]')}
        >
          <ChevronRight aria-hidden="true" className="h-8 w-8" />
        </button>
      </div>

      {isPanelOpen && (
        <div
          id={panelId}
          role="group"
          aria-label={t.settings}
          className="absolute bottom-full grid right-2 mb-3.5 max-h-[calc(100dvh-84px-env(safe-area-inset-bottom))] w-[calc(100%-16px)] max-w-[400px] gap-x-6 gap-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--raised)] p-4 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45)] md:right-[80px] md:short:max-w-[640px] md:short:grid-cols-2"
        >
          <Setting label={t.level} className="md:hidden">
            <LevelChoice isWide />
          </Setting>
          <Setting label={t.size} className="md:hidden">
            <SizeButtons />
          </Setting>
          {step.kind === 'song' && (
            <Setting label={t.key} className="md:hidden">
              <KeyButtons programId={programId} row={step.row} />
            </Setting>
          )}
          <Settings />
        </div>
      )}
    </div>
  )
}

function Settings() {
  const { format, clickSound, set } = usePrefsStore()
  const { liveTheme, setLiveTheme, liveScrollSpeed, setLiveScrollSpeed } = useWorkspaceStore()
  return (
    <>
      <Setting label={t.light}>
        <Choice
          label={t.light}
          options={LIGHTS.map((id) => ({ id, label: id === 'dark' ? t.dark : t.bright }))}
          value={liveTheme}
          onPick={setLiveTheme}
          isWide
        />
      </Setting>
      <Setting label={t.notation}>
        <Choice
          label={t.notation}
          options={NOTATIONS.map((id) => ({ id, label: t.notations[id] }))}
          value={format}
          onPick={(id) => set({ format: id })}
          isWide
        />
      </Setting>
      <Setting label={t.speed}>
        <Choice
          label={t.speed}
          options={SPEEDS.map((id) => ({ id, label: t.times(id) }))}
          value={liveScrollSpeed}
          onPick={setLiveScrollSpeed}
          isWide
        />
      </Setting>
      <button
        type="button"
        role="switch"
        aria-checked={clickSound}
        onClick={() => set({ clickSound: !clickSound })}
        className="-mx-2 flex min-h-[48px] w-[calc(100%+16px)] self-end items-center justify-between gap-4 rounded-xl px-2 text-left text-[15px] font-semibold transition-colors hover:bg-[var(--hover)]"
      >
        {t.clickSound}
        <span
          aria-hidden="true"
          className={cn(
            'flex h-7 w-12 shrink-0 items-center rounded-full border border-[var(--quiet)] p-[3px] transition-colors',
            clickSound && 'justify-end border-[var(--chosen)] bg-[var(--chosen)]'
          )}
        >
          <span className={cn('h-5 w-5 rounded-full', clickSound ? 'bg-[var(--on-chosen)]' : 'bg-[var(--quiet)]')} />
        </span>
      </button>
    </>
  )
}

/** The name is said by the group inside, so here it is only seen */
function Setting({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <p aria-hidden="true" className="mb-1.5 text-[14px] font-semibold text-[var(--quiet)]">
        {label}
      </p>
      {children}
    </div>
  )
}

interface ChoiceProps<T extends string | number> {
  label: string
  options: { id: T; label: string }[]
  value: T
  onPick: (id: T) => void
  isWide?: boolean
}

function Choice<T extends string | number>({ label, options, value, onPick, isWide = false }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-[var(--well)] p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onPick(option.id)}
          className={cn(
            'min-h-[44px] min-w-[44px] whitespace-nowrap rounded-lg px-3 text-[15px] font-bold leading-tight transition-colors',
            isWide && 'flex-auto px-1.5',
            value === option.id ? 'bg-[var(--chosen)] text-[var(--on-chosen)]' : 'hover:bg-[var(--hover)]'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function LevelChoice({ isWide }: { isWide?: boolean }) {
  const level = usePrefsStore((s) => s.liveLevel)
  return (
    <Choice
      label={t.level}
      options={LEVELS.map((id) => ({ id, label: t.levels[id] }))}
      value={level}
      onPick={(id) => usePrefsStore.getState().set({ liveLevel: id })}
      isWide={isWide}
    />
  )
}

function SizeButtons() {
  const scale = usePrefsStore((s) => s.liveFontScale)
  const change = (by: number) => {
    // Tenths, without the leftovers of adding them
    const next = Math.round((scale + by) * 10) / 10
    if (next >= SCALE.min && next <= SCALE.max) usePrefsStore.getState().set({ liveFontScale: next })
  }
  return (
    <div role="group" aria-label={t.size} className="flex items-center">
      <button
        type="button"
        aria-disabled={scale <= SCALE.min}
        onClick={() => change(-SCALE.step)}
        className={cn(BAR_BUTTON, 'text-[16px]')}
      >
        A−<span className="sr-only"> {t.smaller}</span>
      </button>
      <button
        type="button"
        aria-disabled={scale >= SCALE.max}
        onClick={() => change(SCALE.step)}
        className={cn(BAR_BUTTON, 'text-[21px]')}
      >
        A+<span className="sr-only"> {t.larger}</span>
      </button>
    </div>
  )
}

/** On a phone; elsewhere the key is moved beside its name, at the top */
function KeyButtons({ programId, row: { item, song, key } }: { programId: string; row: ProgramSong }) {
  if (!keysFrom(song.original_key).length) return <p className="text-[15px] font-semibold">{t.keyNeedsSong}</p>
  const move = (by: number) => transposeTo({ songId: song.id, programId, itemId: item.id }, item.transpose + by)
  return (
    <div role="group" aria-label={t.key} className="flex items-center">
      <button type="button" aria-label={t.down} onClick={() => move(-1)} className={BAR_BUTTON}>
        <Minus aria-hidden="true" className="h-5 w-5" />
      </button>
      <span className="min-w-[2.4em] text-center text-[24px] font-extrabold text-[var(--chart-chord)]">{key}</span>
      <button type="button" aria-label={t.up} onClick={() => move(1)} className={BAR_BUTTON}>
        <Plus aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  )
}
