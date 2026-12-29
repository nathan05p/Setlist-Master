import type { LibrarySong } from '@/domain/model'
import { useLibraryStore } from '@/store/useLibraryStore'

/**
 * Saves at once, on every key pressed: with nothing left waiting, a reload, another page or another
 * window can never miss the last characters.
 */
export const saveSong = (id: string, patch: Partial<LibrarySong>) =>
  useLibraryStore.getState().updateSong(id, { ...patch, updated_at: new Date().toISOString() })
