import { vi } from 'vitest'

let failing = new Set<string>()
let writes: string[] = []

/** Replaces `localStorage` with an empty one kept in memory; for tests only */
export function installMemoryStorage(): void {
  const values = new Map<string, string>()
  failing = new Set()
  writes = []
  const storage: Storage = {
    get length() {
      return values.size
    },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      if (failing.has(key)) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      values.set(key, String(value))
      writes.push(key)
    },
    removeItem: (key) => {
      values.delete(key)
    },
    clear: () => values.clear(),
  }
  vi.stubGlobal('localStorage', storage)
}

/** From now on, saving this key fails as it does when the space runs out */
export const failOn = (key: string): void => {
  failing.add(key)
}

/** The keys saved so far, in order */
export const writtenKeys = (): string[] => [...writes]

/** Everything stored, for comparing before and after */
export const snapshot = (): Record<string, string> =>
  Object.fromEntries(
    Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).map((key) => [
      key,
      localStorage.getItem(key)!,
    ])
  )
