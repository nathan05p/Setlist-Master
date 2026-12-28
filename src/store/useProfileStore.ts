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
  { id: 'Chitarist', label: 'Chitarist' },
  { id: 'Clăpar', label: 'Clape' },
  { id: 'Bassist', label: 'Basist' },
  { id: 'Toboșar', label: 'Tobe' },
  { id: 'Mixerist / Sunetist', label: 'Sunet' },
  { id: 'Producător', label: 'Producător' },
]

export const AVATAR_GRADIENTS: Record<AvatarBgId, { label: string; from: string; to: string }> = {
  coral: { label: 'Coral', from: '#E85A3C', to: '#F5916B' },
  sky: { label: 'Turcoaz', from: '#2E8FA8', to: '#76BED0' },
  sage: { label: 'Verde', from: '#566246', to: '#8CA78A' },
  amber: { label: 'Chihlimbar', from: '#C88D0A', to: '#F2BE32' },
  plum: { label: 'Prună', from: '#574278', to: '#9474AD' },
  espresso: { label: 'Grafit', from: '#2F312E', to: '#5A5E56' },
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
