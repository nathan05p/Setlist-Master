'use client'

import { Trash2 } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { deleteProgram } from '@/data/deleteProgram'
import { deleteSong } from '@/data/deleteSong'
import { exampleSongsOf } from '@/data/examples'
import type { Program } from '@/domain/model'
import { useCanvasStore } from '@/store/useCanvasStore'
import { homeTexts as t } from './texts'

interface DeleteProgramProps {
  program: Program
  onDeleted: () => void
}

export function DeleteProgram({ program, onDeleted }: DeleteProgramProps) {
  const { id, title } = program

  const ask = async () => {
    const exampleSongs = await exampleSongsOf(program)
    const onBoard = useCanvasStore.getState().layers.filter((l) => l.song_id === id).length
    confirmDelete({
      title: t.removeTitle(title),
      description: t.removeText(onBoard, exampleSongs),
      onConfirm: () => {
        deleteProgram(id)
        exampleSongs.forEach((song) => deleteSong(song.id))
        showToast(t.removed(title))
        onDeleted()
      },
    })
  }

  return (
    <button
      type="button"
      onClick={ask}
      aria-label={t.remove(title)}
      className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#6C6961] transition-colors hover:bg-[#F5E8E6] hover:text-[#8A3226]"
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </button>
  )
}
