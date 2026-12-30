'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, GalleryHorizontal, GalleryVertical } from 'lucide-react'
import type { Direction } from '@/lib/boardArrange'
import { programHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { stepTexts as t } from './texts'
import type { BoardStep } from './useBoardStep'

const WAYS: [Direction, string, string, typeof GalleryVertical][] = [
  ['vertical', t.vertical, t.verticalHint, GalleryVertical],
  ['horizontal', t.horizontal, t.horizontalHint, GalleryHorizontal],
]
const MAIN =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#FAF9F6] px-4 text-[15px] font-bold text-[#1F1F1D] transition-colors hover:bg-[#D9CCA8]'
const QUIET =
  'inline-flex h-12 items-center rounded-full px-2.5 text-[14px] font-bold text-[#C8C5BA] underline-offset-4 transition-colors hover:text-[#FAF9F6] hover:underline'

interface BoardStepControlsProps {
  programId: string
  step: BoardStep
  /** From Fir the board takes its place, so that Back still leads out of the program */
  isReplace?: boolean
}

/** On a dark ground: how the songs are laid on the board, and the button that takes them there. */
export function BoardStepControls({ programId, step, isReplace = false }: BoardStepControlsProps) {
  const router = useRouter()
  const { stage, direction, setDirection, isTurned, isReordered, place } = step
  const board = programHref(programId, 'tabla')

  const go = (what: 'all' | 'missing') => {
    place(what)
    if (isReplace) router.replace(board)
    else router.push(board)
  }
  const open = (label: string, className: string, hasArrow = false) => (
    <Link href={board} replace={isReplace} className={className}>
      {label}
      {hasArrow && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
    </Link>
  )
  const act = (label: string, what: 'all' | 'missing', className = MAIN) => (
    <button type="button" onClick={() => go(what)} className={className}>
      {label}
      {className === MAIN && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
    </button>
  )

  if (stage === 'empty') return <div className="flex">{open(t.openEmpty, cn(QUIET, '-ml-2.5'))}</div>

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-3">
      <fieldset className="min-w-0">
        <legend className="sr-only">{t.direction}</legend>
        <div className="flex rounded-full bg-white/10 p-0.5">
          {WAYS.map(([id, label, hint, Icon]) => (
            <label
              key={id}
              title={hint}
              className={cn(
                'relative flex h-11 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[14px] font-bold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#D9CCA8]',
                direction === id ? 'bg-[#D9CCA8] text-[#1F1F1D]' : 'text-[#C8C5BA] hover:text-[#FAF9F6]'
              )}
            >
              <input
                type="radio"
                name={`asezare-${programId}`}
                value={id}
                checked={direction === id}
                onChange={() => setDirection(id)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-1">
        {stage === 'new' && (
          <>
            {open(t.byHand, QUIET)}
            {act(t.place, 'all')}
          </>
        )}
        {stage !== 'new' && isTurned && (
          <>
            {open(t.asItIs, QUIET)}
            {act(t.turn, 'all')}
          </>
        )}
        {stage === 'partial' && !isTurned && (
          <>
            {open(t.asItIs, QUIET)}
            {act(t.add, 'missing')}
          </>
        )}
        {stage === 'placed' && !isTurned && (
          <>
            {isReordered && act(t.reorder, 'all', QUIET)}
            {open(t.openBoard, MAIN, true)}
          </>
        )}
      </div>
    </div>
  )
}
