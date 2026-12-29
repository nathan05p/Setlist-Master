import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { AccentLevel, ClickConfig, DEFAULT_CLICK_CONFIG } from '@/lib/click/beatPlan'
import { createSafeStorage } from '@/lib/safeStorage'
import { CLICK_KEY } from '@/lib/storageKeys'

export interface SavedClickPreset {
  id: string
  name: string
  config: ClickConfig
}

interface ClickStoreState {
  config: ClickConfig
  presets: SavedClickPreset[]
  updateConfig: (partial: Partial<ClickConfig>) => void
  setNumerator: (num: number, defaultAccents?: AccentLevel[]) => void
  cycleAccent: (beatIdx: number) => AccentLevel
  applyAccentPreset: (accents: AccentLevel[]) => void
  savePreset: (name: string) => void
  loadPreset: (id: string) => void
  deletePreset: (id: string) => void
}

export const useClickStore = create<ClickStoreState>()(
  persist(
    (set, get) => ({
      config: DEFAULT_CLICK_CONFIG,
      presets: [
        {
          id: 'p-worship',
          name: 'Worship 72 BPM (6/8)',
          config: {
            ...DEFAULT_CLICK_CONFIG,
            bpm: 72,
            numerator: 6,
            denominator: 8,
            accents: [3, 1, 1, 2, 1, 1],
          },
        },
        {
          id: 'p-78',
          name: '7/8 Groove (2+2+3)',
          config: {
            ...DEFAULT_CLICK_CONFIG,
            bpm: 132,
            numerator: 7,
            denominator: 8,
            accents: [3, 1, 2, 1, 2, 1, 1],
          },
        },
      ],

      updateConfig: (partial) =>
        set((state) => ({
          config: { ...state.config, ...partial },
        })),

      setNumerator: (num, defaultAccents) =>
        set((state) => {
          const clamped = Math.max(1, Math.min(16, num))
          const nextAccents: AccentLevel[] = defaultAccents
            ? defaultAccents.slice(0, clamped)
            : Array.from({ length: clamped }, (_, i) =>
                state.config.accents[i] !== undefined ? state.config.accents[i] : i === 0 ? 3 : 1
              )
          return {
            config: {
              ...state.config,
              numerator: clamped,
              accents: nextAccents,
            },
          }
        }),

      cycleAccent: (beatIdx) => {
        const cur = get().config.accents[beatIdx] ?? 1
        // Cycle: 3 (Strong) -> 2 (Med) -> 1 (Weak) -> 0 (Mute) -> 3
        const next: AccentLevel = cur === 3 ? 2 : cur === 2 ? 1 : cur === 1 ? 0 : 3
        set((state) => {
          const copy = [...state.config.accents]
          copy[beatIdx] = next
          return { config: { ...state.config, accents: copy } }
        })
        return next
      },

      applyAccentPreset: (accents) =>
        set((state) => ({
          config: { ...state.config, accents },
        })),

      savePreset: (name) =>
        set((state) => ({
          presets: [
            ...state.presets,
            {
              id: `${Date.now()}`,
              name: name.trim(),
              config: { ...state.config },
            },
          ],
        })),

      loadPreset: (id) => {
        const found = get().presets.find((p) => p.id === id)
        if (found) {
          set({ config: { ...found.config } })
        }
      },

      deletePreset: (id) =>
        set((state) => ({
          presets: state.presets.filter((p) => p.id !== id),
        })),
    }),
    {
      name: CLICK_KEY,
      storage: createSafeStorage(),
    }
  )
)
