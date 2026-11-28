import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type MusicianRole =
  | 'Worship Leader'
  | 'Music Director'
  | 'Chitarist'
  | 'Vocalist'
  | 'Clăpar'
  | 'Toboșar'
  | 'Bassist'
  | 'Mixerist / Sunetist'
  | 'Producător'

export type AvatarMode = 'initials' | 'role' | 'photo'
export type AvatarBgId = 'coral' | 'sky' | 'sage' | 'amber' | 'plum' | 'espresso'

export const ROLE_OPTIONS: { id: MusicianRole; label: string }[] = [
  { id: 'Worship Leader', label: 'Worship Leader' },
  { id: 'Music Director', label: 'Music Director' },
  { id: 'Vocalist', label: 'Vocalist' },
  { id: 'Chitarist', label: 'Guitarist' },
  { id: 'Clăpar', label: 'Keys' },
  { id: 'Bassist', label: 'Bassist' },
  { id: 'Toboșar', label: 'Drummer' },
  { id: 'Mixerist / Sunetist', label: 'Sound Engineer' },
  { id: 'Producător', label: 'Producer' },
]

export const ROLE_LABELS_EN: Record<MusicianRole, string> = Object.fromEntries(
  ROLE_OPTIONS.map((r) => [r.id, r.label])
) as Record<MusicianRole, string>

export const AVATAR_GRADIENTS: Record<AvatarBgId, { label: string; from: string; to: string }> = {
  coral: { label: 'Coral', from: '#E85A3C', to: '#F5916B' },
  sky: { label: 'Sky', from: '#2E8FA8', to: '#76BED0' },
  sage: { label: 'Sage', from: '#566246', to: '#8CA78A' },
  amber: { label: 'Amber', from: '#C88D0A', to: '#F2BE32' },
  plum: { label: 'Plum', from: '#574278', to: '#9474AD' },
  espresso: { label: 'Charcoal', from: '#2F312E', to: '#5A5E56' },
}

export function getInitials(name: string): string {
  const cleaned = (name || '').trim()
  if (!cleaned) return 'MD'
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export interface MusicianProfile {
  name: string
  role: MusicianRole
  avatarMode: AvatarMode
  avatarBg: AvatarBgId
  customPhoto: string | null
  hasCompletedSetup: boolean
}

interface ProfileStoreState extends MusicianProfile {
  updateProfile: (partial: Partial<MusicianProfile>) => void
  setCustomPhoto: (dataUrl: string) => void
  clearCustomPhoto: () => void
  completeSetup: () => void
}

export const useProfileStore = create<ProfileStoreState>()(
  persist(
    (set) => ({
      name: 'Music Director',
      role: 'Music Director',
      avatarMode: 'initials',
      avatarBg: 'espresso',
      customPhoto: null,
      hasCompletedSetup: false,

      updateProfile: (partial) => set((state) => ({ ...state, ...partial })),

      setCustomPhoto: (dataUrl) =>
        set({
          customPhoto: dataUrl,
          avatarMode: 'photo',
        }),

      clearCustomPhoto: () =>
        set((state) => ({
          customPhoto: null,
          avatarMode: state.avatarMode === 'photo' ? 'initials' : state.avatarMode,
        })),

      completeSetup: () => set({ hasCompletedSetup: true }),
    }),
    {
      name: 'setlist-musician-profile-v2',
    }
  )
)
