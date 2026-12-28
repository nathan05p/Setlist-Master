'use client'

import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { deleteBoard } from '@/lib/deleteBoard'
import { getBoardProgram } from '@/lib/boardSongs'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'

interface HubBoardsProps {
  userName: string
  onCreate: () => void
  onOpenBoard: (id: string) => void
  onOpenSetlist: (id: string) => void
}

export function HubBoards({ userName, onCreate, onOpenBoard, onOpenSetlist }: HubBoardsProps) {
  const { boards, folders } = useLibraryStore()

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
          Tablă nouă
        </button>
      </div>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {boards.map((board) => (
          <BoardCard
            key={board.id}
            id={board.id}
            name={board.name}
            details={board.details}
            songIds={[]}
            onOpen={() => onOpenBoard(board.id)}
          />
        ))}
        {folders.flatMap((folder) =>
          (folder.setlists || []).map((sl) => (
            <BoardCard
              key={sl.id}
              id={sl.id}
              name={sl.name}
              details={sl.details || folder.name}
              songIds={sl.songIds || []}
              onOpen={() => onOpenSetlist(sl.id)}
            />
          ))
        )}
      </ul>
    </div>
  )
}

interface BoardCardProps {
  id: string
  name: string
  details?: string
  songIds: string[]
  onOpen: () => void
}

const VISIBLE_SONGS = 4

function BoardCard({ id, name, details, songIds, onOpen }: BoardCardProps) {
  const songs = useLibraryStore((s) => s.songs)
  const items = useBoardSetlistStore((s) => s.byBoard[id]?.items)
  const layerCount = useCanvasStore((s) => s.layers.filter((l) => l.song_id === id).length)
  const program = getBoardProgram(id, items || [], songIds, songs)
  const hidden = program.length - VISIBLE_SONGS

  const askToDelete = () =>
    confirmDelete({
      title: `Ștergi „${name}”?`,
      description:
        layerCount > 0
          ? `Se șterg și cele ${layerCount} elemente de pe tablă. Piesele rămân în bibliotecă. Acțiunea nu poate fi anulată.`
          : 'Piesele rămân în bibliotecă. Acțiunea nu poate fi anulată.',
      onConfirm: () => {
        deleteBoard(id)
        showToast(`„${name}” a fost ștearsă.`)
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
          {program.length > 0 ? (
            <>
              {program.slice(0, VISIBLE_SONGS).map((song, i) => (
                <span
                  key={song.itemId || song.id || i}
                  className="flex items-baseline gap-2.5 border-b border-[#D9D5CA] py-1.5 text-[14px] last:border-0"
                >
                  <span className="w-4 shrink-0 tabular-nums text-[#6C6961]">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{song.title}</span>
                  <span className="shrink-0 font-bold text-[#354659]">{song.songKey}</span>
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
                : 'Tablă goală'}
            </span>
          )}
        </span>
        <span className="block w-full px-1 pb-1 pr-12 pt-3">
          <span className="block truncate text-[16px] font-extrabold">{name}</span>
          <span className="mt-0.5 block truncate text-[13px] text-[#6C6961]">
            {details || 'Tablă liberă'}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={askToDelete}
        aria-label={`Șterge ${name}`}
        className="absolute bottom-4 right-3 flex h-10 w-10 items-center justify-center rounded-xl text-[#6C6961] transition-colors hover:bg-[#F5E8E6] hover:text-[#8A3226]"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}
