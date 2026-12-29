'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { CalendarCheck2, Copy, Download, Ellipsis, Share2, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { showToast } from '@/components/ui/feedback'
import { duplicateProgram } from '@/data/duplicateProgram'
import type { Program } from '@/domain/model'
import { askToDelete } from '@/features/home/askToDelete'
import { programHref } from '@/features/shell/routes'
import { headerTexts as t } from './texts'
import { MENU_ITEM } from './ThreadRow'

// They bring the drawing and the sound engine with them, which the thread does not need
const ExportPdfDialog = dynamic(() => import('@/components/export/ExportPdfDialog'), { ssr: false })
const ShareDialog = dynamic(
  () => import('@/components/share/ShareDialog').then((m) => ({ default: m.ShareDialog })),
  { ssr: false }
)
const PlanningCenterDashboard = dynamic(
  () =>
    import('@/components/ui-custom/PlanningCenterDashboard').then((m) => ({
      default: m.PlanningCenterDashboard,
    })),
  { ssr: false }
)
const PcoChordUploadModal = dynamic(
  () =>
    import('@/components/ui-custom/PcoChordUploadModal').then((m) => ({ default: m.PcoChordUploadModal })),
  { ssr: false }
)

type Window = 'pdf' | 'share' | 'planning' | 'chordpro'

interface ProgramMenuProps {
  program: Program
  onDeleted: () => void
}

/** What can be done with the whole program, and the windows this opens. */
export function ProgramMenu({ program, onDeleted }: ProgramMenuProps) {
  const router = useRouter()
  const [open, setOpen] = useState<Window | null>(null)
  // A window closes with its own motion, so it stays there after its first use
  const [used, setUsed] = useState<Window[]>([])
  const show = (window: Window) => {
    setUsed((before) => (before.includes(window) ? before : [...before, window]))
    setOpen(window)
  }
  const windowProps = (window: Window) => ({
    open: open === window,
    onOpenChange: (isOpen: boolean) => setOpen((now) => (isOpen ? window : now === window ? null : now)),
  })

  const duplicate = () => {
    const title = t.copyOf(program.title)
    const id = duplicateProgram(program.id, title)
    if (!id) return
    showToast(t.duplicated(title))
    router.push(programHref(id, 'fir'))
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t.more}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#4A4944] transition-colors hover:bg-[#ECE9E2]"
        >
          <Ellipsis aria-hidden="true" className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
          <DropdownMenuItem onClick={() => show('pdf')} className={MENU_ITEM}>
            <Download aria-hidden="true" /> {t.pdf}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => show('share')} className={MENU_ITEM}>
            <Share2 aria-hidden="true" /> {t.share}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => show('planning')} className={MENU_ITEM}>
            <CalendarCheck2 aria-hidden="true" /> {t.planningCenter}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={duplicate} className={MENU_ITEM}>
            <Copy aria-hidden="true" /> {t.duplicate}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => askToDelete(program, onDeleted)} className={MENU_ITEM}>
            <Trash2 aria-hidden="true" /> {t.remove}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {used.includes('share') && <ShareDialog {...windowProps('share')} />}
      {used.includes('pdf') && (
        <ExportPdfDialog
          {...windowProps('pdf')}
          onOpenPcoDashboard={() => show('planning')}
          onOpenChordPro={() => show('chordpro')}
        />
      )}
      {used.includes('planning') && <PlanningCenterDashboard {...windowProps('planning')} hasBoard={false} />}
      {used.includes('chordpro') && <PcoChordUploadModal {...windowProps('chordpro')} />}
    </>
  )
}
