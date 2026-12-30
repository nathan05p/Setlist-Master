import { pauseSaving } from '@/lib/safeStorage'
import { LIBRARY_KEY, PROGRAMS_KEY } from '@/lib/storageKeys'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useMapStore } from '@/store/useMapStore'
import { migrationOf, type Writes } from './migrateOldData'
import { listIn, readCanvas, readSaved, UnreadableDataError } from './oldData'
import { onRestoreElsewhere } from './restoreSignal'
import { usePrefsStore } from './usePrefsStore'
import { DATA_VERSION, isSavedPrograms, useProgramStore } from './useProgramStore'

export type BootResult = { status: 'ready' } | { status: 'failed'; message: string }

const FAILED =
  'Nu am putut pregăti datele pentru versiunea nouă. Poate că spațiul browserului este plin sau blocat. Datele tale nu au fost modificate.'

const PROGRAMS = 'programele'
const SONGS = 'piesele'

const STORES = [useProgramStore, usePrefsStore, useLibraryStore, useBoardSetlistStore, useCanvasStore, useMapStore]

const isMigrated = () => localStorage.getItem(PROGRAMS_KEY) !== null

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
    if (!isMigrated()) writeAll(migrationOf())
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
  // While all the data is being replaced elsewhere, what this window has stays as it is
  let isReplaced = false
  let giveUpWaiting: ReturnType<typeof setTimeout> | undefined
  const onStorage = ({ key }: StorageEvent) => {
    if (isReplaced) return
    void STORES.find((s) => s.persist.getOptions().name === key)?.persist.rehydrate()
  }
  window.addEventListener('storage', onStorage)
  const reload = () => window.location.reload()
  const stop = onRestoreElsewhere((step) => {
    clearTimeout(giveUpWaiting)
    if (step === 'ended') return reload()
    isReplaced = step === 'begun'
    pauseSaving(isReplaced)
    // The other window may have been closed before it could say how it went
    if (isReplaced) giveUpWaiting = setTimeout(reload, 5000)
  })
  return () => {
    window.removeEventListener('storage', onStorage)
    clearTimeout(giveUpWaiting)
    stop()
  }
}
