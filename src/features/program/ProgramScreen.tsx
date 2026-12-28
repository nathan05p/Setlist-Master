'use client'

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { SongPreviewDrawer } from '@/components/ui-custom/SongPreviewDrawer'
import { WorkspaceHeader } from '@/components/ui-custom/WorkspaceHeader'
import { MissingMessage } from '@/features/shell/MissingMessage'
import { HOME_HREF, programHref } from '@/features/shell/routes'
import { getBoardProgram } from '@/lib/boardSongs'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { programTexts as t } from './texts'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

/** Points the board tools at the program from the address, whatever was open before. */
function openProgram(id: string) {
  const { songs, folders } = useLibraryStore.getState()
  const setlist = folders.flatMap((f) => f.setlists || []).find((sl) => sl.id === id)
  const workspace = useWorkspaceStore.getState()
  if (setlist) workspace.setCurrentSetlistId(id)
  else workspace.setCurrentBoardId(id)
  workspace.setSongPreviewOpen(false)

  const items = useBoardSetlistStore.getState().byBoard[id]?.items || []
  const program = getBoardProgram(id, items, setlist?.songIds || [], songs)
  if (!program.some((s) => s.librarySongId === workspace.currentSongId)) {
    workspace.setCurrentSongId(program.find((s) => s.librarySongId)?.librarySongId ?? null)
  }
}

export function ProgramScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const id = params.get('id')
  const view = params.get('view')
  const isLive = view === 'live'

  const exists = useLibraryStore(
    (s) =>
      s.boards.some((b) => b.id === id) ||
      s.folders.some((f) => f.setlists?.some((sl) => sl.id === id))
  )
  const isReady = useWorkspaceStore(
    (s) => (s.currentBoardId || s.currentSetlistId) === id && (s.mode === 'LIVE') === isLive
  )

  useLayoutEffect(() => {
    if (id && exists) openProgram(id)
  }, [id, exists])

  useLayoutEffect(() => {
    useWorkspaceStore.getState().setMode(isLive ? 'LIVE' : 'EDIT')
  }, [isLive])

  useEffect(
    () => () => {
      // Nothing outside the board shows that the click is still running
      clickLiveScheduler.stop()
      const workspace = useWorkspaceStore.getState()
      workspace.setClickModalOpen(false)
      workspace.setSongPreviewOpen(false)
    },
    []
  )

  // Leaving Live goes back to the board it was opened from, so it adds nothing to the history
  const boardBehind = useRef<string | null>(null)
  useEffect(() => {
    if (view === 'tabla') boardBehind.current = id
  }, [id, view])
  const exitLive = useCallback(() => {
    if (!id) return
    if (boardBehind.current === id) {
      // A second press before the page changes must not go back twice
      boardBehind.current = null
      router.back()
    } else {
      router.replace(programHref(id, 'tabla'))
    }
  }, [id, router])

  if (!id || !exists) {
    return (
      <MissingMessage
        title={id ? t.missingTitle : t.noneTitle}
        hint={id ? t.missingHint : t.noneHint}
        href={HOME_HREF}
        linkLabel={t.home}
      />
    )
  }
  if (!isReady) return null

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {!isLive && <WorkspaceHeader liveHref={programHref(id, 'live')} />}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <SongPreviewDrawer />
        <CanvasWrapper onExitLive={exitLive} />
      </main>
    </div>
  )
}
