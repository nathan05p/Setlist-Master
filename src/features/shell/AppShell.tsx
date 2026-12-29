'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { AuthModal } from '@/components/auth/AuthModal'
import { FeedbackHost, showToast } from '@/components/ui/feedback'
import { StudioTransitionOverlay } from '@/components/ui-custom/StudioTransitionOverlay'
import { downloadBackup, wasJustRestored } from '@/data/backup'
import { bootData, watchOtherWindows, type BootResult } from '@/data/boot'
import { subscribeToStorage } from '@/lib/safeStorage'
import { useAuthStore } from '@/store/useAuthStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { AppNav } from './AppNav'
import { DataFailure } from './DataFailure'
import { HOME_HREF } from './routes'
import { shellTexts as t } from './texts'

const ClickGeneratorModal = dynamic(
  () =>
    import('@/components/click/ClickGeneratorModal').then((m) => ({
      default: m.ClickGeneratorModal,
    })),
  { ssr: false }
)

/** Reads back the last session. The screens decide what is missing only after this. */
async function restoreSession() {
  await useWorkspaceStore.persist.rehydrate()
  const session = useAuthStore.getState().hydrateSession()
  // Only someone without a local account has to wait for the cloud session
  if (!useAuthStore.getState().currentAccount) await session
  useWorkspaceStore.getState().markRestored()
}

/** Everything around a screen: the session, the menu and the windows any screen can open. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, '') || '/'
  const router = useRouter()
  const currentAccount = useAuthStore((s) => s.currentAccount)
  const {
    isRestored,
    studioTransition,
    playStudioTransition,
    isAuthModalOpen,
    authModalInitialTab,
    openAuthModal,
    closeAuthModal,
    isClickModalOpen,
    setClickModalOpen,
  } = useWorkspaceStore()
  const hadAccount = useRef(false)
  const [boot, setBoot] = useState<BootResult | null>(null)

  const isLanding = path === '/'
  const isSharedView = path === '/s'
  const isPrivate = !isLanding && !isSharedView
  const needsData = isPrivate && isRestored && !!currentAccount

  // Not for a shared link: it has to open even where this browser's own data is damaged
  useEffect(() => {
    if (needsData && !boot) setBoot(bootData())
  }, [needsData, boot])

  const isReady = boot?.status === 'ready'
  useEffect(() => {
    if (!isReady) return
    if (wasJustRestored()) showToast(t.restored)
    return watchOtherWindows()
  }, [isReady])

  useEffect(() => {
    void restoreSession()
  }, [])

  useEffect(() => {
    // Someone looking at a shared program changes nothing of their own
    if (isSharedView) return
    return subscribeToStorage((status, reason) => {
      const { autosaveStatus, setAutosaveStatus } = useWorkspaceStore.getState()
      if (status === autosaveStatus) return
      setAutosaveStatus(status)
      if (status === 'error') {
        showToast(reason === 'refused' ? t.unreadable : t.full, {
          tone: 'error',
          ...(reason === 'full' && { action: { label: t.download, onClick: () => downloadBackup() } }),
        })
      }
    })
  }, [isSharedView])

  useEffect(() => {
    if (!isRestored) return
    if (currentAccount) {
      hadAccount.current = true
      // The auth window and the transition lead there themselves, at their own pace
      if (isLanding && !isAuthModalOpen && !studioTransition) router.replace(HOME_HREF)
    } else if (isPrivate) {
      router.replace('/')
      // Someone who has just signed out did not ask to sign in again
      if (!hadAccount.current) openAuthModal()
    }
  }, [
    isRestored,
    currentAccount,
    isLanding,
    isPrivate,
    isAuthModalOpen,
    studioTransition,
    openAuthModal,
    router,
  ])

  if (isSharedView) {
    return (
      <>
        {children}
        <FeedbackHost />
      </>
    )
  }

  const canShow = isLanding || (needsData && isReady)
  const hasNav = isPrivate && path !== '/program'

  return (
    <>
      {/* The menu comes first for the keyboard; on a phone it is drawn at the bottom */}
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {hasNav && canShow && <AppNav path={path} />}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#F5F4F0] text-[#1A1A18]">
          {canShow && children}
          {needsData && boot?.status === 'failed' && <DataFailure message={boot.message} />}
        </div>
      </div>

      <AuthModal
        open={isAuthModalOpen}
        onOpenChange={(open) => {
          if (!open) closeAuthModal()
        }}
        initialTab={authModalInitialTab}
        onAuthenticated={() => {
          if (isLanding) playStudioTransition(() => router.replace(HOME_HREF))
          else router.push(HOME_HREF)
        }}
      />
      {isClickModalOpen && (
        <ClickGeneratorModal isOpen onClose={() => setClickModalOpen(false)} />
      )}
      <StudioTransitionOverlay />
      <FeedbackHost />
    </>
  )
}
