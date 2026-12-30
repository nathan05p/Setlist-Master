'use client'

import { useState } from 'react'
import { PanelTop } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Program } from '@/domain/model'
import { ArrangePreview } from './ArrangePreview'
import { BoardStepControls } from './BoardStepControls'
import { stepTexts as t } from './texts'
import { useBoardStep } from './useBoardStep'

/** At the end of Fir: the next step, for as long as there are songs that are not on the board. */
export function ToBoard({ program }: { program: Program }) {
  const step = useBoardStep(program)
  const [isOpen, setIsOpen] = useState(false)
  if (step.stage !== 'new' && step.stage !== 'partial') return null

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="ml-auto inline-flex h-12 items-center gap-2 rounded-full bg-[#354659] px-4 text-[15px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#28384A] sm:px-5"
      >
        <PanelTop aria-hidden="true" className="h-4 w-4 max-sm:hidden" />
        <span className="sm:hidden">{t.toBoardShort}</span>
        <span className="max-sm:hidden">{step.stage === 'new' ? t.toBoard : t.newSongs(step.missingCount)}</span>
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-[600px] gap-5 overflow-y-auto border-0 bg-[#262624] text-[#FAF9F6]"
          closeButtonClassName="right-3 top-3 size-11 rounded-xl text-[#FAF9F6] hover:bg-white/10 hover:text-[#FAF9F6]"
        >
          <DialogHeader>
            <DialogTitle className="pr-10 text-[22px] font-extrabold leading-tight tracking-[-0.02em]">{t.newTitle}</DialogTitle>
            <DialogDescription className="text-[15px] leading-relaxed text-[#C8C5BA]">{t.newHint}</DialogDescription>
          </DialogHeader>
          <div className="relative h-[230px] overflow-hidden rounded-[14px]">
            <ArrangePreview rows={step.rows} direction={step.direction} />
          </div>
          <BoardStepControls programId={program.id} step={step} isReplace />
        </DialogContent>
      </Dialog>
    </>
  )
}
