'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { SongPreviewDrawer } from '@/components/ui-custom/SongPreviewDrawer'
import { WorkspaceHeader } from '@/components/ui-custom/WorkspaceHeader'
import { useProgramStore } from '@/data/useProgramStore'
import { MissingMessage } from '@/features/shell/MissingMessage'
import { HOME_HREF, programHref, type ProgramView } from '@/features/shell/routes'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { ProgramHeader } from './ProgramHeader'
import { closeProgram, followSelection, openProgram } from './programSession'
import { ProgramThread } from './ProgramThread'
import { programTexts as t } from './texts'

const CanvasWrapper = dynamic(() => import('@/components/canvas/CanvasWrapper'), { ssr: false })

export function ProgramScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const id = params.get('id')
  const view = params.get('view')
  const exists = useProgramStore((s) => s.programs.some((p) => p.id === id))
  const [deletedId, setDeletedId] = useState<string | null>(null)

  if (!id || !exists) {
    // Already on the way to Acasă
    if (id && id === deletedId) return null
    return (
      <MissingMessage
        title={id ? t.missingTitle : t.noneTitle}
        hint={id ? t.missingHint : t.noneHint}
        href={HOME_HREF}
        linkLabel={t.home}
      />
    )
  }
  return (
    <OpenProgram
      key={id}
      id={id}
      view={view === 'fir' || view === 'tabla' || view === 'live' ? view : null}
      onDeleted={() => {
        setDeletedId(id)
        router.replace(HOME_HREF)
      }}
    />
  )
}

interface OpenProgramProps {
  id: string
  /** Null when the address does not say; then the last one is shown */
  view: ProgramView | null
  onDeleted: () => void
}

function OpenProgram({ id, view: asked, onDeleted }: OpenProgramProps) {
  const router = useRouter()
  const program = useProgramStore((s) => s.programs.find((p) => p.id === id))!
  // As it was on opening: another window can change it while this one is being used
  const [lastView] = useState(program.lastView)
  const view = asked ?? lastView
  const isLive = view === 'live'
  const [openRow, setOpenRow] = useState<string | null>(null)

  const isReady = useWorkspaceStore(
    (s) => s.currentProgramId === id && (s.mode === 'LIVE') === isLive
  )

  useLayoutEffect(() => closeProgram, [])

  useLayoutEffect(() => openProgram(id), [id])

  useLayoutEffect(() => {
    useWorkspaceStore.getState().setMode(isLive ? 'LIVE' : 'EDIT')
    // Nothing in the thread shows what was started on the board
    if (view === 'fir') closeProgram()
    if (view !== 'live') useProgramStore.getState().updateProgram(id, { lastView: view })
  }, [id, isLive, view])

  useEffect(followSelection, [])

  // Leaving Live goes back to the view it was opened from, so it adds nothing to the history
  const isViewBehind = useRef(false)
  useEffect(() => {
    if (!isLive) isViewBehind.current = true
  }, [isLive])
  const exitLive = useCallback(() => {
    if (isViewBehind.current) {
      // A second press before the page changes must not go back twice
      isViewBehind.current = false
      router.back()
    } else {
      // Started on Acasă, or loaded again since
      const now = useProgramStore.getState().programs.find((p) => p.id === id)
      router.replace(programHref(id, now?.lastView))
    }
  }, [id, router])

  if (!isReady) return null

  if (view === 'fir') {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <ProgramHeader program={program} onDeleted={onDeleted} />
        <ProgramThread programId={id} openId={openRow} onOpen={setOpenRow} />
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col overflow-hidden">
      {!isLive && <WorkspaceHeader />}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <SongPreviewDrawer />
        <CanvasWrapper onExitLive={exitLive} />
      </main>
    </div>
  )
}
