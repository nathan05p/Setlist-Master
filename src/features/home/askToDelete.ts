import { confirmDelete, showToast } from '@/components/ui/feedback'
import { deleteProgram } from '@/data/deleteProgram'
import { deleteSong } from '@/data/deleteSong'
import { exampleSongsOf } from '@/data/examples'
import type { Program } from '@/domain/model'
import { useCanvasStore } from '@/store/useCanvasStore'
import { homeTexts as t } from './texts'

/** Deletes a program with its board, after saying what goes with it. */
export async function askToDelete(program: Program, onDeleted: () => void) {
  const { id, title } = program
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
