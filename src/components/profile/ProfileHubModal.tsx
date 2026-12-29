'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  AVATAR_GRADIENTS,
  AvatarBgId,
  AvatarMode,
  ROLE_OPTIONS,
  useProfileStore,
} from '@/store/useProfileStore'
import { usePcoStore } from '@/store/usePcoStore'
import { checkPcoStatus } from '@/lib/pcoApi'
import { MusicianAvatar, RolePixelIcon } from '@/components/profile/MusicianCharacterSvg'
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  Link2,
  Music,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Center-crops and compresses an uploaded image file to a crisp 256×256 JPEG data URL
 * so localStorage persistence stays lightweight and instant.
 */
function resizeImageToAvatar(file: File, targetSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = targetSize
        canvas.height = targetSize
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas unavailable'))
          return
        }
        const side = Math.min(img.width, img.height)
        const sx = (img.width - side) / 2
        const sy = (img.height - side) / 2
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize)
        resolve(canvas.toDataURL('image/jpeg', 0.88))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

interface ProfileHubModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenPcoDashboard?: () => void
  onSaved?: () => void
}

export function ProfileHubModal({
  open,
  onOpenChange,
  onOpenPcoDashboard,
  onSaved,
}: ProfileHubModalProps) {
  const {
    name,
    role,
    avatarMode,
    avatarBg,
    customPhoto,
    updateProfile,
    setCustomPhoto,
    clearCustomPhoto,
    completeSetup,
  } = useProfileStore()
  const { appId, appSecret, serverConnected, orgName, setServerStatus } = usePcoStore()
  const [isPcoDisabled, setIsPcoDisabled] = useState(false)
  const isPcoConnected = !isPcoDisabled && (serverConnected || !!(appId && appSecret))

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState(false)

  const displayRole = ROLE_OPTIONS.find((r) => r.id === role)?.label || role

  useEffect(() => {
    if (!open) return
    checkPcoStatus()
      .then((res) => {
        setIsPcoDisabled(res.source === 'disabled')
        if (res.configured) {
          setServerStatus(true, res.orgName || null)
        }
      })
      .catch(() => {})
  }, [open, setServerStatus])

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setUploadError('Alege o imagine JPG, PNG sau WebP.')
      return
    }
    try {
      setUploadError(null)
      const dataUrl = await resizeImageToAvatar(file, 256)
      setCustomPhoto(dataUrl)
    } catch {
      setUploadError('Imaginea nu a putut fi citită. Încearcă alta.')
    }
  }

  const handleModeClick = (mode: AvatarMode) => {
    if (mode === 'photo' && !customPhoto) {
      fileInputRef.current?.click()
      return
    }
    updateProfile({ avatarMode: mode })
  }

  const handleDone = () => {
    completeSetup()
    setSavedToast(true)
    setTimeout(() => {
      setSavedToast(false)
      onOpenChange(false)
      onSaved?.()
    }, 180)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[540px] w-[94vw] max-h-[90vh] p-0 bg-[#FAF9F6] text-[#1A1A18] border border-[#DFDDD5] rounded-[28px] overflow-hidden flex flex-col shadow-[0_28px_80px_rgba(24,26,22,0.22)]"
      >
        <DialogTitle className="sr-only">Profil și integrări</DialogTitle>

        {/* Hidden native image picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoSelect}
          className="hidden"
        />

        {/* ==================== HEADER: LIVE AVATAR & INLINE NAME ==================== */}
        <div className="relative px-6 pt-6 pb-5 bg-[#F5F4F0] border-b border-[#E4E1D9] overflow-hidden shrink-0">

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-white hover:bg-[#ECE9E2] border border-[#E2E0D8] text-[#6C6961] hover:text-[#1A1A18] flex items-center justify-center transition-colors shadow-xs"
            title="Închide"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex items-center gap-4">
            {/* Clickable Avatar with quick upload overlay */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative rounded-full shrink-0 focus:outline-none"
              title="Încarcă o fotografie"
            >
              <MusicianAvatar size="xl" className="ring-4 ring-white shadow-lg" />
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#1F1F1D] group-hover:bg-[#354659] text-white border-2 border-[#F5F4F0] flex items-center justify-center shadow-md transition-colors">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            <div className="flex-1 min-w-0 pr-8">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#E2E0D8] text-[#4A4944] text-[12px] font-bold mb-1.5 shadow-2xs">
                <RolePixelIcon role={role} className="w-3.5 h-3.5 text-[#354659]" />
                <span>{displayRole}</span>
              </div>

              <input aria-label="Numele tău"
                value={name}
                onChange={(e) => updateProfile({ name: e.target.value })}
                placeholder="Numele tău"
                className="block w-full bg-transparent text-xl font-extrabold tracking-tight text-[#1A1A18] placeholder:text-[#A4A8A0] border-b border-transparent hover:border-[#DFDDD5] focus:border-[#1F1F1D] focus:outline-none pb-0.5 transition-colors"
              />
              <p className="text-[12px] text-[#6C6961] mt-1">
                Apasă pe nume ca să-l schimbi sau pe imagine ca să încarci o fotografie
              </p>
            </div>
          </div>
        </div>

        {/* ==================== SCROLLABLE BODY ==================== */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF9F6]">
          {/* Section 1: Avatar Style (Initials / Role Icon / Photo) */}
          <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1A1A18]">Imagine de profil</span>
              {customPhoto && (
                <button
                  type="button"
                  onClick={clearCustomPhoto}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#6C6961] hover:text-[#A33E2F] transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Șterge fotografia
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F5F4F0] border border-[#E4E1D9]">
              {(
                [
                  { id: 'initials', label: 'Inițiale', icon: Type },
                  { id: 'role', label: 'Rol', icon: Music },
                  { id: 'photo', label: customPhoto ? 'Fotografie' : 'Încarcă', icon: ImagePlus },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon
                const active = avatarMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleModeClick(opt.id)}
                    className={cn(
                      'h-9 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all',
                      active
                        ? 'bg-white text-[#1A1A18] shadow-xs ring-1 ring-black/5'
                        : 'text-[#6C6961] hover:text-[#1A1A18]'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                )
              })}
            </div>

            {uploadError && (
              <p className="text-[12px] font-medium text-[#A33E2F]">{uploadError}</p>
            )}

            {/* Accent Color Swatches (for Initials & Role Icon) or Change Photo button */}
            {avatarMode === 'photo' && customPhoto ? (
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[12px] text-[#6C6961]">
                  Salvată pe acest dispozitiv
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F5F4F0] hover:bg-[#E7E6DF] border border-[#E2E0D8] text-[#1A1A18] text-xs font-bold transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#4A4944]" />
                  Schimbă fotografia
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-[12px] font-semibold text-[#6C6961]">Fundal</span>
                <div className="flex items-center gap-2">
                  {(Object.keys(AVATAR_GRADIENTS) as AvatarBgId[]).map((bgId) => {
                    const g = AVATAR_GRADIENTS[bgId]
                    const active = avatarBg === bgId
                    return (
                      <button
                        key={bgId}
                        type="button"
                        onClick={() => updateProfile({ avatarBg: bgId })}
                        title={g.label}
                        className={cn(
                          'w-6 h-6 rounded-full transition-all flex items-center justify-center',
                          active
                            ? 'ring-2 ring-offset-2 ring-[#1F1F1D] scale-110'
                            : 'hover:scale-105 opacity-90 hover:opacity-100'
                        )}
                        style={{
                          background: `linear-gradient(135deg, ${g.from}, ${g.to})`,
                        }}
                      >
                        {active && <Check className="w-3 h-3 text-white stroke-[3]" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Band Role */}
          <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4 shadow-xs space-y-2.5">
            <span className="text-xs font-bold text-[#1A1A18] block">Rol în echipă</span>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_OPTIONS.map((r) => {
                const active = role === r.id
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => updateProfile({ role: r.id })}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-center transition-all',
                      active
                        ? 'bg-[#1F1F1D] border-[#1F1F1D] text-white shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E4E1D9] text-[#1A1A18] hover:border-[#C8CBC2] hover:bg-white'
                    )}
                  >
                    <RolePixelIcon
                      role={r.id}
                      className={cn('w-4 h-4', active ? 'text-[#D9CCA8]' : 'text-[#4A4944]')}
                    />
                    <span className="text-[12px] font-bold leading-tight">{r.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Section 3: Planning Center Services */}
          {onOpenPcoDashboard && (
            <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4 shadow-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EDF0EC] border border-[#C6D9C7] flex items-center justify-center text-[#4A4944] shrink-0">
                  <Link2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-extrabold text-[#1A1A18]">
                      Planning Center
                    </h3>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold',
                        isPcoConnected
                          ? 'bg-[#EDF0EC] text-[#3E463D] border border-[#9BB099]'
                          : 'bg-[#F5F4F0] text-[#6C6961] border border-[#DFDDD5]'
                      )}
                    >
                      {isPcoConnected && <CheckCircle2 className="w-2.5 h-2.5 text-[#4A4944]" />}
                      {isPcoConnected ? orgName || 'Conectat' : 'Neconectat'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6C6961] truncate mt-0.5">
                    Programe, echipe, versuri și ChordPro
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onOpenPcoDashboard()
                }}
                className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-white text-xs font-bold shadow-xs transition-all active:scale-95"
              >
                <span>{isPcoConnected ? 'Deschide' : 'Conectează'}</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-75" />
              </button>
            </div>
          )}
        </div>

        {/* ==================== FOOTER ==================== */}
        <div className="px-5 py-3.5 bg-[#F5F4F0] border-t border-[#E4E1D9] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDone}
            className={cn(
              'h-9 px-5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-xs transition-all active:scale-95',
              savedToast ? 'bg-[#3E463D]' : 'bg-[#1F1F1D] hover:bg-[#354659]'
            )}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{savedToast ? 'Salvat' : 'Gata'}</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
