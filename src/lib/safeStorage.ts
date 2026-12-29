import type { PersistStorage, StorageValue } from 'zustand/middleware'

export type StorageStatus = 'saved' | 'error'
/** 'full' = the browser did not take it; 'refused' = the saved data cannot be read, so it stays as it is */
export type StorageFailure = 'full' | 'refused'
type StorageListener = (status: StorageStatus, reason?: StorageFailure) => void

export type Raw = Record<string, unknown>
export const isRaw = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)

/** What `persist` keeps under a key, before anything is known about the state inside */
export interface SavedValue {
  state: Raw
  version: unknown
}
export const isSavedValue = (v: unknown): v is SavedValue & Raw => isRaw(v) && isRaw(v.state)

interface SafeStorageOptions {
  /** Refuse to write until the saved value has been read, and for as long as it is damaged */
  readFirst?: boolean
  /** With `readFirst`: whether the store can use this value. One it cannot use counts as damaged. */
  accepts?: (value: SavedValue) => boolean
  /** Asked on every use, because the server has no storage */
  area?: () => Storage
}

const listeners = new Set<StorageListener>()
const failing = new Map<string, StorageFailure>()
/** What did not fit, so that a copy can still have it */
const unsaved = new Map<string, unknown>()
let isPaused = false
/** What the stores wanted to save meanwhile */
const waiting = new Map<string, () => void>()

/** Keeps every store from writing to this browser while its data is being replaced */
export function pauseSaving(paused: boolean): void {
  isPaused = paused
  if (paused) return
  const saves = [...waiting.values()]
  waiting.clear()
  saves.forEach((save) => save())
}

/** The value this window has for the key but could not save; null when all of it is saved */
export const unsavedText = (name: string): string | null =>
  unsaved.has(name) ? JSON.stringify(unsaved.get(name)) : null

function report(name: string, failure?: StorageFailure) {
  if (failure) failing.set(name, failure)
  else failing.delete(name)
  const reason = failure ?? [...failing.values()][0]
  listeners.forEach((l) => (reason ? l('error', reason) : l('saved')))
}

/** Notified after every real write to this browser's storage, successful or not. */
export function subscribeToStorage(listener: StorageListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function sameFields(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length && keys.every((k) => Object.is(left[k], right[k]))
  )
}

/**
 * Browser storage adapter for zustand's `persist`; localStorage unless told otherwise.
 * - Skips writes when no persisted field changed (panning the stage fires dozens of sets a second).
 * - Reports failures such as a full quota instead of throwing inside a store update.
 */
export function createSafeStorage<S>({
  readFirst = false,
  accepts = () => true,
  area = () => localStorage,
}: SafeStorageOptions = {}): PersistStorage<S> {
  // The state in storage as this window last wrote or read it
  let lastKnown: S | undefined
  let canWrite = !readFirst

  const storage: PersistStorage<S> = {
    getItem: (name) => {
      lastKnown = undefined
      canWrite = !readFirst
      unsaved.delete(name)
      waiting.delete(name)
      try {
        const raw = area().getItem(name)
        const value: unknown = raw === null ? null : JSON.parse(raw)
        if (readFirst && raw !== null && !(isSavedValue(value) && accepts(value))) return null
        canWrite = true
        lastKnown = (value as StorageValue<S> | null)?.state
        return value as StorageValue<S> | null
      } catch {
        return null
      }
    },
    setItem: (name, value) => {
      if (isPaused && area() === localStorage) {
        waiting.set(name, () => storage.setItem(name, value))
        return
      }
      if (!canWrite) {
        report(name, 'refused')
        return
      }
      if (lastKnown !== undefined && sameFields(lastKnown, value.state)) return
      try {
        area().setItem(name, JSON.stringify(value))
        lastKnown = value.state
        unsaved.delete(name)
        report(name)
      } catch (error) {
        console.error(`Nu s-a putut salva „${name}” pe acest dispozitiv`, error)
        unsaved.set(name, value)
        report(name, 'full')
      }
    },
    removeItem: (name) => {
      lastKnown = undefined
      try {
        area().removeItem(name)
      } catch {
        // Storage is unavailable, so there is nothing to remove
      }
    },
  }
  return storage
}
