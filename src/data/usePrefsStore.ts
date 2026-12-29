import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DisplayFormat } from '@/domain/model'
import { createSafeStorage } from '@/lib/safeStorage'
import { PREFS_KEY } from '@/lib/storageKeys'

interface Prefs {
  format: DisplayFormat
  liveLevel: 'notite' | 'acorduri' | 'foaie'
  liveFontScale: number
  clickSound: boolean
}

interface PrefsState extends Prefs {
  set: (patch: Partial<Prefs>) => void
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      format: 'letters',
      liveLevel: 'acorduri',
      liveFontScale: 1,
      clickSound: false,
      set: (patch) => set(patch),
    }),
    {
      name: PREFS_KEY,
      storage: createSafeStorage(),
      skipHydration: true,
    }
  )
)
