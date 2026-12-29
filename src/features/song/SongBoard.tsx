'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { WorkspaceHeader } from '@/components/ui-custom/WorkspaceHeader'
import { closeProgram, openSongBoard } from '@/features/program/programSession'
import { songHref } from '@/features/shell/routes'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { sheetTexts as t } from './texts'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

const nothing = () => {}

/** The board of a single song, outside any program. */
export function SongBoard({ songId }: { songId: string }) {
  const router = useRouter()
  const [isReady, setIsReady] = useState(false)
  const currentSongId = useWorkspaceStore((s) => s.currentSongId)

  useLayoutEffect(() => {
    openSongBoard(songId)
    setIsReady(true)
  }, [songId])

  useLayoutEffect(() => closeProgram, [])

  // Planning Center and AI can bring another song onto the screen; its board is then the open one
  useEffect(() => {
    if (isReady && currentSongId && currentSongId !== songId) {
      router.replace(songHref(currentSongId, 'tabla'))
    }
  }, [isReady, currentSongId, songId, router])

  if (!isReady) return null
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <WorkspaceHeader back={{ href: songHref(songId), label: t.boardBack }} />
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <CanvasWrapper onExitLive={nothing} />
      </main>
    </div>
  )
}
