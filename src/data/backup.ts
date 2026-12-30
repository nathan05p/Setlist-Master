import { toLocalDate } from '@/domain/program'
import { downloadBlob } from '@/lib/fileName'
import { isRaw, pauseSaving, unsavedText, type Raw } from '@/lib/safeStorage'
import {
  BOARD_WIDGET_KEY,
  CANVAS_KEY,
  CLICK_KEY,
  HUB_KEY,
  LIBRARY_KEY,
  MAP_KEY,
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
  PREFS_KEY,
  PROGRAMS_KEY,
  RESTORED_KEY,
} from '@/lib/storageKeys'
import { ACCEPTS } from './backupChecks'
import { migrationOf } from './migrateOldData'
import { readSaved } from './oldData'
import { announceRestore } from './restoreSignal'
import { DATA_VERSION } from './useProgramStore'

/**
 * Everything a copy holds. A key that is not here never enters the file and is never written from
 * one: the account and the Planning Center keys stay on this device.
 */
export const BACKUP_KEYS = [
  PROGRAMS_KEY,
  LIBRARY_KEY,
  BOARD_WIDGET_KEY,
  PREFS_KEY,
  CANVAS_KEY,
  HUB_KEY,
  CLICK_KEY,
  MAP_KEY,
  // Kept as they were before the migration; the only data in a copy made before it
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
]

const APP = 'setlistmaster'
const FORMAT = 1

const REFUSED = {
  unreadable: 'Fișierul nu a putut fi citit. Poate că nu s-a descărcat sau nu s-a copiat întreg. Încearcă din nou sau alege altă copie.',
  foreign: 'Fișierul nu este o copie făcută cu SetlistMaster. Alege unul descărcat cu „Descarcă o copie”.',
  newer:
    'Copia a fost făcută cu o versiune mai nouă a aplicației. Reîncarcă pagina ca să ai ultima versiune, apoi încearcă din nou.',
  damaged: 'Copia este deteriorată: unele date din ea lipsesc sau nu pot fi citite. Alege altă copie.',
}
const NO_ROOM =
  'Datele din copie nu încap: spațiul browserului este plin sau blocat. Datele de dinainte au rămas la loc. Păstrează fișierul și restaurează-l în alt browser sau aici, după ce faci loc.'
const NOT_PUT_BACK =
  'Datele din copie nu au încăput, iar o parte din cele de dinainte nu au putut fi puse la loc. Păstrează fișierul și restaurează-l în alt browser sau din nou aici, după ce faci loc.'

/**
 * The values go in as they are written in the browser, so also those that cannot be read. What
 * did not fit in the browser anymore is taken from memory.
 */
export function createBackup(now: Date, keys = BACKUP_KEYS): { fileName: string; blob: Blob } {
  const data: Record<string, string> = {}
  for (const key of keys) {
    const text = unsavedText(key) ?? localStorage.getItem(key)
    if (text !== null) data[key] = text
  }
  const file = { app: APP, version: FORMAT, exportedAt: now.toISOString(), data }
  return {
    fileName: `${APP}-${toLocalDate(now)}.json`,
    blob: new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
  }
}

export function downloadBackup(keys?: string[]): void {
  const { blob, fileName } = createBackup(new Date(), keys)
  downloadBlob(blob, fileName)
}

/** Holds no program and no song, so one that is damaged is left out instead of refusing the copy */
const SPARE = { [BOARD_WIDGET_KEY]: 'lists', [PREFS_KEY]: 'prefs', [CLICK_KEY]: 'click', [MAP_KEY]: 'map' } as const
export type LeftOut = (typeof SPARE)[keyof typeof SPARE]

type Texts = Record<string, string>

interface Contents {
  /** All that will be written; from an old copy also the programs made of it */
  data: Texts
  programs: number
  songs: number
  /** The damaged parts that stay as they are on this device */
  leftOut: LeftOut[]
}

