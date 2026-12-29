import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import { LIBRARY_KEY } from '@/lib/storageKeys'
import type { Song } from '@/types/database'

const generateId = () => Math.random().toString(36).substring(2, 15)

export interface LibraryState {
  songs: Song[]
  /** Returns the id of the new song */
  addSong: (song: Omit<Song, 'id'>) => string
  updateSong: (id: string, attrs: Partial<Song>) => void
  /** Only takes it out of the library; `deleteSong` also takes it out of the programs */
  removeSong: (id: string) => void

  customDraggables: Record<string, string[]>
  addCustomDraggable: (category: string, item: string) => void
}

/** What a song starts with when only some of it is known */
export const newSong = (from: Partial<Song> & { title: string }): Omit<Song, 'id'> => {
  const now = new Date().toISOString()
  return {
    user_id: 'local',
    original_key: '',
    tempo: null,
    time_signature: null,
    chart: '',
    notes: '',
    has_track: false,
    track_url: null,
    created_at: now,
    updated_at: now,
    ...from,
  }
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set) => ({
      songs: [],
      customDraggables: {},

      addSong: (song) => {
        const id = generateId()
        set((state) => ({ songs: [...state.songs, { ...song, id }] }))
        return id
      },

      updateSong: (id, attrs) =>
        set((state) => ({
          songs: state.songs.map((song) => (song.id === id ? { ...song, ...attrs } : song)),
        })),

      removeSong: (id) =>
        set((state) => ({ songs: state.songs.filter((song) => song.id !== id) })),

      addCustomDraggable: (category, item) =>
        set((state) => ({
          customDraggables: {
            ...state.customDraggables,
            [category]: [...(state.customDraggables[category] || []), item],
          },
        })),
    }),
    {
      name: LIBRARY_KEY,
      storage: createSafeStorage({
        readFirst: true,
        // `persist` itself drops another version without a word
        accepts: ({ state, version }) => version === 0 && Array.isArray(state.songs),
      }),
      // Read back by bootData, once the old data has been moved here
      skipHydration: true,
      partialize: ({ songs, customDraggables }) => ({ songs, customDraggables }),
    }
  )
)
