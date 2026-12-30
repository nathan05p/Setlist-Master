'use client'

import { useId } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, LayoutDashboard, Trash2 } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { deleteSong } from '@/data/deleteSong'
import { programOfSong } from '@/data/programOfSong'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong } from '@/domain/model'
import { groupPrograms, programsUsing, toLocalDate } from '@/domain/program'
import { subtitleOf } from '@/features/home/programFacts'
import { programHref, songHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { useCanvasStore } from '@/store/useCanvasStore'
import { QUIET_BUTTON } from './field'
import { sheetTexts as t } from './texts'

interface SongUsesProps {
  song: LibrarySong
  /** Called right before the song is gone */
  onDelete: () => void
}

/** Where the song appears, its own board, and the way to delete it. */
export function SongUses({ song, onDelete }: SongUsesProps) {
  const id = useId()
  const router = useRouter()
  const programs = useProgramStore((s) => s.programs)
  const hasBoard = useCanvasStore((s) => s.layers.some((l) => l.song_id === song.id))
  const today = toLocalDate(new Date())
  const { next, upcoming, undated, past } = groupPrograms(programsUsing(programs, song.id), today)
  const used = [...(next ? [next] : []), ...upcoming, ...undated, ...past]

  const remove = () => {
    const isDrawn = useCanvasStore
      .getState()
      .layers.some((l) => l.songRef === song.id && l.song_id !== song.id)
    confirmDelete({
      title: t.removeTitle(song.title),
      description: t.removeText(used.map((p) => p.title), hasBoard, isDrawn),
      onConfirm: () => {
        onDelete()
        deleteSong(song.id)
        showToast(t.removed(song.title))
      },
    })
  }

  return (
    <>
      <section aria-labelledby={`${id}-heading`} className="mt-9">
        <h2 id={`${id}-heading`} className="mb-3 text-[17px] font-extrabold">
          {t.usedIn}
        </h2>
        {used.length > 0 ? (
          <ul className="divide-y divide-[#DFDDD5] border-t border-[#DFDDD5]">
            {used.map((program) => (
              <li key={program.id}>
                <Link
                  href={programHref(program.id, 'intrare')}
                  className="flex min-h-[52px] items-center gap-3 px-2 py-2 transition-colors hover:bg-[#F3F1EB]"
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block text-[15px] font-bold">{program.title}</span>
                    <span className="block text-[14px] text-[#5C5A54]">{subtitleOf(program, today)}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#6C6961]" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <p className="text-[15px] text-[#5C5A54]">{t.unused}</p>
            <button
              type="button"
              onClick={() => router.push(programHref(programOfSong(song), 'tabla'))}
              className={QUIET_BUTTON}
            >
              {t.makeProgram}
            </button>
          </div>
        )}
      </section>

      <div className="mt-9 flex flex-wrap items-center gap-3 border-t border-[#DFDDD5] pt-5">
        {hasBoard && (
          <Link href={songHref(song.id, 'tabla')} className={QUIET_BUTTON}>
            <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
            {t.board}
          </Link>
        )}
        <button
          type="button"
          onClick={remove}
          className={cn(
            'inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-bold text-[#A33E2F] transition-colors hover:bg-[#F5E8E6]',
            hasBoard ? 'ml-auto' : '-ml-4'
          )}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          {t.remove}
        </button>
      </div>
    </>
  )
}
