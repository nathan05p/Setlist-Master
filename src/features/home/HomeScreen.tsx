'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HubBoards } from '@/components/hub/HubBoards'
import { CreateBoardModal } from '@/components/ui-custom/CreateBoardModal'
import { programHref } from '@/features/shell/routes'
import { useAuthStore } from '@/store/useAuthStore'

export function HomeScreen() {
  const router = useRouter()
  const name = useAuthStore((s) => s.currentAccount?.name) || ''
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const open = (id: string) => router.push(programHref(id, 'tabla'))

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-6 sm:px-9 sm:py-9">
      <HubBoards
        userName={name.split(/\s+/)[0]}
        onCreate={() => setIsCreateOpen(true)}
        onOpen={open}
      />
      <CreateBoardModal open={isCreateOpen} onOpenChange={setIsCreateOpen} onCreated={open} />
    </main>
  )
}
