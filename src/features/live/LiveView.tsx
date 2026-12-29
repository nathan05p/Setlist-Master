'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { dismissSuccess, showToast } from '@/components/ui/feedback'
import { dropPlace, heldPlace, holdPlace } from '@/data/livePlace'
import { usePrefsStore } from '@/data/usePrefsStore'
import { minutesOf } from '@/domain/duration'
import { liveSteps, placeIn, type LivePlace, type LiveStepData } from '@/domain/live'
import type { Program } from '@/domain/model'
import { prefersReducedMotion } from '@/features/program/motion'
import { afterWindowEntry, useBackToClose } from '@/hooks/use-back-to-close'
import { useWakeLock } from '@/hooks/use-wake-lock'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { LiveControls } from './LiveControls'
import { LiveStep } from './LiveStep'
import { controlTexts, liveTexts as t } from './texts'
import { useAutoScroll } from './useAutoScroll'
import { useLiveKeys } from './useLiveKeys'
import { useLiveTouch } from './useLiveTouch'

/** Brass is for notes, slate for chords and for what is chosen, as everywhere in the app */
const COLORS = {
  dark: {
    '--stage': '#161615',
    '--raised': '#232321',
    '--well': '#161615',
    '--line': '#3A3A36',
    '--ink': '#F2F1EC',
    '--quiet': '#B5B2A8',
    '--note': '#D9CCA8',
    '--chosen': '#8BA5BE',
    '--on-chosen': '#161615',
    '--hover': 'rgba(255,255,255,0.1)',
    '--chart-chord': '#A9C1D8',
    '--chart-quiet': '#B5B2A8',
  },
  light: {
    '--stage': '#F5F4F0',
    '--raised': '#FAF9F6',
    '--well': '#ECE9E2',
    '--line': '#DFDDD5',
    '--ink': '#1A1A18',
    '--quiet': '#5C5A54',
    '--note': '#6E5A28',
    '--chosen': '#354659',
    '--on-chosen': '#FAF9F6',
    '--hover': '#E6E3DB',
    '--chart-chord': '#354659',
    '--chart-quiet': '#5C5A54',
  },
}

/** A smooth scroll is over by then; until then the next one starts from where this one is going */
const SCROLL_TIME = 500

interface LiveViewProps {
  program: Program
  onExit: () => void
}

