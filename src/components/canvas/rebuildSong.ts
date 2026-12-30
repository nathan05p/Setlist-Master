import { useProgramStore } from '@/data/useProgramStore'
import { songsForProgram } from '@/domain/program'
import { confirmChange, showToast } from '@/components/ui/feedback'
import { changeOnPages, isOnPages, layFree } from '@/lib/boardPages'
import { rebuildBoardSong } from '@/lib/boardUpdate'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'

interface RebuildRequest {
  programId: string
  boardId: string
  /** The rows to draw again; the same song can be there in two keys */
  itemIds: string[]
  title: string
  confirmLabel: string
}

/** Draws a song again from its chart, after the user agrees to lose the edits made on the board. */
export function askToRebuild({ programId, boardId, itemIds, title, confirmLabel }: RebuildRequest) {
  confirmChange({
    title: `${confirmLabel} „${title}”?`,
    description:
      'Modificările făcute direct pe tablă la această piesă se înlocuiesc. Desenele și notițele tale rămân.',
    confirmLabel,
    onConfirm: () => {
      const program = useProgramStore.getState().programs.find((p) => p.id === programId)
      const { songs } = useLibraryStore.getState()
      const rows = program ? songsForProgram(program, songs) : []
      const { layers, replaceLayers } = useCanvasStore.getState()
      const onBoard = layers.filter((l) => l.song_id === boardId)
      const free = layFree(onBoard, songs)
      const parts = rows
        .filter((r) => itemIds.includes(r.item.id))
        .flatMap((row) => rebuildBoardSong(free, row, songs, boardId, rows) ?? [])
      if (!parts.length) {
        showToast('Piesa nu mai este pe tablă sau nu are încă versuri și acorduri.', { tone: 'error' })
        return
      }

      const change = { removeIds: parts.flatMap((p) => p.removeIds), add: parts.flatMap((p) => p.add) }
      const { removeIds, add } = isOnPages(onBoard) ? changeOnPages(onBoard, change, rows, songs) : change
      replaceLayers(removeIds, add)
      const lastStep = () => useCanvasStore.getState().history[boardId]?.past.at(-1)
      const step = lastStep()
      showToast(`„${title}” este la zi pe tablă.`, {
        action: {
          label: 'Anulează',
          onClick: () => {
            // Undo takes back the last edit, which may be a newer one by now
            if (lastStep() === step) useCanvasStore.getState().undo(boardId)
            else
              showToast('Ai modificat tabla între timp. Folosește Undo ca să mergi pas cu pas înapoi.', {
                tone: 'error',
              })
          },
        },
      })
    },
  })
}
