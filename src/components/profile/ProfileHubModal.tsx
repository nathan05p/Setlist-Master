'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  AVATAR_GRADIENTS,
  AvatarBgId,
  AvatarMode,
  ROLE_LABELS_EN,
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
  const isPcoConnected = serverConnected || !!(appId && appSecret)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState(false)

  const activeGrad = AVATAR_GRADIENTS[avatarBg] || AVATAR_GRADIENTS.espresso
  const displayRole = ROLE_LABELS_EN[role] || role

  useEffect(() => {
    if (!open) return
    checkPcoStatus()
      .then((res) => {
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
      setUploadError('Please select an image file (JPG, PNG, WebP).')
      return
    }
    try {
      setUploadError(null)
      const dataUrl = await resizeImageToAvatar(file, 256)
      setCustomPhoto(dataUrl)
    } catch {
      setUploadError('Could not process that image. Try another photo.')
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
        className="max-w-[540px] w-[94vw] max-h-[90vh] p-0 bg-[#FAF9F6] text-[#2F312E] border border-[#D8DAD3] rounded-[28px] overflow-hidden flex flex-col shadow-[0_28px_80px_rgba(24,26,22,0.22)]"
      >
        <DialogTitle className="sr-only">Profile &amp; Integrations</DialogTitle>

        {/* Hidden native image picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoSelect}
          className="hidden"
        />

        {/* ==================== HEADER: LIVE AVATAR & INLINE NAME ==================== */}
        <div className="relative px-6 pt-6 pb-5 bg-[#F3F2EC] border-b border-[#E4E5DD] overflow-hidden shrink-0">
          <div
            className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-25 transition-colors duration-300"
            style={{ background: activeGrad.from }}
          />

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-white hover:bg-[#ECECE4] border border-[#E2E4DC] text-[#747A74] hover:text-[#2F312E] flex items-center justify-center transition-colors shadow-xs"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex items-center gap-4">
            {/* Clickable Avatar with quick upload overlay */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative rounded-full shrink-0 focus:outline-none"
              title="Upload custom photo"
            >
              <MusicianAvatar size="xl" className="ring-4 ring-white shadow-lg" />
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#2F312E] group-hover:bg-[#E85A3C] text-white border-2 border-[#F3F2EC] flex items-center justify-center shadow-md transition-colors">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            <div className="flex-1 min-w-0 pr-8">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#E2E4DC] text-[#566246] text-[11px] font-bold mb-1.5 shadow-2xs">
                <RolePixelIcon role={role} className="w-3.5 h-3.5 text-[#E85A3C]" />
                <span>{displayRole}</span>
              </div>

              <input
                value={name}
                onChange={(e) => updateProfile({ name: e.target.value })}
                placeholder="Your Name"
                className="block w-full bg-transparent text-xl font-extrabold tracking-tight text-[#2F312E] placeholder:text-[#A4A8A0] border-b border-transparent hover:border-[#D8DAD3] focus:border-[#2F312E] focus:outline-none pb-0.5 transition-colors"
              />
              <p className="text-[11px] text-[#747A74] mt-1">
                Click your name to edit or tap the avatar to upload a photo
              </p>
            </div>
          </div>
        </div>

        {/* ==================== SCROLLABLE BODY ==================== */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF9F6]">
          {/* Section 1: Avatar Style (Initials / Role Icon / Photo) */}
          <div className="rounded-2xl border border-[#E2E4DC] bg-white p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2F312E]">Profile Icon</span>
              {customPhoto && (
                <button
                  type="button"
                  onClick={clearCustomPhoto}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#878E88] hover:text-[#E85A3C] transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove photo
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F3F2EC] border border-[#E4E5DD]">
              {(
                [
                  { id: 'initials', label: 'Initials', icon: Type },
                  { id: 'role', label: 'Role Icon', icon: Music },
                  { id: 'photo', label: customPhoto ? 'My Photo' : 'Upload Photo', icon: ImagePlus },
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
                        ? 'bg-white text-[#2F312E] shadow-xs ring-1 ring-black/5'
                        : 'text-[#747A74] hover:text-[#2F312E]'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                )
              })}
            </div>

            {uploadError && (
              <p className="text-[11px] font-medium text-[#E85A3C]">{uploadError}</p>
            )}

            {/* Accent Color Swatches (for Initials & Role Icon) or Change Photo button */}
            {avatarMode === 'photo' && customPhoto ? (
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] text-[#747A74]">
                  Saved locally as a crisp 256×256 avatar
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F3F2EC] hover:bg-[#E7E6DF] border border-[#E2E4DC] text-[#2F312E] text-xs font-bold transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#566246]" />
                  Change Photo
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-[11px] font-semibold text-[#747A74]">Background</span>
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
                            ? 'ring-2 ring-offset-2 ring-[#2F312E] scale-110'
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
          <div className="rounded-2xl border border-[#E2E4DC] bg-white p-4 shadow-xs space-y-2.5">
            <span className="text-xs font-bold text-[#2F312E] block">Band Role</span>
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
                        ? 'bg-[#2F312E] border-[#2F312E] text-white shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E4E5DD] text-[#2F312E] hover:border-[#C8CBC2] hover:bg-white'
                    )}
                  >
                    <RolePixelIcon
                      role={r.id}
                      className={cn('w-4 h-4', active ? 'text-[#F7CB15]' : 'text-[#566246]')}
                    />
                    <span className="text-[11px] font-bold leading-tight">{r.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Section 3: Planning Center Services */}
          {onOpenPcoDashboard && (
            <div className="rounded-2xl border border-[#E2E4DC] bg-white p-4 shadow-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EEF4EE] border border-[#C6D9C7] flex items-center justify-center text-[#566246] shrink-0">
                  <Link2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-extrabold text-[#2F312E]">
                      Planning Center
                    </h3>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold',
                        isPcoConnected
                          ? 'bg-[#EEF4EE] text-[#465138] border border-[#A4C2A5]'
                          : 'bg-[#F3F2EC] text-[#747A74] border border-[#D8DAD3]'
                      )}
                    >
                      {isPcoConnected && <CheckCircle2 className="w-2.5 h-2.5 text-[#566246]" />}
                      {isPcoConnected ? orgName || 'Connected' : 'Not Connected'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#747A74] truncate mt-0.5">
                    Plans, team schedules, lyrics &amp; ChordPro sync
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onOpenPcoDashboard()
                }}
                className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#566246] hover:bg-[#465138] text-white text-xs font-bold shadow-xs transition-all active:scale-95"
              >
                <span>{isPcoConnected ? 'Open' : 'Connect'}</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-75" />
              </button>
            </div>
          )}
        </div>

        {/* ==================== FOOTER ==================== */}
        <div className="px-5 py-3.5 bg-[#F3F2EC] border-t border-[#E4E5DD] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDone}
            className={cn(
              'h-9 px-5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-xs transition-all active:scale-95',
              savedToast ? 'bg-[#566246]' : 'bg-[#2F312E] hover:bg-[#1F211E]'
            )}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{savedToast ? 'Saved' : 'Done'}</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
