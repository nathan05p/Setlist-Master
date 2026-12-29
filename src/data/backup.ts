import { migrateToPrograms } from '@/domain/migration'
import { daysUntil, toLocalDate } from '@/domain/program'
import { downloadBlob } from '@/lib/fileName'
import { isRaw, pauseSaving, unsavedText, type Raw, type SavedValue } from '@/lib/safeStorage'
import {
  BOARD_WIDGET_KEY,
  CANVAS_KEY,
  CLICK_KEY,
  HUB_KEY,
  LIBRARY_KEY,
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
  PREFS_KEY,
  PROGRAMS_KEY,
  RESTORED_KEY,
} from '@/lib/storageKeys'
import { isSavedCanvas } from '@/store/useCanvasStore'
import { LEGACY_SAMPLES } from './legacySamples'
import { readOldData, readSaved } from './oldData'
import { announceRestore } from './restoreSignal'
import { DATA_VERSION, isSavedPrograms, newId } from './useProgramStore'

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
  'Datele din copie nu au încăput: spațiul browserului este plin sau blocat. Datele de dinainte au rămas la loc.'
const NOT_PUT_BACK =
  'Datele din copie nu au încăput, iar o parte din cele de dinainte nu au putut fi puse la loc. Șterge datele altor site-uri din browser și restaurează din nou copia.'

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

const isText = (v: unknown) => typeof v === 'string'
const isNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isMissing = (v: unknown) => v === null || v === undefined
const listOf = (v: unknown, accepts: (entry: Raw) => boolean) =>
  Array.isArray(v) && v.every((entry) => isRaw(entry) && accepts(entry))

const isRow = (row: Raw) =>
  isText(row.id) &&
  isText(row.note) &&
  isText(row.transitionAfter) &&
  (row.kind === 'song'
    ? isText(row.songId) && isNumber(row.transpose) && (isMissing(row.bpm) || isNumber(row.bpm))
    : row.kind === 'moment' && isText(row.title) && (isMissing(row.durationSec) || isNumber(row.durationSec)))

const isProgram = (p: Raw) =>
  [p.id, p.title, p.details, p.createdAt, p.updatedAt].every(isText) &&
  (p.date === null || (isText(p.date) && isNumber(daysUntil(p.date as string, '2027-01-01')))) &&
  listOf(p.items, isRow)

const isSong = (s: Raw) =>
  [s.id, s.title, s.original_key, s.chart].every(isText) && (isMissing(s.tempo) || isNumber(s.tempo))

const isClick = (config: unknown) => isRaw(config) && isNumber(config.bpm) && Array.isArray(config.accents)

const HUB_LISTS = ['documents', 'audioAssets', 'scores', 'contacts', 'threads']

/** What each screen needs to find in its data; the old keys are tried on the migration itself */
const ACCEPTS: Record<string, (value: SavedValue) => boolean> = {
  [PROGRAMS_KEY]: (value) => isSavedPrograms(value) && listOf(value.state.programs, isProgram),
  [LIBRARY_KEY]: ({ state }) => listOf(state.songs, isSong),
  [BOARD_WIDGET_KEY]: ({ state }) => isRaw(state.byBoard) && Object.values(state.byBoard).every(isRaw),
  [PREFS_KEY]: () => true,
  [CANVAS_KEY]: isSavedCanvas,
  [HUB_KEY]: ({ state }) => HUB_LISTS.every((name) => state[name] === undefined || listOf(state[name], () => true)),
  [CLICK_KEY]: ({ state }) => isClick(state.config) && listOf(state.presets, (p) => isClick(p.config)),
}

interface Counts {
  programs: number
  songs: number
}

/** What the app would show from this data; null when it could not start from it */
function countsIn(data: Record<string, string>): Counts | null {
  const from = { getItem: (key: string) => data[key] ?? null }
  try {
    const states: Record<string, Raw | undefined> = {}
    for (const [key, accepts] of Object.entries(ACCEPTS)) {
      const value = readSaved(key, key, from)
      if (!value) continue
      // `persist` drops another version without a word
      if (key !== CANVAS_KEY && value.version !== DATA_VERSION) return null
      if (!accepts(value)) return null
      states[key] = value.state
    }
    const programs = states[PROGRAMS_KEY]?.programs as unknown[] | undefined
    const songs = states[LIBRARY_KEY]?.songs as unknown[] | undefined
    if (programs) return songs ? { programs: programs.length, songs: songs.length } : null

    if (![OLD_LIBRARY_KEY, OLD_ORDER_KEY, CANVAS_KEY].some((key) => key in data)) return null
    const made = migrateToPrograms(readOldData(from), { now: '', newId, samples: LEGACY_SAMPLES })
    return { programs: made.programs.length, songs: made.songs.length }
  } catch {
    return null
  }
}

/** Only the known keys, and only as text, the way the browser keeps them; null when one is not */
function knownIn(data: Raw): Record<string, string> | null {
  const known = BACKUP_KEYS.filter((key) => data[key] !== undefined).map((key) => [key, data[key]])
  return known.every(([, value]) => isText(value)) ? Object.fromEntries(known) : null
}

type Reading =
  | ({ ok: true; data: Record<string, unknown> } & Counts)
  | { ok: false; message: string }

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
  const counts = data && countsIn(data)
  return data && counts ? { ok: true, data, ...counts } : refuse(REFUSED.damaged)
}

const put = (key: string, value: string | null) =>
  value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)

/**
 * Makes this browser hold what the copy holds, or changes nothing. Afterwards nothing is saved
 * from this window or from others until they are loaded again, which the caller has to do here.
 */
export function restoreBackup(copy: Record<string, unknown>): { ok: true } | { ok: false; message: string } {
  const data = knownIn(copy)
  if (!data || !countsIn(data)) return { ok: false, message: REFUSED.damaged }

  pauseSaving(true)
  announceRestore()
  const done: string[] = []
  const before: Record<string, string | null> = {}
  try {
    for (const key of BACKUP_KEYS) before[key] = localStorage.getItem(key)
    const growth = (key: string) => (data[key]?.length ?? 0) - (before[key]?.length ?? 0)
    // What shrinks first, so that the room it leaves can be used
    for (const key of [...BACKUP_KEYS].sort((a, b) => growth(a) - growth(b))) {
      put(key, data[key] ?? null)
      done.push(key)
    }
  } catch (error) {
    console.error('Copia nu a putut fi restaurată', error)
    const isBack = putBack(done, before)
    pauseSaving(false)
    return { ok: false, message: isBack ? NO_ROOM : NOT_PUT_BACK }
  }
  try {
    sessionStorage.setItem(RESTORED_KEY, '1')
  } catch {
    // Only the message after loading again is lost
  }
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
