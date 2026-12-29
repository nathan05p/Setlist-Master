import type { PersistStorage, StorageValue } from 'zustand/middleware'

export type StorageStatus = 'saved' | 'error'
type StorageListener = (status: StorageStatus) => void

const listeners = new Set<StorageListener>()
const failing = new Set<string>()

function report(name: string, ok: boolean) {
  if (ok) failing.delete(name)
  else failing.add(name)
  listeners.forEach((l) => l(failing.size > 0 ? 'error' : 'saved'))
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
 * localStorage adapter for zustand's `persist`.
 * - Skips writes when no persisted field changed (panning the stage fires dozens of sets a second).
 * - Reports failures such as a full quota instead of throwing inside a store update.
 * - With `readFirst`, refuses to write until the saved value has been read, and while it is damaged.
 */
export function createSafeStorage<S>({ readFirst = false } = {}): PersistStorage<S> {
  let lastWritten: S | undefined
  let canWrite = !readFirst

  return {
    getItem: (name) => {
      // Another window may have changed it, so going back to that value is a change again
      lastWritten = undefined
      try {
        const raw = localStorage.getItem(name)
        const value = raw ? (JSON.parse(raw) as StorageValue<S>) : null
        canWrite = true
        return value
      } catch {
        canWrite = !readFirst
        return null
      }
    },
    setItem: (name, value) => {
      if (!canWrite) {
        report(name, false)
        return
      }
      if (lastWritten !== undefined && sameFields(lastWritten, value.state)) return
      try {
        localStorage.setItem(name, JSON.stringify(value))
        lastWritten = value.state
        report(name, true)
      } catch (error) {
        console.error(`Nu s-a putut salva „${name}” pe acest dispozitiv`, error)
        report(name, false)
      }
    },
    removeItem: (name) => {
      lastWritten = undefined
      try {
        localStorage.removeItem(name)
      } catch {
        // Storage is unavailable, so there is nothing to remove
      }
    },
  }
}
