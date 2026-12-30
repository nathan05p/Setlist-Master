'use client'

import { useState } from 'react'
import { Popover } from '@base-ui/react/popover'
import { useProgramStore } from '@/data/useProgramStore'
import type { Program } from '@/domain/model'
import { groupPrograms, toLocalDate } from '@/domain/program'
import { subtitleOf } from '@/features/home/programFacts'
import { toolsTexts as t } from './texts'

interface ProgramPickerProps {
  label: string
  icon: React.ReactNode
  className: string
  onPick: (program: Program) => void
}

/** A button that asks for which program: the next one first, then the others by their day. */
export function ProgramPicker({ label, icon, className, onPick }: ProgramPickerProps) {
  const programs = useProgramStore((s) => s.programs)
  const [isOpen, setIsOpen] = useState(false)
  const today = toLocalDate(new Date())
  const { next, upcoming, undated, past } = groupPrograms(programs, today)
  const inOrder = [...(next ? [next] : []), ...upcoming, ...undated, ...past]

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger className={className}>
        {icon}
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} collisionPadding={12} className="z-50">
          <Popover.Popup className="max-h-[min(360px,60dvh)] w-[300px] max-w-[calc(100vw-24px)] origin-[var(--transform-origin)] overflow-y-auto rounded-2xl border border-[#DFDDD5] bg-[#FAF9F6] p-1.5 text-[#1A1A18] shadow-apple-card outline-none transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            {inOrder.length === 0 && <p className="px-3 py-3 text-[14px] text-[#5C5A54]">{t.noPrograms}</p>}
            {inOrder.map((program) => (
              <button
                key={program.id}
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  onPick(program)
                }}
                className="block min-h-11 w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#ECE9E2]"
              >
                <span className="block text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{program.title}</span>
                {subtitleOf(program, today) && (
                  <span className="block text-[13px] text-[#5C5A54]">{subtitleOf(program, today)}</span>
                )}
              </button>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
