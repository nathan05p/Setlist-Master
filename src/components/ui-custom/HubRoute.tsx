'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/useAuthStore'
import { useWorkspaceStore, type HubTab } from '@/store/useWorkspaceStore'

/** Gives a hub section its own address, e.g. /songs. The app itself is a single screen at "/". */
export function HubRoute({ tab }: { tab: HubTab }) {
  const router = useRouter()
  const isRestored = useWorkspaceStore((s) => s.isRestored)

  useEffect(() => {
    if (!isRestored) return
    const { openHub, openLanding, openAuthModal } = useWorkspaceStore.getState()
    if (useAuthStore.getState().currentAccount) {
      openHub(tab)
    } else {
      openLanding()
      openAuthModal()
    }
    router.replace('/')
  }, [isRestored, router, tab])

  return null
}
