'use client'

import { Trash2 } from 'lucide-react'
import type { Program } from '@/domain/model'
import { askToDelete } from './askToDelete'
import { homeTexts as t } from './texts'

interface DeleteProgramProps {
  program: Program
  onDeleted: () => void
}

export function DeleteProgram({ program, onDeleted }: DeleteProgramProps) {
  return (
    <button
      type="button"
      onClick={() => askToDelete(program, onDeleted)}
      aria-label={t.remove(program.title)}
      className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#6C6961] transition-colors hover:bg-[#F5E8E6] hover:text-[#8A3226]"
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </button>
  )
}
