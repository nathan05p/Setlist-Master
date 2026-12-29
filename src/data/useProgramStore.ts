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
  /** Returns what was done, for taking it back later; null when nothing was */
  removeItem: (programId: string, itemId: string) => RowChange | null
  moveItem: (programId: string, from: number, to: number) => RowChange | null
  removeSongEverywhere: (songId: string) => void
  /**
   * Takes back the last removal or move of a row, or the one asked for; false when there is none or
   * it no longer applies
   */
  undo: (programId: string, changeId?: string) => boolean
  /** Does again what was last taken back */
  redo: (programId: string) => boolean
  /** What `undo` or `redo` would act on */
  lastChange: (programId: string, direction?: 'undo' | 'redo') => RowChange | undefined
  canUndo: (programId: string, changeId: string) => boolean
}

/** A row that was removed or moved. `above` = the rows it was under, the nearest first. */
export type RowChange = { id: string; item: ProgramItem; above: string[] } & (
  | { kind: 'remove' }
  | { kind: 'move'; from: number; to: number }
)

interface History {
  done: RowChange[]
  undone: RowChange[]
}
const EMPTY: History = { done: [], undone: [] }

/** Returns the same list when the change no longer applies */
function takeBack(items: ProgramItem[], { kind, item, above }: RowChange): ProgramItem[] {
  const at = items.findIndex((i) => i.id === item.id)
  if ((at === -1) !== (kind === 'remove')) return items
  // Without its song the row could not be shown
  if (item.kind === 'song' && !useLibraryStore.getState().songs.some((s) => s.id === item.songId)) return items
  const others = items.filter((i) => i.id !== item.id)
  const neighbour = above.find((id) => others.some((i) => i.id === id))
  const place = others.findIndex((i) => i.id === neighbour) + 1
  if (place === at) return items
  return [...others.slice(0, place), at === -1 ? item : items[at], ...others.slice(place)]
}

const rowsAbove = (items: ProgramItem[], index: number) =>
  items
    .slice(0, index)
    .map((i) => i.id)
    .reverse()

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
      const histories = new Map<string, History>()
      const historyOf = (programId: string) => histories.get(programId) ?? EMPTY

      const itemsOf = (programId: string) => get().programs.find((p) => p.id === programId)?.items ?? []
      const edit = (programId: string, change: (items: ProgramItem[]) => ProgramItem[]) =>
        set((state) => ({ programs: editItems(state.programs, (p) => p.id === programId, change) }))
      /** The parts of a change that say where the row is now */
      const placeOf = (items: ProgramItem[], index: number) => ({
        id: newId(),
        item: items[index],
        above: rowsAbove(items, index),
      })
      // Known before the rows change, so that whoever is told of that change can ask about it
      const act = (programId: string, change: RowChange, undone: RowChange[]) => {
        histories.set(programId, { done: [...historyOf(programId).done, change], undone })
        edit(programId, (items) =>
          change.kind === 'move'
            ? moveItem(items, change.from, change.to)
            : items.filter((i) => i.id !== change.item.id)
        )
        return change
      }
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
          histories.delete(id)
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
          if (index === -1) return null
          return act(programId, { kind: 'remove', ...placeOf(items, index) }, [])
        },

        moveItem: (programId, from, to) => {
          const items = itemsOf(programId)
          if (moveItem(items, from, to) === items) return null
          return act(programId, { kind: 'move', from, to, ...placeOf(items, from) }, [])
        },

        removeSongEverywhere: (songId) => {
          const uses = (i: ProgramItem) => i.kind === 'song' && i.songId === songId
          // There is no row left to bring back or to move
          const left = (list: RowChange[]) => list.filter((c) => !uses(c.item))
          for (const [programId, { done, undone }] of histories) {
            histories.set(programId, { done: left(done), undone: left(undone) })
          }
          set((state) => ({
            programs: editItems(
              state.programs,
              (p) => p.items.some(uses),
              (items) => items.filter((i) => !uses(i))
            ),
          }))
        },

        undo: (programId, changeId) => {
          const { done, undone } = historyOf(programId)
          const change = changeId ? done.find((c) => c.id === changeId) : done.at(-1)
          if (!change) return false
          const isPossible = get().canUndo(programId, change.id)
          histories.set(programId, {
            done: done.filter((c) => c !== change),
            undone: isPossible ? [...undone, change] : undone,
          })
          if (isPossible) edit(programId, (items) => takeBack(items, change))
          return isPossible
        },

        redo: (programId) => {
          const { done, undone } = historyOf(programId)
          const change = undone.at(-1)
          if (!change) return false
          const rest = undone.slice(0, -1)
          const items = itemsOf(programId)
          const at = items.findIndex((i) => i.id === change.item.id)
          const to = change.kind === 'move' ? Math.min(change.to, items.length - 1) : at
          if (at === -1 || (change.kind === 'move' && at === to)) {
            histories.set(programId, { done, undone: rest })
            return false
          }
          const now = placeOf(items, at)
          act(programId, change.kind === 'move' ? { kind: 'move', from: at, to, ...now } : { kind: 'remove', ...now }, rest)
          return true
        },

        lastChange: (programId, direction = 'undo') =>
          historyOf(programId)[direction === 'undo' ? 'done' : 'undone'].at(-1),

        canUndo: (programId, changeId) => {
          const { done } = historyOf(programId)
          const at = done.findIndex((c) => c.id === changeId)
          if (at === -1) return false
          // Taking back an older move would also take back the newer one of the same row
          if (done.slice(at + 1).some((c) => c.item.id === done[at].item.id)) return false
          const items = itemsOf(programId)
          return get().programs.some((p) => p.id === programId) && takeBack(items, done[at]) !== items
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
