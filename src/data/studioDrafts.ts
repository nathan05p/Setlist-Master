import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import { STUDIO_DRAFTS_KEY } from '@/lib/storageKeys'

/** What was changed about the song itself, as it stands in the fields */
export interface StudioEdits {
  title?: string
  key?: string
  bpm?: string
}

/** Work in the chord studio that is not in the song yet */
export interface StudioDraft {
  /** The chart of the song when the work on it began */
  base: string
  text: string
  view: 'visual' | 'text'
  edits: StudioEdits
}

/** Kept until it is saved or given up, so that a reload or another page does not lose it */
const useStudioDrafts = create<{ drafts: Record<string, StudioDraft> }>()(
  persist(() => ({ drafts: {} }), {
    name: STUDIO_DRAFTS_KEY,
    storage: createSafeStorage({ area: () => sessionStorage }),
  })
)

export const draftOf = (id: string): StudioDraft | undefined => useStudioDrafts.getState().drafts[id]

export const keepDraft = (id: string, draft: StudioDraft) =>
  useStudioDrafts.setState(({ drafts }) => ({ drafts: { ...drafts, [id]: draft } }))

export function dropDraft(id: string) {
  if (!draftOf(id)) return
  useStudioDrafts.setState(({ drafts }) => ({
    drafts: Object.fromEntries(Object.entries(drafts).filter(([key]) => key !== id)),
  }))
}
