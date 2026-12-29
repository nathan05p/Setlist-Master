import type { LivePlace } from '@/domain/live'
import { LIVE_PLACE_KEY } from '@/lib/storageKeys'

const keyOf = (programId: string) => `${LIVE_PLACE_KEY}:${programId}`

/** True when this page was loaded in Live of the program, not led there from another screen */
function isLoadedInLive(programId: string): boolean {
  const [load] = performance.getEntriesByType('navigation')
  if (!load) return false
  const params = new URL(load.name).searchParams
  return params.get('view') === 'live' && params.get('id') === programId
}

/**
 * Where Live of the program was before the page was loaded again; null when it is being opened.
 * Going to another address leaves the place behind, so it counts only for a page loaded in Live.
 */
export function heldPlace(programId: string): LivePlace | null {
  try {
    const place = isLoadedInLive(programId) && JSON.parse(sessionStorage.getItem(keyOf(programId)) ?? 'null')
    return typeof place?.itemId === 'string' && Number.isInteger(place.index) && place.index >= 0 ? place : null
  } catch {
    return null
  }
}

export function holdPlace(programId: string, place: LivePlace) {
  try {
    sessionStorage.setItem(keyOf(programId), JSON.stringify(place))
  } catch {
    // Without storage a reload starts at the first song
  }
}

export function dropPlace(programId: string) {
  try {
    sessionStorage.removeItem(keyOf(programId))
  } catch {
    // Nothing was kept either
  }
}
