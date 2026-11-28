'use client'

import React from 'react'
import {
  AVATAR_GRADIENTS,
  AvatarBgId,
  AvatarMode,
  MusicianRole,
  getInitials,
  useProfileStore,
} from '@/store/useProfileStore'
import {
  AudioLines,
  Drum,
  Flame,
  Guitar,
  Headphones,
  Mic2,
  Music,
  Piano,
  Sliders,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Clean, crisp vector Role Icon (Lucide) matching the Warm Studio UI.
 */
export function RolePixelIcon({
  role,
  className,
}: {
  role: MusicianRole
  className?: string
}) {
  const iconProps = { className: cn('w-4 h-4 shrink-0', className), strokeWidth: 2 }

  switch (role) {
    case 'Worship Leader':
      return <Flame {...iconProps} />
    case 'Chitarist':
      return <Guitar {...iconProps} />
    case 'Bassist':
      return <AudioLines {...iconProps} />
    case 'Vocalist':
      return <Mic2 {...iconProps} />
    case 'Clăpar':
      return <Piano {...iconProps} />
    case 'Toboșar':
      return <Drum {...iconProps} />
    case 'Mixerist / Sunetist':
      return <Sliders {...iconProps} />
    case 'Producător':
      return <Headphones {...iconProps} />
    default:
      return <Music {...iconProps} />
  }
}

interface MusicianAvatarProps {
  name?: string
  role?: MusicianRole
  avatarMode?: AvatarMode
  avatarBg?: AvatarBgId
  customPhoto?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

/**
 * Minimalist circular Profile Avatar supporting:
 * 1. Custom uploaded photo (`photo`)
 * 2. Band Role vector icon (`role`)
 * 3. Clean typographic initials (`initials`)
 */
export function MusicianAvatar({
  name,
  role,
  avatarMode,
  avatarBg,
  customPhoto,
  size = 'md',
  className,
}: MusicianAvatarProps) {
  const store = useProfileStore()

  const activeName = name ?? store.name
  const activeRole = role ?? store.role
  const activeMode = avatarMode ?? store.avatarMode
  const activeBg = avatarBg ?? store.avatarBg
  const activePhoto = customPhoto !== undefined ? customPhoto : store.customPhoto

  const grad = AVATAR_GRADIENTS[activeBg] || AVATAR_GRADIENTS.espresso
  const initials = getInitials(activeName)

  const sizeMap = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-2xl',
  }

  const iconSizeMap = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
    xl: 'w-9 h-9',
  }

  const showPhoto = activeMode === 'photo' && !!activePhoto

  return (
    <div
      className={cn(
        'relative rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center font-extrabold tracking-tight text-white select-none ring-2 ring-white shadow-sm',
        sizeMap[size],
        className
      )}
      style={
        showPhoto
          ? undefined
          : {
              background: `linear-gradient(135deg, ${grad.from} 0%, ${grad.to} 100%)`,
            }
      }
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activePhoto}
          alt={activeName || 'Profile'}
          className="w-full h-full object-cover"
        />
      ) : activeMode === 'role' ? (
        <RolePixelIcon role={activeRole} className={cn(iconSizeMap[size], 'text-white drop-shadow-xs')} />
      ) : (
        <span className="leading-none drop-shadow-xs">{initials}</span>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-black/10" />
    </div>
  )
}
