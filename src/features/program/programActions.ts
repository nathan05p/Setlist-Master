import { isToastShown, dismissToast, showToast } from '@/components/ui/feedback'
import { useProgramStore, type ProgramChange } from '@/data/useProgramStore'
import type { ProgramItem } from '@/domain/model'
import { planningCenterTexts } from '@/features/planning-center/texts'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { threadTexts as t } from './texts'

const store = () => useProgramStore.getState()

const songTitle = (songId: string) => useLibraryStore.getState().songs.find((s) => s.id === songId)?.title ?? ''
const titleOf = (item: ProgramItem) => (item.kind === 'moment' ? item.title : songTitle(item.songId))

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
const focusRow = (itemId?: string) =>
  requestAnimationFrame(() => {
    const row = itemId ? `[data-row="${CSS.escape(itemId)}"]` : '[data-row]'
    document.querySelector<HTMLElement>(`${row} [data-open-row]`)?.focus()
  })

function textOf(programId: string, change: ProgramChange): string {
  if (change.kind === 'add') return planningCenterTexts.added(change.rows.map((r) => titleOf(r.item)))
  if (change.kind === 'key') return planningCenterTexts.keyCorrected(songTitle(change.songId), change.to)
  const title = titleOf(change.item)
  return change.kind === 'remove'
    ? t.takenOut(title, isDrawn(programId, change.item))
    : t.moved(title, change.to > change.from)
}

function textOfUndo(change: ProgramChange): string {
  if (change.kind === 'add') return planningCenterTexts.addedBack(change.rows.map((r) => titleOf(r.item)))
  if (change.kind === 'key') return planningCenterTexts.keyPutBack(songTitle(change.songId), change.from)
  return t.putBack(titleOf(change.item))
}

/** Says what was done, with a way back for as long as there is one. */
function announce(programId: string, change: ProgramChange) {
  const toast = showToast(textOf(programId, change), {
    action: {
      label: t.undo,
      onClick: () => {
        if (store().undo(programId, change.id)) focusRow('item' in change ? change.item.id : undefined)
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

/** Says what was just done to the program elsewhere than in this file */
export function announceLast(programId: string) {
  const change = store().lastChange(programId)
  if (change) announce(programId, change)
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
      showToast(textOfUndo(change))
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
