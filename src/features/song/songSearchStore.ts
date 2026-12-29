import { create } from 'zustand'

/** The search stays while songs are opened one after another; it is not kept for the next session. */
export const useSongSearch = create<{ query: string; lastOpened: string | null }>(() => ({
  query: '',
  lastOpened: null,
}))
