import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { normalizeSteps, semitonesBetween } from '@/domain/key'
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
  Pick<Program, 'title' | 'date' | 'details' | 'source' | 'lastView' | 'lastOpenedAt' | 'metronome'>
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
  /** Adds rows where `place` puts them, as one change */
  placeItems: (
    programId: string,
    added: ProgramItem[],
    place: (items: ProgramItem[], added: ProgramItem[]) => ProgramItem[]
  ) => void
  /**
   * Gives a song its right original key. Every row that uses it, in all programs, keeps the key it
   * shows, so only the chords change. False when no transposition leads from one key to the other.
   */
  correctKey: (programId: string, songId: string, key: string) => boolean
  updateItem: (programId: string, itemId: string, patch: ItemPatch) => void
  /** Returns what was done, for taking it back later; null when nothing was */
  removeItem: (programId: string, itemId: string) => RowChange | null
  moveItem: (programId: string, from: number, to: number) => RowChange | null
  removeSongEverywhere: (songId: string) => void
  /**
   * Takes back the last change of the rows, or the one asked for; false when there is none or it no
   * longer applies
   */
  undo: (programId: string, changeId?: string) => boolean
  /** Does again what was last taken back */
  redo: (programId: string) => boolean
  /** What `undo` or `redo` would act on */
  lastChange: (programId: string, direction?: 'undo' | 'redo') => ProgramChange | undefined
  canUndo: (programId: string, changeId: string) => boolean
}

/** A row and the rows it was under, the nearest first */
interface RowPlace {
  item: ProgramItem
  above: string[]
}

/** A row that was removed or moved. `under` = the rows above it after the move. */
export type RowChange = { id: string } & RowPlace &
  ({ kind: 'remove' } | { kind: 'move'; from: number; to: number; under: string[] })

export type ProgramChange =
  | RowChange
  | { id: string; kind: 'add'; rows: RowPlace[] }
  | { id: string; kind: 'key'; songId: string; from: string; to: string }

interface History {
  done: ProgramChange[]
  undone: ProgramChange[]
}
const EMPTY: History = { done: [], undone: [] }

const placesIn = (change: ProgramChange): RowPlace[] =>
  change.kind === 'add' ? change.rows : change.kind === 'key' ? [] : [change]

/** The same item of the plan, brought twice */
const isTwin = (a: ProgramItem, b: ProgramItem) =>
  !!a.pcoItemId &&
  a.pcoItemId === b.pcoItemId &&
  (a.kind === 'song' ? b.kind === 'song' && a.songId === b.songId : b.kind === 'moment')

/** Where a row goes among others, to be under the nearest row that is still there */
function placeUnder(items: ProgramItem[], above: string[]): number {
  const neighbour = above.find((id) => items.some((i) => i.id === id))
  return items.findIndex((i) => i.id === neighbour) + 1
}

/** Returns the same list when the row is there already, or could not be shown without its song */
function putRow(items: ProgramItem[], { item, above }: RowPlace): ProgramItem[] {
  if (items.some((i) => i.id === item.id || isTwin(i, item))) return items
  if (item.kind === 'song' && !useLibraryStore.getState().songs.some((s) => s.id === item.songId)) return items
  const place = placeUnder(items, above)
  return [...items.slice(0, place), item, ...items.slice(place)]
}

