'use client'

import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuthStore } from '@/store/useAuthStore'
import { ROLE_OPTIONS, useProfileStore, getInitials, type MusicianRole } from '@/store/useProfileStore'
import { confirmDelete } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'
import {
  ArrowRight,
  Cloud,
  HardDrive,
  Sparkles,
  Trash2,
  UserPlus,
  LogIn,
  Users,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

interface AuthModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: 'accounts' | 'signin' | 'signup'
  onAuthenticated?: () => void
}

export function AuthModal({
  open,
  onOpenChange,
  initialTab = 'accounts',
  onAuthenticated,
}: AuthModalProps) {
  const {
    savedAccounts,
    currentAccount,
    authLoading,
    isSupabaseReady,
    signUp,
    signIn,
    switchAccount,
    continueAsGuest,
    removeSavedAccount,
  } = useAuthStore()
  const { updateProfile, completeSetup } = useProfileStore()

  const [tab, setTab] = useState<'accounts' | 'signin' | 'signup'>(initialTab)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<MusicianRole>('Music Director')
  const [enableVip, setEnableVip] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setError(null)
      setNotice(null)
      if (initialTab === 'accounts' && savedAccounts.length === 0) {
        setTab('signup')
      } else {
        setTab(initialTab)
      }
    }
  }, [open, initialTab, savedAccounts.length])

  const finalizeEnter = (accName: string, accRole: MusicianRole) => {
    updateProfile({ name: accName, role: accRole })
    completeSetup()
    onOpenChange(false)
    onAuthenticated?.()
  }

  const handleGuestContinue = () => {
    setError(null)
    const guest = continueAsGuest()
    finalizeEnter(guest.name, guest.role)
  }

  const handleSelectAccount = (id: string) => {
    setError(null)
    const target = savedAccounts.find((a) => a.id === id)
    const res = switchAccount(id)
    if (!res.ok) {
      setError(res.error || 'Nu am putut comuta contul.')
      return
    }
    if (target) {
      finalizeEnter(target.name, target.role)
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    const res = await signIn({ email, password })
    if (!res.ok) {
      setError(res.error || 'Autentificarea a eșuat.')
      return
    }
    const acc = useAuthStore.getState().currentAccount
    if (acc) {
      finalizeEnter(acc.name, acc.role)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    const res = await signUp({
      name,
      email,
      password,
      role,
      isVip: enableVip,
    })
    if (!res.ok) {
      setError(res.error || 'Crearea contului a eșuat.')
      return
    }
    if (res.note) {
      setNotice(res.note)
    }
    const acc = useAuthStore.getState().currentAccount
    if (acc) {
      setTimeout(() => {
        finalizeEnter(acc.name, acc.role)
      }, res.note ? 450 : 120)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeButtonClassName="top-4 right-4 text-[#FAF9F6]/80 hover:text-white hover:bg-white/12"
        className="sm:max-w-[460px] p-0 overflow-hidden rounded-[26px] border border-[#DFDDD5] bg-[#FAF9F6] text-[#1A1A18] shadow-[0_32px_80px_-20px_rgba(26,26,24,0.45)]"
      >
        {/* Top Obsidian Header Strip */}
        <div className="bg-[#1F1F1D] text-[#FAF9F6] px-6 pt-6 pb-5 border-b border-white/10">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-extrabold tracking-[-0.03em] text-[#FAF9F6] text-left">
              {tab === 'accounts'
                ? 'Alege contul tău'
                : tab === 'signin'
                  ? 'Bine ai revenit'
                  : 'Creează un cont'}
            </DialogTitle>
            <p className="flex items-center gap-1.5 text-[13px] text-[#C8C5BA]">
              {isSupabaseReady ? (
                <Cloud aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <HardDrive aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              )}
              {isSupabaseReady
                ? 'Contul este în cloud. Tablele rămân pe acest dispozitiv.'
                : 'Contul și tablele rămân doar pe acest dispozitiv.'}
            </p>
          </DialogHeader>

          {/* Segmented Mode Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-1 p-1 rounded-full bg-white/[0.07] border border-white/10">
            <button
              type="button"
              aria-pressed={tab === 'accounts'}
              onClick={() => {
                setTab('accounts')
                setError(null)
              }}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 h-10 rounded-full text-[13px] font-bold transition-colors',
                tab === 'accounts'
                  ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                  : 'text-[#C8C5BA] hover:text-white'
              )}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Conturi</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === 'signin'}
              onClick={() => {
                setTab('signin')
                setError(null)
              }}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 h-10 rounded-full text-[13px] font-bold transition-colors',
                tab === 'signin'
                  ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                  : 'text-[#C8C5BA] hover:text-white'
              )}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Intră</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === 'signup'}
              onClick={() => {
                setTab('signup')
                setError(null)
              }}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 h-10 rounded-full text-[13px] font-bold transition-colors',
                tab === 'signup'
                  ? 'bg-[#FAF9F6] text-[#1F1F1D]'
                  : 'text-[#C8C5BA] hover:text-white'
              )}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Cont nou</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#9E473E]/10 border border-[#9E473E]/25 text-[#7F2F28] text-[12.5px] font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div role="status" className="mb-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#3E463D]/10 border border-[#3E463D]/25 text-[#2E352D] text-[12.5px] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {/* TAB 1: ACCOUNT PICKER */}
          {tab === 'accounts' && (
            <div className="space-y-3">
              {savedAccounts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFDDD5] bg-[#F5F4F0] p-6 text-center">
                  <p className="text-[14px] font-bold text-[#1A1A18]">
                    Nu există încă conturi salvate
                  </p>
                  <p className="text-[12.5px] text-[#6C6961] mt-1">
                    Creează primul tău cont ca să accesezi tablele, mesajele și OpenDAW.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('signup')}
                    className="mt-4 inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12.5px] font-bold transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Creează primul cont</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {savedAccounts.map((acc) => {
                      const isActive = currentAccount?.id === acc.id
                      return (
                        <div
                          key={acc.id}
                          className={cn(
                            'group flex items-center gap-3 p-3 rounded-2xl border transition-all',
                            isActive
                              ? 'bg-[#ECE9E2] border-[#1F1F1D]/30'
                              : 'bg-white border-[#DFDDD5] hover:border-[#354659]'
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectAccount(acc.id)}
                            className="flex-1 flex items-center gap-3 text-left min-w-0"
                          >
                            <div
                              className="w-10 h-10 rounded-full flex items-center justify-center text-[#FAF9F6] font-extrabold text-[13px] shrink-0"
                              style={{ backgroundColor: acc.avatarColor }}
                            >
                              {getInitials(acc.name)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="text-[14px] font-bold text-[#1A1A18] truncate">
                                  {acc.name}
                                </p>
                                {acc.isVip && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#8E7334]/15 text-[#6B5520] text-[11px] font-mono font-bold uppercase">
                                    VIP
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-[#6C6961] truncate">
                                {acc.role} · {acc.email}
                              </p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#6C6961] group-hover:text-[#1F1F1D] group-hover:translate-x-0.5 transition-all shrink-0" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              confirmDelete({
                                title: `Elimini contul „${acc.name}”?`,
                                description:
                                  acc.provider === 'supabase'
                                    ? 'Dispare din lista de pe acest dispozitiv. Te poți autentifica din nou oricând.'
                                    : 'Contul există doar pe acest dispozitiv și nu poate fi recuperat.',
                                confirmLabel: 'Elimină',
                                onConfirm: () => removeSavedAccount(acc.id),
                              })
                            }
                            aria-label={`Elimină contul ${acc.name}`}
                            title="Șterge contul de pe acest dispozitiv"
                            className="p-2.5 rounded-full text-[#6C6961] hover:text-[#8A3226] hover:bg-[#9E473E]/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab('signup')}
                    className="w-full h-11 rounded-full border border-dashed border-[#DFDDD5] hover:border-[#1F1F1D] text-[12.5px] font-bold text-[#354659] hover:text-[#1A1A18] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Adaugă un cont nou</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* TAB 2: SIGN IN */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-3.5">
              <div>
                <label htmlFor="auth-email" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                  Email
                </label>
                <input
                  id="auth-email"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nume@echipa.ro"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[14px] text-[#1A1A18] placeholder:text-[#706E67] focus:border-[#354659]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                  Parolă
                </label>
                <input
                  id="auth-password"
                  autoComplete="current-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[14px] text-[#1A1A18] placeholder:text-[#706E67] focus:border-[#354659]"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full h-11 mt-2 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{authLoading ? 'Se verifică...' : 'Intră în Studio Hub'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-[12px] text-[#6C6961] pt-1">
                Nu ai cont încă?{' '}
                <button
                  type="button"
                  onClick={() => setTab('signup')}
                  className="font-bold text-[#1A1A18] underline underline-offset-4 hover:text-[#354659]"
                >
                  Creează unul gratuit
                </button>
              </p>
            </form>
          )}

          {/* TAB 3: SIGN UP */}
          {tab === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-3">
              <div>
                <label htmlFor="auth-name" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                  Nume complet
                </label>
                <input
                  id="auth-name"
                  autoComplete="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ex: Andrei Popa"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[13.5px] text-[#1A1A18] placeholder:text-[#706E67] focus:border-[#354659]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-new-email" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                    Email
                  </label>
                  <input
                    id="auth-new-email"
                    autoComplete="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nume@echipa.ro"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[13.5px] text-[#1A1A18] placeholder:text-[#706E67] focus:border-[#354659]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-new-password" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                    Parolă (min. 6)
                  </label>
                  <input
                    id="auth-new-password"
                    autoComplete="new-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[13.5px] text-[#1A1A18] placeholder:text-[#706E67] focus:border-[#354659]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-role" className="block text-[13px] font-bold text-[#4A4944] mb-1.5">
                  Rol în echipă
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as MusicianRole)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#DFDDD5] text-[13.5px] text-[#1A1A18] focus:border-[#354659]"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Optional VIP Access Preview for OpenDAW */}
              <button
                type="button"
                role="switch"
                aria-checked={enableVip}
                onClick={() => setEnableVip((v) => !v)}
                className={cn(
                  'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors',
                  enableVip
                    ? 'bg-[#8E7334]/10 border-[#8E7334]/35 text-[#1A1A18]'
                    : 'bg-[#F5F4F0] border-[#DFDDD5] text-[#6C6961]'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className={cn('w-4 h-4', enableVip ? 'text-[#8E7334]' : 'text-[#A5A29A]')} />
                  <div>
                    <p className="text-[12px] font-bold leading-tight">
                      Include acces VIP · OpenDAW Studio
                    </p>
                    <p className="text-[11px] opacity-75">
                      Mixer multitrack, MIDI Piano Roll, Stems & export WAV
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'w-4 h-4 rounded-full border flex items-center justify-center shrink-0',
                    enableVip
                      ? 'bg-[#8E7334] border-[#8E7334]'
                      : 'border-[#A5A29A]'
                  )}
                >
                  {enableVip && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </button>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full h-11 mt-1 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{authLoading ? 'Se creează contul...' : 'Creează cont & intră în Hub'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Instant Guest Access Bar */}
          <div className="mt-5 pt-4 border-t border-[#DFDDD5]/90 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleGuestContinue}
              className="w-full h-10 rounded-full border border-[#DFDDD5] bg-[#F5F4F0] hover:bg-[#ECE9E2] hover:border-[#354659]/40 text-[#1A1A18] text-[12.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Continuă ca invitat</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#354659]" />
            </button>
            <p className="text-center text-[11px] text-[#706E67]">
              Poți crea un cont oricând, mai târziu.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
