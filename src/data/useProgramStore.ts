import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MomentItem, Program, ProgramItem, SongItem } from '@/domain/model'
import { moveItem } from '@/domain/program'
import { createSafeStorage, isRaw, type SavedValue } from '@/lib/safeStorage'
import { PROGRAMS_KEY } from '@/lib/storageKeys'
import { useLibraryStore } from '@/store/useLibraryStore'

/** The version `persist` gives the stores that declare none */
export const DATA_VERSION = 0

export const isSavedPrograms = ({ state, version }: SavedValue): boolean =>
  version === DATA_VERSION &&
  Array.isArray(state.programs) &&
  state.programs.every((p) => isRaw(p) && typeof p.id === 'string' && Array.isArray(p.items))

export const newId = () => Math.random().toString(36).substring(2, 15)

type ProgramPatch = Partial<
  Pick<Program, 'title' | 'date' | 'details' | 'source' | 'lastView' | 'lastOpenedAt'>
>
type ItemPatch = Partial<Omit<SongItem, 'id' | 'kind'>> | Partial<Omit<MomentItem, 'id' | 'kind'>>

interface ProgramStore {
  programs: Program[]

  createProgram: (input: {
    title: string
    date?: string | null
    details?: string
    items?: ProgramItem[]
    source?: Program['source']
  }) => string
  updateProgram: (id: string, patch: ProgramPatch) => void
  removeProgram: (id: string) => void
  /** Returns the id of the new row, as `addMoment` does */
  addSong: (programId: string, songId: string, transpose: number) => string
  addMoment: (programId: string, title: string, durationSec: number | null) => string
  addItems: (programId: string, items: ProgramItem[]) => void
  updateItem: (programId: string, itemId: string, patch: ItemPatch) => void
  removeItem: (programId: string, itemId: string) => void
  moveItem: (programId: string, from: number, to: number) => void
  removeSongEverywhere: (songId: string) => void
  /** Takes back the last removal or move of a row; false when there is none or it no longer applies */
  undo: (programId: string) => boolean
}

type Change =
  | { kind: 'remove'; item: ProgramItem; index: number }
  | { kind: 'move'; itemId: string; from: number }

/** Returns the same list when the change no longer applies */
function takeBack(items: ProgramItem[], change: Change): ProgramItem[] {
  if (change.kind === 'move') {
    const now = items.findIndex((i) => i.id === change.itemId)
    return moveItem(items, now, Math.min(change.from, items.length - 1))
  }
  const { item } = change
  if (items.some((i) => i.id === item.id)) return items
  // Without its song the row could not be shown
  if (item.kind === 'song' && !useLibraryStore.getState().songs.some((s) => s.id === item.songId)) return items
  const next = [...items]
  next.splice(change.index, 0, item)
  return next
}

/** Same lists stay the same objects, so that only an edited program gets a new `updatedAt` */
const editItems = (
  programs: Program[],
  concerns: (p: Program) => boolean,
  edit: (items: ProgramItem[]) => ProgramItem[]
): Program[] =>
  programs.map((p) => {
    if (!concerns(p)) return p
    const items = edit(p.items)
    return items === p.items ? p : { ...p, items, updatedAt: new Date().toISOString() }
  })

export const useProgramStore = create<ProgramStore>()(
  persist(
    (set, get) => {
      // Last change at the end. Not saved: a new session has nothing to take back
      const changes = new Map<string, Change[]>()
      const remember = (programId: string, change: Change) =>
        changes.set(programId, [...(changes.get(programId) ?? []), change])

      const itemsOf = (programId: string) => get().programs.find((p) => p.id === programId)?.items ?? []
      const edit = (programId: string, change: (items: ProgramItem[]) => ProgramItem[]) =>
        set((state) => ({ programs: editItems(state.programs, (p) => p.id === programId, change) }))
      const append = (programId: string, added: ProgramItem[]) =>
        edit(programId, (items) => (added.length ? [...items, ...added] : items))

      return {
        programs: [],

        createProgram: ({ title, date = null, details = '', items = [], source = null }) => {
          const id = newId()
          const now = new Date().toISOString()
          const program: Program = {
            id,
            title,
            date,
            details,
            items,
            source,
            lastView: 'fir',
            createdAt: now,
            updatedAt: now,
            lastOpenedAt: null,
          }
          set((state) => ({ programs: [...state.programs, program] }))
          return id
        },

        updateProgram: (id, patch) => {
          const isEdit = Object.keys(patch).some((k) => k !== 'lastView' && k !== 'lastOpenedAt')
          set((state) => ({
            programs: state.programs.map((p) =>
              p.id === id
                ? { ...p, ...patch, ...(isEdit && { updatedAt: new Date().toISOString() }) }
                : p
            ),
          }))
        },

        removeProgram: (id) => {
          changes.delete(id)
          set((state) => ({ programs: state.programs.filter((p) => p.id !== id) }))
        },

        addSong: (programId, songId, transpose) => {
          const id = newId()
          append(programId, [
            { id, kind: 'song', songId, transpose, bpm: null, note: '', transitionAfter: '' },
          ])
          return id
        },

        addMoment: (programId, title, durationSec) => {
          const id = newId()
          append(programId, [
            { id, kind: 'moment', title, durationSec, note: '', transitionAfter: '' },
          ])
          return id
        },

        addItems: append,

        updateItem: (programId, itemId, patch) =>
          edit(programId, (items) =>
            items.some((i) => i.id === itemId)
              ? items.map((i) => (i.id === itemId ? ({ ...i, ...patch } as ProgramItem) : i))
              : items
          ),

        removeItem: (programId, itemId) => {
          const items = itemsOf(programId)
          const index = items.findIndex((i) => i.id === itemId)
          if (index === -1) return
          remember(programId, { kind: 'remove', item: items[index], index })
          edit(programId, (current) => current.filter((i) => i.id !== itemId))
        },

        moveItem: (programId, from, to) => {
          const items = itemsOf(programId)
          if (moveItem(items, from, to) === items) return
          remember(programId, { kind: 'move', itemId: items[from].id, from })
          edit(programId, (current) => moveItem(current, from, to))
        },

        removeSongEverywhere: (songId) => {
          const uses = (i: ProgramItem) => i.kind === 'song' && i.songId === songId
          const rows = new Set(get().programs.flatMap((p) => p.items.filter(uses).map((i) => i.id)))
          // There is no row left to bring back or to move
          for (const [programId, list] of changes) {
            const left = list.filter((c) => (c.kind === 'remove' ? !uses(c.item) : !rows.has(c.itemId)))
            changes.set(programId, left)
          }
          set((state) => ({
            programs: editItems(
              state.programs,
              (p) => p.items.some(uses),
              (items) => items.filter((i) => !uses(i))
            ),
          }))
        },

        undo: (programId) => {
          const list = changes.get(programId) ?? []
          const change = list.at(-1)
          if (!change || !get().programs.some((p) => p.id === programId)) return false
          changes.set(programId, list.slice(0, -1))
          const items = itemsOf(programId)
          const next = takeBack(items, change)
          if (next === items) return false
          edit(programId, () => next)
          return true
        },
      }
    },
    {
      name: PROGRAMS_KEY,
      storage: createSafeStorage({ readFirst: true, accepts: isSavedPrograms }),
      // Read back by bootData, once the old data has been moved here
      skipHydration: true,
      partialize: (state) => ({ programs: state.programs }),
    }
  )
)