/** What the app will find after a restore; null when it could not start from it */
function contentsOf(copy: Texts): Contents | null {
  const sourceOf = (texts: Texts) => ({ getItem: (key: string) => texts[key] ?? null })
  const read = (key: string, texts: Texts) => {
    try {
      const value = readSaved(key, key, sourceOf(texts))
      // `persist` drops another version without a word
      const isKnown = !value || key === CANVAS_KEY || value.version === DATA_VERSION
      return isKnown && (!value || ACCEPTS[key](value)) ? (value?.state ?? {}) : null
    } catch {
      return null
    }
  }
  try {
    const isOld = [OLD_LIBRARY_KEY, OLD_ORDER_KEY, CANVAS_KEY].some((key) => key in copy)
    if (!(PROGRAMS_KEY in copy) && !isOld) return null
    // Migrated here and not at the next start, which might find that there is no room for it
    const data = PROGRAMS_KEY in copy ? copy : { ...copy, ...Object.fromEntries(migrationOf(sourceOf(copy))) }
    const states = Object.keys(ACCEPTS).map((key) => [key, read(key, data)] as const)
    const damaged = states.filter(([, state]) => !state).map(([key]) => key)
    if (damaged.some((key) => !(key in SPARE))) return null
    const { [PROGRAMS_KEY]: programs, [LIBRARY_KEY]: library } = Object.fromEntries(states)
    if (!Array.isArray(programs?.programs) || !Array.isArray(library?.songs)) return null
    return {
      data,
      programs: programs.programs.length,
      songs: library.songs.length,
      leftOut: damaged.map((key) => SPARE[key as keyof typeof SPARE]),
    }
  } catch {
    return null
  }
}

/** Only the known keys, and only as text, the way the browser keeps them; null when one is not */
function knownIn(data: Raw): Texts | null {
  const known = BACKUP_KEYS.filter((key) => data[key] !== undefined).map((key) => [
    key,
    // Text that cannot be read, for a part that may be left out
    typeof data[key] !== 'string' && key in SPARE ? '' : data[key],
  ])
  return known.every(([, value]) => typeof value === 'string') ? Object.fromEntries(known) : null
}

type Reading = ({ ok: true } & Contents) | { ok: false; message: string }

/** Looks at the whole file and changes nothing */
export function readBackup(text: string): Reading {
  const refuse = (message: string): Reading => ({ ok: false, message })
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return refuse(REFUSED.unreadable)
  }
  if (!isRaw(file) || file.app !== APP) return refuse(REFUSED.foreign)
  if (typeof file.version === 'number' && file.version > FORMAT) return refuse(REFUSED.newer)
  const data = file.version === FORMAT && isRaw(file.data) ? knownIn(file.data) : null
  const contents = data && contentsOf(data)
  return contents ? { ok: true, ...contents } : refuse(REFUSED.damaged)
}

const put = (key: string, value: string | null) =>
  value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)

/**
 * Makes this browser hold what the copy holds, or changes nothing. Afterwards nothing is saved
 * from this window or from others until they are loaded again, which the caller has to do here.
 */
export function restoreBackup(copy: Record<string, unknown>): { ok: true } | { ok: false; message: string } {
  const known = knownIn(copy)
  const contents = known && contentsOf(known)
  if (!contents) return { ok: false, message: REFUSED.damaged }
  const { data, leftOut } = contents
  const keys = BACKUP_KEYS.filter((key) => !leftOut.includes(SPARE[key as keyof typeof SPARE]))

  pauseSaving(true)
  const tellOthers = announceRestore()
  const done: string[] = []
  const before: Record<string, string | null> = {}
  try {
    for (const key of keys) before[key] = localStorage.getItem(key)
    const growth = (key: string) => (data[key]?.length ?? 0) - (before[key]?.length ?? 0)
    // What shrinks first, so that the room it leaves can be used
    for (const key of [...keys].sort((a, b) => growth(a) - growth(b))) {
      put(key, data[key] ?? null)
      done.push(key)
    }
  } catch (error) {
    console.error('Copia nu a putut fi restaurată', error)
    const isBack = putBack(done, before)
    pauseSaving(false)
    tellOthers('undid')
    return { ok: false, message: isBack ? NO_ROOM : NOT_PUT_BACK }
  }
  try {
    sessionStorage.setItem(RESTORED_KEY, '1')
  } catch {
    // Only the message after loading again is lost
  }
  tellOthers('ended')
  return { ok: true }
}

function putBack(keys: string[], before: Record<string, string | null>): boolean {
  let isBack = true
  // All the new values leave first; without them the old ones have room, as they had before
  for (const value of [() => null, (key: string) => before[key]]) {
    for (const key of keys) {
      try {
        put(key, value(key))
      } catch (error) {
        console.error(`Nu s-a putut reface „${key}”`, error)
        isBack = false
      }
    }
  }
  return isBack
}

/** True once after a restore, in the page loaded since */
export function wasJustRestored(): boolean {
  try {
    const isRestored = sessionStorage.getItem(RESTORED_KEY) !== null
    sessionStorage.removeItem(RESTORED_KEY)
    return isRestored
  } catch {
    return false
  }
}
