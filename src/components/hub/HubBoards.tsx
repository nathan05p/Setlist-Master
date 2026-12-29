'use client'

import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { deleteProgram } from '@/data/deleteProgram'
import { useProgramStore } from '@/data/useProgramStore'
import type { Program } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'

interface HubBoardsProps {
  userName: string
  onCreate: () => void
  onOpen: (id: string) => void
}

export function HubBoards({ userName, onCreate, onOpen }: HubBoardsProps) {
  const programs = useProgramStore((s) => s.programs)

  return (
    <div>
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-[clamp(1.8rem,3vw,2.5rem)] font-extrabold tracking-[-0.035em]">
          Bine ai venit, {userName}
        </h1>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex h-11 items-center gap-2 self-start rounded-full bg-[#1F1F1D] px-5 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Program nou
        </button>
      </div>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {programs.map((program) => (
          <BoardCard key={program.id} program={program} onOpen={() => onOpen(program.id)} />
        ))}
      </ul>
    </div>
  )
}

interface BoardCardProps {
  program: Program
  onOpen: () => void
}

const VISIBLE_SONGS = 4

function BoardCard({ program, onOpen }: BoardCardProps) {
  const { id, title, details } = program
  const songs = useLibraryStore((s) => s.songs)
  const layerCount = useCanvasStore((s) => s.layers.filter((l) => l.song_id === id).length)
  const rows = songsForProgram(program, songs)
  const hidden = rows.length - VISIBLE_SONGS

  const askToDelete = () =>
    confirmDelete({
      title: `Ștergi „${title}”?`,
      description:
        layerCount > 0
          ? `Se șterg și cele ${layerCount} elemente de pe tablă. Piesele rămân în bibliotecă. Acțiunea nu poate fi anulată.`
          : 'Piesele rămân în bibliotecă. Acțiunea nu poate fi anulată.',
      onConfirm: () => {
        deleteProgram(id)
        showToast(`„${title}” a fost șters.`)
      },
    })

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full flex-col rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-3 text-left transition-[border-color,box-shadow] hover:border-[#354659] hover:shadow-[0_14px_34px_-22px_rgba(26,26,24,0.4)]"
      >
        <span className="flex min-h-[172px] w-full flex-1 flex-col rounded-[16px] bg-[#ECE9E2] p-4">
          {rows.length > 0 ? (
            <>
              {rows.slice(0, VISIBLE_SONGS).map(({ item, song, order, key }) => (
                <span
                  key={item.id}
                  className="flex items-baseline gap-2.5 border-b border-[#D9D5CA] py-1.5 text-[14px] last:border-0"
                >
                  <span className="w-4 shrink-0 tabular-nums text-[#6C6961]">{order}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{song.title}</span>
                  <span className="shrink-0 font-bold text-[#354659]">{key}</span>
                </span>
              ))}
              {hidden > 0 && (
                <span className="pt-1.5 text-[13px] text-[#5C5A54]">
                  și încă {hidden} {hidden === 1 ? 'piesă' : 'piese'}
                </span>
              )}
            </>
          ) : (
            <span className="m-auto text-center text-[14px] text-[#5C5A54]">
              {layerCount > 0
                ? `${layerCount} ${layerCount === 1 ? 'element' : 'elemente'} pe tablă`
                : 'Nicio piesă încă'}
            </span>
          )}
        </span>
        <span className="block w-full px-1 pb-1 pr-12 pt-3">
          <span className="block truncate text-[16px] font-extrabold">{title}</span>
          <span className="mt-0.5 block truncate text-[13px] text-[#6C6961]">
            {details || 'Program'}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={askToDelete}
        aria-label={`Șterge ${title}`}
        className="absolute bottom-4 right-3 flex h-10 w-10 items-center justify-center rounded-xl text-[#6C6961] transition-colors hover:bg-[#F5E8E6] hover:text-[#8A3226]"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}
