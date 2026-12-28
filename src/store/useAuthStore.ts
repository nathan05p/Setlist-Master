import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createClient } from '@/utils/supabase/client'
import type { MusicianRole } from '@/store/useProfileStore'
import { AUTH_STORAGE_KEY } from '@/lib/storageKeys'

export interface AppAccount {
  id: string
  name: string
  email: string
  role: MusicianRole
  isVip: boolean
  provider: 'supabase' | 'local'
  avatarColor: string
  createdAt: string
  lastLoginAt: string
  passwordHash?: string
  passwordSalt?: string
}

const AVATAR_TONES = ['#354659', '#1F1F1D', '#3E463D', '#8E7334', '#5B5347', '#4D5C6B']

function makeId(prefix = 'acc'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input)
    const buf = await window.crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Minimal deterministic fallback for non-subtle contexts
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash).toString(16)
}

function makeSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(12)
    window.crypto.getRandomValues(arr)
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return Math.random().toString(36).slice(2, 14)
}

interface AuthResult {
  ok: boolean
  error?: string
  note?: string
}

interface AuthState {
  currentAccount: AppAccount | null
  savedAccounts: AppAccount[]
  authLoading: boolean
  isSupabaseReady: boolean

  hydrateSession: () => Promise<void>
  signUp: (params: {
    name: string
    email: string
    password: string
    role: MusicianRole
    isVip?: boolean
    mode?: 'auto' | 'local'
  }) => Promise<AuthResult>
  signIn: (params: {
    email: string
    password: string
  }) => Promise<AuthResult>
  switchAccount: (accountId: string) => AuthResult
  continueAsGuest: () => AppAccount
  signOut: () => Promise<void>
  toggleVip: (enabled?: boolean) => void
  removeSavedAccount: (accountId: string) => void
}

const DEMO_SEED_ACCOUNTS: AppAccount[] = []

