import { normalizeTitle } from './program'

export interface DrawnSong {
  key: string
  title: string
  songId?: string
  programItemId?: string
}

export interface PairRow {
  itemId: string
  songId?: string
  title: string
}

/** Gives each drawn song to at most one row; `extras` are the drawings no row claimed */
export function pairDrawnSongs(
  drawn: DrawnSong[],
  rows: PairRow[]
): { byItem: Map<string, DrawnSong>; extras: DrawnSong[] } {
  const extras = [...drawn]
  const byItem = new Map<string, DrawnSong>()
  const take = (row: PairRow, matches: (d: DrawnSong) => boolean) => {
    if (byItem.has(row.itemId)) return
    const i = extras.findIndex(matches)
    if (i !== -1) byItem.set(row.itemId, extras.splice(i, 1)[0])
  }

  // Drawings tied to a row go first, so that another use of the same song cannot take them
  for (const row of rows) take(row, (d) => d.programItemId === row.itemId)
  // A second drawing of a row stays with that row; only one whose row is gone may serve another
  const taken = new Set(rows.map((row) => row.itemId))
  const isFree = (d: DrawnSong) => !d.programItemId || !taken.has(d.programItemId)
  // Every song id before any title: two songs may share a title
  for (const row of rows) take(row, (d) => isFree(d) && !!row.songId && d.songId === row.songId)
  for (const row of rows) {
    const title = normalizeTitle(row.title)
    take(row, (d) => isFree(d) && normalizeTitle(d.title) === title)
  }

  return { byItem, extras }
}
