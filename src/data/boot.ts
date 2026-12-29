import { migrateToPrograms } from '@/domain/migration'
import type { LibrarySong } from '@/domain/model'
import { BOARD_WIDGET_KEY, CANVAS_KEY, LIBRARY_KEY, PROGRAMS_KEY } from '@/lib/storageKeys'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { LEGACY_SAMPLES } from './legacySamples'
import {
  isRaw,
  listIn,
  readBoardWidgets,
  readCustomDraggables,
  readOldData,
  readSaved,
  tieDrawingsToRows,
  UnreadableDataError,
} from './oldData'
import { usePrefsStore } from './usePrefsStore'
import { newId, useProgramStore } from './useProgramStore'

export type BootResult = { status: 'ready' } | { status: 'failed'; message: string }

const FAILED =
  'Nu am putut pregăti datele pentru versiunea nouă. Poate că spațiul browserului este plin sau blocat. Datele tale nu au fost modificate.'

const PROGRAMS = 'programele'
const SONGS = 'piesele'
const BOARDS = 'tablele'

const STORES = [useProgramStore, usePrefsStore, useLibraryStore, useBoardSetlistStore]

/** As `persist` saves it. A store drops what it reads under another version than its own. */
const VERSION = 0
const saved = (state: unknown) => JSON.stringify({ state, version: VERSION })

interface Write {
  key: string
  value: string
  /** What the key gets back if any write fails; null removes it */
  before: string | null
}

/** Saves everything or nothing */
function writeAll(writes: Write[]): void {
  try {
    for (const { key, value } of writes) localStorage.setItem(key, value)
  } catch (error) {
    for (const { key, before } of writes) {
      try {
        if (before === null) localStorage.removeItem(key)
        else if (localStorage.getItem(key) !== before) localStorage.setItem(key, before)
      } catch (undoError) {
        console.error(`Nu s-a putut reface „${key}”`, undoError)
      }
    }
    throw error
  }
}

function libraryWrite(songs: LibrarySong[], hadLibrary: boolean): Write {
  const before = localStorage.getItem(LIBRARY_KEY)
  const present = hadLibrary ? null : readSaved(LIBRARY_KEY, SONGS)
  if (!present) {
    const library = { songs, customDraggables: readCustomDraggables() }
    return { key: LIBRARY_KEY, value: saved(library), before: null }
  }
  // Without an old library to copy from, the songs already here may be the only ones: add to them
  const kept = listIn(present.state, 'songs', SONGS)
  const ids = new Set(kept.map((s) => isRaw(s) && s.id))
  const all = [...kept, ...songs.filter((s) => !ids.has(s.id))]
  return { key: LIBRARY_KEY, value: saved({ ...present.state, songs: all }), before }
}

function migrateOldData(): void {
  const old = readOldData()
  const { programs, songs, placements } = migrateToPrograms(old, {
    now: new Date().toISOString(),
    newId,
    samples: LEGACY_SAMPLES,
  })
  const boards = tieDrawingsToRows(placements)
  const widget = { byBoard: readBoardWidgets() }

  const writes: Write[] = [
    libraryWrite(songs, !!old.library),
    { key: BOARD_WIDGET_KEY, value: saved(widget), before: null },
  ]
  if (boards) writes.push({ key: CANVAS_KEY, value: boards.after, before: boards.before })
  // Last: from here on the migration counts as finished
  writes.push({ key: PROGRAMS_KEY, value: saved({ programs }), before: null })
  writeAll(writes)

  // Boards already in memory would otherwise be saved again without their ties
  if (boards && useCanvasStore.persist.hasHydrated()) void useCanvasStore.persist.rehydrate()
}

/** Damaged data would otherwise look like an app without programs, songs or drawings */
function checkNewData(): void {
  const programs = readSaved(PROGRAMS_KEY, PROGRAMS)
  const isProgram = (p: unknown) => isRaw(p) && typeof p.id === 'string' && Array.isArray(p.items)
  if (
    !programs ||
    programs.version !== VERSION ||
    !Array.isArray(programs.state.programs) ||
    !programs.state.programs.every(isProgram)
  ) {
    throw new UnreadableDataError(PROGRAMS)
  }
  const library = readSaved(LIBRARY_KEY, SONGS)
  if (library && library.version !== VERSION) throw new UnreadableDataError(SONGS)
  listIn(library?.state ?? {}, 'songs', SONGS)
  listIn(readSaved(CANVAS_KEY, BOARDS)?.state ?? {}, 'layers', BOARDS)
}

/** Run at every start, before any screen; moves the old data over the first time. */
export function bootData(): BootResult {
  try {
    if (localStorage.getItem(PROGRAMS_KEY) === null) migrateOldData()
    checkNewData()
  } catch (error) {
    console.error('Datele nu au putut fi pregătite', error)
    return { status: 'failed', message: error instanceof UnreadableDataError ? error.message : FAILED }
  }
  for (const store of STORES) void store.persist.rehydrate()
  return { status: 'ready' }
}

/** Keeps this window up to date with what another one saves. Returns the way to stop. */
export function watchOtherWindows(): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    void STORES.find((s) => s.persist.getOptions().name === key)?.persist.rehydrate()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}
