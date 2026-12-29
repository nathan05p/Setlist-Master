import { sameChart } from '@/domain/chartMerge'
import { migrateToPrograms } from '@/domain/migration'
import type { LibrarySong, Program, ProgramItem } from '@/domain/model'
import { normalizeTitle } from '@/domain/program'
import { isRaw, pauseSaving, type SavedValue } from '@/lib/safeStorage'
import { BOARD_WIDGET_KEY, CANVAS_KEY, LIBRARY_KEY, PROGRAMS_KEY } from '@/lib/storageKeys'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { LEGACY_SAMPLES } from './legacySamples'
import {
  listIn,
  readBoardWidgets,
  readCanvas,
  readCustomDraggables,
  readOldData,
  readSaved,
  tieDrawingsToRows,
  UnreadableDataError,
} from './oldData'
import { onRestoreElsewhere } from './restoreSignal'
import { usePrefsStore } from './usePrefsStore'
import { DATA_VERSION, isSavedPrograms, newId, useProgramStore } from './useProgramStore'

export type BootResult = { status: 'ready' } | { status: 'failed'; message: string }

const FAILED =
  'Nu am putut pregăti datele pentru versiunea nouă. Poate că spațiul browserului este plin sau blocat. Datele tale nu au fost modificate.'

const PROGRAMS = 'programele'
const SONGS = 'piesele'

const STORES = [useProgramStore, usePrefsStore, useLibraryStore, useBoardSetlistStore, useCanvasStore]

const saved = (state: unknown) => JSON.stringify({ state, version: DATA_VERSION })
const isMigrated = () => localStorage.getItem(PROGRAMS_KEY) !== null

type Writes = [key: string, value: string][]

/** Blank space, which JSON ignores: two windows saving the same data can still tell whose it is */
const ownMark = () => Array.from({ length: 16 }, () => ' \t\n\r'[Math.floor(Math.random() * 4)]).join('')

/** Saves everything or nothing. Also nothing if another window finishes the migration first. */
function writeAll(writes: Writes): void {
  const mark = ownMark()
  const done: { key: string; value: string; before: string | null }[] = []
  const takeBack = (keep: (before: string | null) => boolean = () => false) => {
    for (const { key, value, before } of done) {
      if (keep(before)) continue
      try {
        // Another window may have saved its own value since
        if (localStorage.getItem(key) !== value) continue
        if (before === null) localStorage.removeItem(key)
        else localStorage.setItem(key, before)
      } catch (error) {
        console.error(`Nu s-a putut reface „${key}”`, error)
      }
    }
  }
  try {
    for (const [key, json] of writes) {
      // Where nothing was before, ours may have covered what the other window saved. Without any
      // value there, its programs could not be opened.
      if (isMigrated()) return takeBack((before) => before === null)
      const value = json + mark
      const before = localStorage.getItem(key)
      localStorage.setItem(key, value)
      done.push({ key, value, before })
    }
  } catch (error) {
    takeBack()
    throw error
  }
}

/**
 * Without an old library to copy from, the songs already under the new key may be the only ones.
 * They stay, and the migrated programs use them where they are the same songs.
 */
function addToLibrary(present: SavedValue, programs: Program[], songs: LibrarySong[]) {
  const kept = listIn(present.state, 'songs', SONGS).filter(isRaw) as Partial<LibrarySong>[]
  const ids = new Set(kept.map((s) => s.id))
  const twinOf = (song: LibrarySong) =>
    kept.find(
      (k) =>
        normalizeTitle(String(k.title)) === normalizeTitle(song.title) &&
        sameChart(String(k.chart ?? ''), song.chart)
    )?.id
  const twins = new Map(songs.map((s) => [s.id, ids.has(s.id) ? s.id : twinOf(s)]))
  const useKept = (item: ProgramItem) =>
    item.kind === 'song' ? { ...item, songId: twins.get(item.songId) ?? item.songId } : item
  return {
    library: { ...present.state, songs: [...kept, ...songs.filter((s) => !twins.get(s.id))] },
    programs: programs.map((p) => ({ ...p, items: p.items.map(useKept) })),
  }
}

function migrateOldData(): void {
  const old = readOldData()
  const { programs, songs, placements } = migrateToPrograms(old, {
    now: new Date().toISOString(),
    newId,
    samples: LEGACY_SAMPLES,
  })
  const present = old.library ? null : readSaved(LIBRARY_KEY, SONGS)
  const next = present
    ? addToLibrary(present, programs, songs)
    : { library: { songs, customDraggables: readCustomDraggables() }, programs }
  const boards = tieDrawingsToRows(placements)

  const writes: Writes = [
    [LIBRARY_KEY, saved(next.library)],
    [BOARD_WIDGET_KEY, saved({ byBoard: readBoardWidgets() })],
  ]
  if (boards) writes.push([CANVAS_KEY, boards])
  // Last: from here on the migration counts as finished
  writes.push([PROGRAMS_KEY, saved({ programs: next.programs })])
  writeAll(writes)
}

/** Missing or damaged data would otherwise look like an app without programs, songs or drawings */
function checkNewData(): void {
  const programs = readSaved(PROGRAMS_KEY, PROGRAMS)
  if (!programs || !isSavedPrograms(programs)) throw new UnreadableDataError(PROGRAMS)
  const library = readSaved(LIBRARY_KEY, SONGS)
  if (library?.version !== DATA_VERSION) throw new UnreadableDataError(SONGS)
  listIn(library.state, 'songs', SONGS)
  // Someone who has never opened a board has none saved
  readCanvas()
}

/** Run at every start, before any screen; moves the old data over the first time. */
export function bootData(): BootResult {
  try {
    if (!isMigrated()) migrateOldData()
    checkNewData()
  } catch (error) {
    console.error('Datele nu au putut fi pregătite', error)
    return { status: 'failed', message: error instanceof UnreadableDataError ? error.message : FAILED }
  }
  // Also the boards: they were read when the page loaded, perhaps before another window tied them
  for (const store of STORES) void store.persist.rehydrate()
  return { status: 'ready' }
}

/** Keeps this window up to date with what another one saves. Returns the way to stop. */
export function watchOtherWindows(): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    void STORES.find((s) => s.persist.getOptions().name === key)?.persist.rehydrate()
  }
  window.addEventListener('storage', onStorage)
  const stop = onRestoreElsewhere(() => {
    pauseSaving(true)
    // By then the other window has written everything
    setTimeout(() => window.location.reload(), 300)
  })
  return () => {
    window.removeEventListener('storage', onStorage)
    stop()
  }
}
