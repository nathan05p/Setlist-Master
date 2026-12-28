'use client'

import { useState } from 'react'
import { LogOut, UserPen, Users } from 'lucide-react'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { useAuthStore } from '@/store/useAuthStore'
import { getInitials } from '@/store/useProfileStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { accountTexts as t } from './texts'

const ACTION =
  'inline-flex h-11 items-center gap-2 rounded-full border border-[#DFDDD5] px-4 text-[13px] font-bold transition-colors'

/** Who is signed in on this device. The app shell leads to the landing page after signing out. */
export function AccountPanel() {
  const { currentAccount, signOut } = useAuthStore()
  const openAuthModal = useWorkspaceStore((s) => s.openAuthModal)
  const [isProfileOpen, setIsProfileOpen] = useState(false)

  if (!currentAccount) return null

  return (
    <section
      aria-label={t.region}
      className="flex flex-col gap-4 rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold text-[#FAF9F6]"
          style={{ backgroundColor: currentAccount.avatarColor }}
        >
          {getInitials(currentAccount.name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-extrabold">
            {currentAccount.name}
            {currentAccount.isVip && (
              <span className="ml-2 rounded bg-[#8E7334]/15 px-1.5 py-0.5 align-middle text-[12px] font-bold text-[#6B5520]">
                VIP
              </span>
            )}
          </p>
          <p className="truncate text-[13px] text-[#5C5A54]">{currentAccount.role}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openAuthModal('accounts')}
          className={`${ACTION} hover:bg-[#ECE9E2]`}
        >
          <Users aria-hidden="true" className="h-4 w-4" />
          {t.switchAccount}
        </button>
        <button
          type="button"
          onClick={() => setIsProfileOpen(true)}
          className={`${ACTION} hover:bg-[#ECE9E2]`}
        >
          <UserPen aria-hidden="true" className="h-4 w-4" />
          {t.editProfile}
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className={`${ACTION} text-[#A33E2F] hover:bg-[#F7E9E5]`}
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          {t.signOut}
        </button>
      </div>
      <ProfileHubModal open={isProfileOpen} onOpenChange={setIsProfileOpen} />
    </section>
  )
}