/** Returns the same list when the change no longer applies */
function takeBack(items: ProgramItem[], change: Exclude<ProgramChange, { kind: 'key' }>): ProgramItem[] {
  if (change.kind === 'remove') return putRow(items, change)
  if (change.kind === 'add') {
    const left = items.filter((i) => !change.rows.some((r) => r.item.id === i.id))
    return left.length === items.length ? items : left
  }
  const at = items.findIndex((i) => i.id === change.item.id)
  if (at === -1) return items
  const others = items.filter((_, i) => i !== at)
  const place = placeUnder(others, change.above)
  return place === at ? items : [...others.slice(0, place), items[at], ...others.slice(place)]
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
      const placesOf = (items: ProgramItem[], ids: Set<string>): RowPlace[] =>
        items.flatMap((item, i) => (ids.has(item.id) ? [{ item, above: rowsAbove(items, i) }] : []))
      const remember = (programId: string, change: ProgramChange, undone: ProgramChange[]) =>
        histories.set(programId, { done: [...historyOf(programId).done, change], undone })
      // Known before the rows change, so that whoever is told of that change can ask about it
      const act = <C extends RowChange>(programId: string, change: C, undone: ProgramChange[]): C => {
        remember(programId, change, undone)
        edit(programId, (items) =>
          change.kind === 'move'
            ? moveItem(items, change.from, change.to)
            : items.filter((i) => i.id !== change.item.id)
        )
        return change
      }
      const move = (programId: string, items: ProgramItem[], from: number, to: number, undone: ProgramChange[]) =>
        act(
          programId,
          { kind: 'move', from, to, under: rowsAbove(moveItem(items, from, to), to), ...placeOf(items, from) },
          undone
        )

      /** Also in what can be undone, so that a row put back later is in its key too */
      const changeKey = (songId: string, from: string, to: string): boolean => {
        const song = useLibraryStore.getState().songs.find((s) => s.id === songId)
        const steps = song?.original_key === from ? semitonesBetween(from, to) : null
        if (!song || steps === null) return false
        const stepsNow = (before: number) => normalizeSteps(before - steps)
        const uses = (i: ProgramItem) => i.kind === 'song' && i.songId === songId
        const inKey = (item: ProgramItem): ProgramItem =>
          item.kind === 'song' && uses(item) ? { ...item, transpose: stepsNow(item.transpose) } : item
        const changeInKey = (change: ProgramChange): ProgramChange =>
          change.kind === 'key'
            ? change
            : change.kind === 'add'
              ? { ...change, rows: change.rows.map((r) => ({ ...r, item: inKey(r.item) })) }
              : { ...change, item: inKey(change.item) }
        for (const [programId, { done, undone }] of histories) {
          histories.set(programId, { done: done.map(changeInKey), undone: undone.map(changeInKey) })
        }
        useLibraryStore
          .getState()
          .updateSong(songId, { original_key: to, transpose_steps: stepsNow(song.transpose_steps ?? 0) })
        // Nobody edited these programs, so they do not become the latest ones
        set((state) => ({
          programs: state.programs.map((p) => (p.items.some(uses) ? { ...p, items: p.items.map(inKey) } : p)),
        }))
        return true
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

        placeItems: (programId, added, place) => {
          const placed = place(itemsOf(programId), added)
          const rows = placesOf(placed, new Set(added.map((i) => i.id)))
          if (!rows.length) return
          remember(programId, { id: newId(), kind: 'add', rows }, [])
          edit(programId, () => placed)
        },

        correctKey: (programId, songId, key) => {
          const from = useLibraryStore.getState().songs.find((s) => s.id === songId)?.original_key ?? ''
          if (!changeKey(songId, from, key)) return false
          remember(programId, { id: newId(), kind: 'key', songId, from, to: key }, [])
          return true
        },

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
          return move(programId, items, from, to, [])
        },

        removeSongEverywhere: (songId) => {
          const uses = (i: ProgramItem) => i.kind === 'song' && i.songId === songId
          // There is no row left to bring back or to move
          const left = (list: ProgramChange[]) =>
            list.flatMap((c): ProgramChange[] => {
              if (c.kind === 'key') return c.songId === songId ? [] : [c]
              if (c.kind !== 'add') return uses(c.item) ? [] : [c]
              const rows = c.rows.filter((r) => !uses(r.item))
              return rows.length ? [{ ...c, rows }] : []
            })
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
          // Added rows come back as they are now, with what was written on them since
          const taken: ProgramChange =
            change.kind === 'add'
              ? { ...change, rows: placesOf(itemsOf(programId), new Set(change.rows.map((r) => r.item.id))) }
              : change
          histories.set(programId, {
            done: done.filter((c) => c !== change),
            undone: isPossible ? [...undone, taken] : undone,
          })
          if (!isPossible) return false
          if (change.kind === 'key') return changeKey(change.songId, change.to, change.from)
          edit(programId, (items) => takeBack(items, change))
          return true
        },

        redo: (programId) => {
          const { done, undone } = historyOf(programId)
          const change = undone.at(-1)
          if (!change) return false
          const rest = undone.slice(0, -1)
          const items = itemsOf(programId)
          const skip = () => {
            histories.set(programId, { done, undone: rest })
            return false
          }
          if (change.kind === 'key') {
            if (!changeKey(change.songId, change.from, change.to)) return skip()
            remember(programId, change, historyOf(programId).undone.slice(0, -1))
            return true
          }
          if (change.kind === 'add') {
            const placed = change.rows.reduce(putRow, items)
            if (placed === items) return skip()
            const rows = placesOf(placed, new Set(change.rows.map((r) => r.item.id)))
            remember(programId, { ...change, id: newId(), rows }, rest)
            edit(programId, () => placed)
            return true
          }
          const at = items.findIndex((i) => i.id === change.item.id)
          if (at === -1) return skip()
          if (change.kind === 'remove') {
            act(programId, { kind: 'remove', ...placeOf(items, at) }, rest)
            return true
          }
          // Rows may have been added since, so the place is counted from its neighbours
          const to = placeUnder(items.filter((_, i) => i !== at), change.under)
          if (at === to) return skip()
          move(programId, items, at, to, rest)
          return true
        },

        lastChange: (programId, direction = 'undo') =>
          historyOf(programId)[direction === 'undo' ? 'done' : 'undone'].at(-1),

        canUndo: (programId, changeId) => {
          const { done } = historyOf(programId)
          const at = done.findIndex((c) => c.id === changeId)
          if (at === -1) return false
          if (!get().programs.some((p) => p.id === programId)) return false
          const change = done[at]
          if (change.kind === 'key') {
            return useLibraryStore.getState().songs.find((s) => s.id === change.songId)?.original_key === change.to
          }
          // Taking back an older move would also take back the newer one of the same row
          const own = new Set(placesIn(change).map((r) => r.item.id))
          if (done.slice(at + 1).some((c) => placesIn(c).some((r) => own.has(r.item.id)))) return false
          const items = itemsOf(programId)
          return takeBack(items, change) !== items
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
