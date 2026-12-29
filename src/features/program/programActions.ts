import { isToastShown, dismissToast, showToast } from '@/components/ui/feedback'
import { useProgramStore, type RowChange } from '@/data/useProgramStore'
import type { ProgramItem } from '@/domain/model'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { threadTexts as t } from './texts'

const store = () => useProgramStore.getState()

const titleOf = (item: ProgramItem) =>
  item.kind === 'moment'
    ? item.title
    : (useLibraryStore.getState().songs.find((s) => s.id === item.songId)?.title ?? '')

/** Taking a row out leaves its drawings where they are, as on the board */
const isDrawn = (programId: string, item: ProgramItem) =>
  item.kind === 'song' &&
  useCanvasStore
    .getState()
    .layers.some(
      (l) =>
        l.song_id === programId &&
        (l.programItemId ? l.programItemId === item.id : l.songRef === item.songId)
    )

/** The pressed button goes away with its message. On the board there is no such row. */
const focusRow = (itemId: string) =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(`[data-row="${CSS.escape(itemId)}"] [data-open-row]`)?.focus()
  )

/** Says what was done, with a way back for as long as there is one. */
function announce(programId: string, change: RowChange) {
  const title = titleOf(change.item)
  const text =
    change.kind === 'remove'
      ? t.takenOut(title, isDrawn(programId, change.item))
      : t.moved(title, change.to > change.from)
  const toast = showToast(text, {
    action: {
      label: t.undo,
      onClick: () => {
        if (store().undo(programId, change.id)) focusRow(change.item.id)
        else showToast(t.cannotUndo, { tone: 'error' })
      },
    },
  })

  const check = () => {
    if (isToastShown(toast) && store().canUndo(programId, change.id)) return
    stop.forEach((unsubscribe) => unsubscribe())
    if (isToastShown(toast)) dismissToast()
  }
  const stop = [useProgramStore.subscribe(check), useLibraryStore.subscribe(check)]
}

export function removeRow(programId: string, itemId: string) {
  const change = store().removeItem(programId, itemId)
  if (change) announce(programId, change)
}

/** Moves a row to the place where another one is */
export function moveRow(programId: string, itemId: string, toItemId: string) {
  const items = store().programs.find((p) => p.id === programId)?.items ?? []
  const placeOf = (id: string) => items.findIndex((i) => i.id === id)
  const change = store().moveItem(programId, placeOf(itemId), placeOf(toItemId))
  if (change) announce(programId, change)
}

/** Ctrl+Z: the last change that can still be taken back */
export function undoLast(programId: string) {
  for (let change; (change = store().lastChange(programId)); ) {
    if (store().undo(programId)) {
      showToast(t.putBack(titleOf(change.item)))
      return
    }
  }
}

export function redoLast(programId: string) {
  while (store().lastChange(programId, 'redo')) {
    if (store().redo(programId)) {
      announce(programId, store().lastChange(programId)!)
      return
    }
  }
}