/** The program as it is read while playing: one song or moment on the screen, the next one ready. */
export function LiveView({ program, onExit }: LiveViewProps) {
  const songs = useLibraryStore((s) => s.songs)
  const theme = useWorkspaceStore((s) => s.liveTheme)
  const scale = usePrefsStore((s) => s.liveFontScale)
  const { steps, songCount } = useMemo(() => liveSteps(program, songs), [program, songs])
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const settingsRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)

  const [place, setPlace] = useState<LivePlace | null>(() => heldPlace(program.id))
  const index = placeIn(steps, place)
  const step = steps[index] as LiveStepData | undefined
  // Another window moved the row or took it out: from now on this is the place
  if (step && (place?.itemId !== step.itemId || place.index !== index)) {
    setPlace({ itemId: step.itemId, index })
  }

  const programId = program.id
  useEffect(() => {
    if (place) holdPlace(programId, place)
  }, [programId, place])
  // Opened again, it starts at the first step; a reload does not come through here
  useEffect(() => () => dropPlace(programId), [programId])

  useWakeLock(true)
  useEffect(dismissSuccess, [])
  useAutoScroll(sheetRef)

  const goBy = useCallback(
    (by: 1 | -1) => {
      const target = steps[index + by]
      if (!target) return
      useWorkspaceStore.getState().setLiveAutoScroll(false)
      setPlace({ itemId: target.itemId, index: index + by })
    },
    [steps, index]
  )
  const lastScroll = useRef<{ sheet: HTMLElement; to: number; at: number } | null>(null)
  const scrollBy = useCallback((by: 1 | -1) => {
    const sheet = sheetRef.current
    if (!sheet) return
    // A smooth movement would be stopped at once by the one that never ends
    const isPlain = prefersReducedMotion() || useWorkspaceStore.getState().liveAutoScroll
    const now = performance.now()
    const last = lastScroll.current
    const isMoving = !isPlain && last?.sheet === sheet && now - last.at < SCROLL_TIME
    const end = sheet.scrollHeight - sheet.clientHeight
    const to = Math.min(end, Math.max(0, (isMoving ? last.to : sheet.scrollTop) + (by * sheet.clientHeight) / 2))
    lastScroll.current = { sheet, to, at: now }
    sheet.scrollTo({ top: to, behavior: isPlain ? 'instant' : 'smooth' })
  }, [])

  const closePanel = useCallback(() => {
    setIsPanelOpen(false)
    settingsRef.current?.focus()
  }, [])
  // On a phone the settings cover most of the stage, like a window, so Back closes them first
  useBackToClose(isPanelOpen, () => {
    closePanel()
    return true
  })
  const leave = () => {
    setIsPanelOpen(false)
    afterWindowEntry(onExit)
  }
  const escape = () => (isPanelOpen ? closePanel() : leave())
  useLiveKeys({ onStep: goBy, onScroll: scrollBy, onEscape: escape })
  const { touchAction, handlers } = useLiveTouch(goBy)

  const toggleScroll = () => {
    const { liveAutoScroll, setLiveAutoScroll } = useWorkspaceStore.getState()
    const sheet = sheetRef.current
    const left = sheet ? sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop : 0
    if (liveAutoScroll || left > 1) setLiveAutoScroll(!liveAutoScroll)
    else showToast(sheet?.scrollTop ? controlTexts.scrollEnded : controlTexts.scrollFits)
  }

  const variables: Record<string, string | number> = {
    ...COLORS[theme],
    '--live-scale': scale,
    // The line under the sheet is read while playing too, but it takes room from the chords
    '--after-scale': Math.min(1.4, Math.max(1, scale)),
    '--touch': touchAction,
  }

  // The step asked for is shown first; the ones beside it are laid out right after
  const settled = useDeferredValue(index)

  return (
    <div
      data-testid="live"
      data-theme={theme}
      style={variables}
      className="relative flex h-full select-none flex-col overflow-hidden bg-[var(--stage)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-[var(--ink)] [word-spacing:0.08em] [--chart-size:calc(20px*var(--live-scale))] [color-scheme:light] data-[theme=dark]:[color-scheme:dark] md:[--chart-size:calc(28px*var(--live-scale))] md:short:[--chart-size:calc(22px*var(--live-scale))]"
    >
      <main className="relative min-h-0 flex-1 [touch-action:var(--touch)]" {...handlers}>
        {steps.map(
          (s, i) =>
            (i === index || Math.abs(i - settled) <= 1) && (
              <LiveStep
                key={s.itemId}
                programId={programId}
                step={s}
                songCount={songCount}
                isCurrent={i === index}
                sheetRef={sheetRef}
              />
            )
        )}
        {!step && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <h1 className="text-[24px] font-extrabold">{t.emptyTitle}</h1>
            <p className="mt-2 text-[17px] text-[var(--quiet)]">{t.emptyHint}</p>
          </div>
        )}
        <p role="status" className="sr-only">
          {step && said(step, songCount, index + 1, steps.length)}
        </p>
        {isPanelOpen && (
          // A tap beside the settings closes them, and does nothing else
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setIsPanelOpen(false)}
          />
        )}
      </main>
      <button
        type="button"
        aria-label={t.leave}
        onClick={leave}
        className="absolute right-[max(8px,env(safe-area-inset-right))] top-[calc(4px+env(safe-area-inset-top))] z-10 flex h-12 w-12 items-center justify-center rounded-xl transition-colors hover:bg-[var(--hover)] md:right-[calc(20px+env(safe-area-inset-right))] md:top-[calc(14px+env(safe-area-inset-top))] md:short:top-[calc(6px+env(safe-area-inset-top))]"
      >
        <X aria-hidden="true" className="h-6 w-6" />
      </button>
      {step && (
        <LiveControls
          programId={programId}
          step={step}
          isFirst={index === 0}
          isLast={index === steps.length - 1}
          onStep={goBy}
          onScroll={toggleScroll}
          isPanelOpen={isPanelOpen}
          onPanelToggle={() => setIsPanelOpen((isOpen) => !isOpen)}
          settingsRef={settingsRef}
        />
      )}
    </div>
  )
}

function said(step: LiveStepData, songCount: number, place: number, count: number): string {
  if (step.kind === 'song') return t.songNow(step.order, songCount, step.row.song.title, step.row.key)
  const { title, durationSec } = step.item
  return t.momentNow(place, count, title, durationSec === null ? null : minutesOf(durationSec))
}
