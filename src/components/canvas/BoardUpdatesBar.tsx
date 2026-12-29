'use client'

import React, { useMemo, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useBoardProgram } from '@/hooks/use-board-program'
import { chartStamp, staleBoardSongs } from '@/lib/boardUpdate'
import { cn } from '@/lib/utils'
import { useCanvasStore } from '@/store/useCanvasStore'
import { askToRebuild } from './rebuildSong'

/** Says that a song on the board was drawn from a chart that has changed since. */
export function BoardUpdatesBar({ isDarkSurface = false }: { isDarkSurface?: boolean }) {
  const { boardId, program, rows, songs } = useBoardProgram()
  const allLayers = useCanvasStore((s) => s.layers)
  const hasSelection = useCanvasStore((s) => s.selectedLayerIds.length > 0)
  // Put off until the chart changes again or the app is opened again
  const [putOff, setPutOff] = useState<string[]>([])

  // One notice for each song, even when it is on the board in two keys
  const changed = useMemo(() => {
    const layers = allLayers.filter((l) => l.song_id === boardId)
    const bySong = new Map<string, { version: string; title: string; itemIds: string[] }>()
    for (const { itemId, title } of staleBoardSongs(layers, rows, songs)) {
      const { song } = rows.find((r) => r.item.id === itemId)!
      const known = bySong.get(song.id)
      if (known) known.itemIds.push(itemId)
      else bySong.set(song.id, { version: `${song.id} ${chartStamp(song.chart)}`, title, itemIds: [itemId] })
    }
    return [...bySong.values()]
  }, [allLayers, boardId, rows, songs])

  const waiting = changed.filter((c) => !putOff.includes(c.version))
  const [first] = waiting
  if (!first || !program) return null

  return (
    <div
      role="status"
      className={cn(
        // Below the transport bar, and below the menu of the selected layer when there is one
        'board-notice absolute inset-x-3 z-[35] mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-1 rounded-2xl border py-1 pl-4 pr-1 shadow-lg',
        hasSelection ? 'top-[7.5rem]' : 'top-[4.5rem]',
        isDarkSurface
          ? 'border-[#3A3A36] bg-[#232321] text-[#F2F1EC]'
          : 'border-[#DFDDD5] bg-[#FDFCFA] text-[#1A1A18]'
      )}
    >
      <p className="min-w-0 py-1.5 text-[13px] font-semibold leading-snug">
        «{first.title}» s-a schimbat.
        {waiting.length > 1 && (
          <span className="font-medium opacity-80">
            {' '}
            {waiting.length === 2 ? 'Încă o piesă așteaptă.' : `Încă ${waiting.length - 1} piese așteaptă.`}
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={() =>
          askToRebuild({
            programId: program.id,
            boardId,
            itemIds: first.itemIds,
            title: first.title,
            confirmLabel: 'Actualizează',
          })
        }
        className={cn(
          'ml-2 inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[13px] font-bold transition-colors',
          isDarkSurface
            ? 'bg-[#F2F1EC] text-[#1A1A18] hover:bg-white'
            : 'bg-[#1F1F1D] text-[#FAF9F6] hover:bg-[#354659]'
        )}
      >
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        Actualizează
      </button>
      <button
        type="button"
        aria-label={`Amână actualizarea piesei ${first.title}`}
        title="Mai târziu"
        onClick={() => setPutOff((versions) => [...versions, first.version])}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[#8BA5BE]/25"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  )
}
