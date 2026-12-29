import { sameChart } from '@/domain/chartMerge'
import { migrateToPrograms } from '@/domain/migration'
import type { LibrarySong, Program, ProgramItem } from '@/domain/model'
import { normalizeTitle } from '@/domain/program'
import { isRaw, type SavedValue } from '@/lib/safeStorage'
import { BOARD_WIDGET_KEY, CANVAS_KEY, LIBRARY_KEY, PROGRAMS_KEY } from '@/lib/storageKeys'
import { LEGACY_SAMPLES } from './legacySamples'
import {
  listIn,
  readBoardWidgets,
  readCustomDraggables,
  readOldData,
  readSaved,
  tieDrawingsToRows,
  type Source,
} from './oldData'
import { DATA_VERSION, newId } from './useProgramStore'

/** What is to be written, in this order */
export type Writes = [key: string, value: string][]

const SONGS = 'piesele'

const saved = (state: unknown) => JSON.stringify({ state, version: DATA_VERSION })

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

/** The new data made from what the app saved before programs existed. Writes nothing itself. */
export function migrationOf(from?: Source): Writes {
  const old = readOldData(from)
  const { programs, songs, placements } = migrateToPrograms(old, {
    now: new Date().toISOString(),
    newId,
    samples: LEGACY_SAMPLES,
  })
  const present = old.library ? null : readSaved(LIBRARY_KEY, SONGS, from)
  const next = present
    ? addToLibrary(present, programs, songs)
    : { library: { songs, customDraggables: readCustomDraggables(from) }, programs }
  const boards = tieDrawingsToRows(placements, from)

  const writes: Writes = [
    [LIBRARY_KEY, saved(next.library)],
    [BOARD_WIDGET_KEY, saved({ byBoard: readBoardWidgets(from) })],
  ]
  if (boards) writes.push([CANVAS_KEY, boards])
  // Last: from here on the migration counts as finished
  writes.push([PROGRAMS_KEY, saved({ programs: next.programs })])
  return writes
}
