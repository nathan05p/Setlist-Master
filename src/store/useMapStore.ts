import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MapGroup, MapLink, Point } from '@/domain/map'
import { createSafeStorage } from '@/lib/safeStorage'
import { MAP_KEY } from '@/lib/storageKeys'

interface MapState {
  /** Only of the cards that were moved */
  places: Record<string, Point>
  groups: MapGroup[]
  links: MapLink[]
  place: (id: string, at: Point) => void
  arrangeAgain: () => void
  addGroup: (title: string) => string
  renameGroup: (id: string, title: string) => void
  /** Its programs stay */
  removeGroup: (id: string) => void
  link: (from: string, to: string) => void
  unlink: (from: string, to: string) => void
}

export const useMapStore = create<MapState>()(
  persist(
    (set) => ({
      places: {},
      groups: [],
      links: [],
      place: (id, at) => set((s) => ({ places: { ...s.places, [id]: at } })),
      arrangeAgain: () => set({ places: {} }),
      addGroup: (title) => {
        const id = `group:${crypto.randomUUID()}`
        set((s) => ({ groups: [...s.groups, { id, title }] }))
        return id
      },
      renameGroup: (id, title) =>
        set((s) => ({ groups: s.groups.map((g) => (g.id === id ? { ...g, title } : g)) })),
      removeGroup: (id) =>
        set((s) => ({
          groups: s.groups.filter((g) => g.id !== id),
          links: s.links.filter((l) => l.from !== id),
        })),
      link: (from, to) =>
        set((s) =>
          s.links.some((l) => l.from === from && l.to === to) ? s : { links: [...s.links, { from, to }] }
        ),
      unlink: (from, to) =>
        set((s) => ({ links: s.links.filter((l) => l.from !== from || l.to !== to) })),
    }),
    { name: MAP_KEY, storage: createSafeStorage(), skipHydration: true }
  )
)