function hasRealSupabaseConfig(): boolean {
  if (typeof process === 'undefined') return false
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  if (!url || !key) return false
  if (url.includes('abcdefghijklmnopqrst') || url.includes('your-project')) return false
  return true
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentAccount: null,
      savedAccounts: DEMO_SEED_ACCOUNTS,
      authLoading: false,
      isSupabaseReady: hasRealSupabaseConfig(),

      hydrateSession: async () => {
        try {
          if (!hasRealSupabaseConfig()) {
            set({ isSupabaseReady: false })
            return
          }
          const supabase = createClient()
          const { data } = await supabase.auth.getSession()
          const user = data.session?.user
          if (user) {
            const meta = (user.user_metadata || {}) as {
              name?: string
              role?: MusicianRole
              isVip?: boolean
            }
            const existing = get().savedAccounts.find((a) => a.email === user.email)
            const acc: AppAccount = {
              id: user.id,
              name: meta.name || existing?.name || (user.email?.split('@')[0] || 'Muzician'),
              email: user.email || '',
              role: meta.role || existing?.role || 'Music Director',
              isVip: meta.isVip ?? existing?.isVip ?? false,
              provider: 'supabase',
              avatarColor: existing?.avatarColor || AVATAR_TONES[0],
              createdAt: user.created_at || new Date().toISOString(),
              lastLoginAt: new Date().toISOString(),
            }
            const merged = [
              acc,
              ...get().savedAccounts.filter((a) => a.email.toLowerCase() !== acc.email.toLowerCase()),
            ]
            set({ currentAccount: acc, savedAccounts: merged, isSupabaseReady: true })
          }
        } catch {
          // Offline or unconfigured Supabase — local accounts remain active
        }
      },

      signUp: async ({ name, email, password, role, isVip = true, mode = 'auto' }) => {
        const cleanName = name.trim()
        const cleanEmail = email.trim().toLowerCase()
        if (!cleanName || cleanName.length < 2) {
          return { ok: false, error: 'Te rugăm să introduci un nume valid.' }
        }
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return { ok: false, error: 'Adresa de email nu este validă.' }
        }
        if (!password || password.length < 6) {
          return { ok: false, error: 'Parola trebuie să aibă cel puțin 6 caractere.' }
        }

        set({ authLoading: true })
        try {
          const existsLocal = get().savedAccounts.some(
            (a) => a.email.toLowerCase() === cleanEmail
          )
          if (existsLocal) {
            set({ authLoading: false })
            return {
              ok: false,
              error: 'Există deja un cont cu acest email. Folosește tab-ul Conectare.',
            }
          }

          let supabaseNote: string | undefined
          if (mode === 'auto' && hasRealSupabaseConfig()) {
            try {
              const supabase = createClient()
              const { data, error } = await supabase.auth.signUp({
                email: cleanEmail,
                password,
                options: {
                  data: { name: cleanName, role, isVip },
                },
              })

              if (!error && data.user) {
                const needsConfirm = !data.session
                const acc: AppAccount = {
                  id: data.user.id,
                  name: cleanName,
                  email: cleanEmail,
                  role,
                  isVip,
                  provider: 'supabase',
                  avatarColor: AVATAR_TONES[get().savedAccounts.length % AVATAR_TONES.length],
                  createdAt: new Date().toISOString(),
                  lastLoginAt: new Date().toISOString(),
                }
                set((state) => ({
                  currentAccount: acc,
                  savedAccounts: [acc, ...state.savedAccounts],
                  authLoading: false,
                }))
                return {
                  ok: true,
                  note: needsConfirm
                    ? 'Cont creat în cloud! Verifică emailul pentru confirmare — poți explora studioul imediat.'
                    : 'Cont cloud creat și autentificat!',
                }
              }
              if (error) {
                supabaseNote = 'Cont salvat local pe acest dispozitiv (Supabase indisponibil momentan).'
              }
            } catch {
              supabaseNote = 'Cont salvat local pe acest dispozitiv (mod offline).'
            }
          }

          // Local salted hash account creation
          const salt = makeSalt()
          const passwordHash = await sha256Hex(`${salt}:${password}`)
          const acc: AppAccount = {
            id: makeId('local'),
            name: cleanName,
            email: cleanEmail,
            role,
            isVip,
            provider: 'local',
            avatarColor: AVATAR_TONES[get().savedAccounts.length % AVATAR_TONES.length],
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString(),
            passwordSalt: salt,
            passwordHash,
          }

          set((state) => ({
            currentAccount: acc,
            savedAccounts: [acc, ...state.savedAccounts],
            authLoading: false,
          }))

          return {
            ok: true,
            note: supabaseNote || 'Cont creat cu succes pe acest dispozitiv.',
          }
        } finally {
          set({ authLoading: false })
        }
      },

      signIn: async ({ email, password }) => {
        const cleanEmail = email.trim().toLowerCase()
        if (!cleanEmail || !password) {
          return { ok: false, error: 'Completează emailul și parola.' }
        }
        set({ authLoading: true })
        try {
          let cloudError: 'rejected' | 'unreachable' | null = null
          // Try Supabase first when configured
          if (hasRealSupabaseConfig()) {
            try {
              const supabase = createClient()
              const { data, error } = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password,
              })
              if (!error && data.user) {
                const meta = (data.user.user_metadata || {}) as {
                  name?: string
                  role?: MusicianRole
                  isVip?: boolean
                }
                const existing = get().savedAccounts.find(
                  (a) => a.email.toLowerCase() === cleanEmail
                )
                const acc: AppAccount = {
                  id: data.user.id,
                  name: meta.name || existing?.name || cleanEmail.split('@')[0],
                  email: cleanEmail,
                  role: meta.role || existing?.role || 'Music Director',
                  isVip: meta.isVip ?? existing?.isVip ?? true,
                  provider: 'supabase',
                  avatarColor: existing?.avatarColor || AVATAR_TONES[0],
                  createdAt: data.user.created_at || new Date().toISOString(),
                  lastLoginAt: new Date().toISOString(),
                }
                set((state) => ({
                  currentAccount: acc,
                  savedAccounts: [
                    acc,
                    ...state.savedAccounts.filter((a) => a.email.toLowerCase() !== cleanEmail),
                  ],
                  authLoading: false,
                }))
                return { ok: true, note: 'Autentificat în cloud.' }
              }
              cloudError = error?.status && error.status < 500 ? 'rejected' : 'unreachable'
            } catch {
              cloudError = 'unreachable'
            }
          }

          // Local account verification
          const localAcc = get().savedAccounts.find(
            (a) => a.email.toLowerCase() === cleanEmail
          )
          if (!localAcc) {
            return {
              ok: false,
              error: 'Nu am găsit niciun cont cu acest email. Creează un cont nou.',
            }
          }
          // Without a stored hash there is nothing to check the password against
          if (!localAcc.passwordHash || !localAcc.passwordSalt) {
            return {
              ok: false,
              error:
                cloudError === 'rejected'
                  ? 'Emailul sau parola nu sunt corecte.'
                  : cloudError === 'unreachable'
                    ? 'Serverul nu răspunde. Verifică internetul și încearcă din nou.'
                    : 'Contul nu are parolă pe acest dispozitiv. Alege-l din fila Conturi.',
            }
          }
          const checkHash = await sha256Hex(`${localAcc.passwordSalt}:${password}`)
          if (checkHash !== localAcc.passwordHash) {
            return { ok: false, error: 'Parola introdusă este incorectă.' }
          }

          const updated: AppAccount = {
            ...localAcc,
            lastLoginAt: new Date().toISOString(),
          }
          set((state) => ({
            currentAccount: updated,
            savedAccounts: state.savedAccounts.map((a) => (a.id === updated.id ? updated : a)),
            authLoading: false,
          }))
          return { ok: true }
        } finally {
          set({ authLoading: false })
        }
      },

      switchAccount: (accountId) => {
        const found = get().savedAccounts.find((a) => a.id === accountId)
        if (!found) return { ok: false, error: 'Contul selectat nu mai există.' }
        const updated: AppAccount = { ...found, lastLoginAt: new Date().toISOString() }
        set((state) => ({
          currentAccount: updated,
          savedAccounts: state.savedAccounts.map((a) => (a.id === updated.id ? updated : a)),
        }))
        return { ok: true }
      },

      continueAsGuest: () => {
        const existingGuest = get().savedAccounts.find((a) => a.id === 'guest-local-studio')
        const now = new Date().toISOString()
        const guestAcc: AppAccount = existingGuest
          ? { ...existingGuest, lastLoginAt: now }
          : {
              id: 'guest-local-studio',
              name: 'Invitat Studio',
              email: 'local@setlistmaster.app',
              role: 'Music Director',
              isVip: true,
              provider: 'local',
              avatarColor: '#354659',
              createdAt: now,
              lastLoginAt: now,
            }
        set((state) => ({
          currentAccount: guestAcc,
          savedAccounts: existingGuest
            ? state.savedAccounts.map((a) => (a.id === guestAcc.id ? guestAcc : a))
            : [guestAcc, ...state.savedAccounts],
        }))
        return guestAcc
      },

      signOut: async () => {
        try {
          if (hasRealSupabaseConfig()) {
            const supabase = createClient()
            await supabase.auth.signOut()
          }
        } catch {
          // ignore offline signOut errors
        }
        set({ currentAccount: null })
      },

      toggleVip: (enabled) => {
        const current = get().currentAccount
        if (!current) return
        const nextVip = enabled !== undefined ? enabled : !current.isVip
        const updated = { ...current, isVip: nextVip }
        set((state) => ({
          currentAccount: updated,
          savedAccounts: state.savedAccounts.map((a) => (a.id === updated.id ? updated : a)),
        }))
      },

      removeSavedAccount: (accountId) => {
        set((state) => ({
          savedAccounts: state.savedAccounts.filter((a) => a.id !== accountId),
          currentAccount: state.currentAccount?.id === accountId ? null : state.currentAccount,
        }))
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: (state) => ({
        currentAccount: state.currentAccount,
        savedAccounts: state.savedAccounts,
      }),
    }
  )
)
