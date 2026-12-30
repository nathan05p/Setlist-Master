'use client'

import { useEffect, useMemo, useRef } from 'react'
import { showToast } from '@/components/ui/feedback'
import { useBoardProgram } from '@/hooks/use-board-program'
import { boardStateOf } from '@/lib/boardArrange'
import { isOnPages, layFree, layOnPages, pageContent } from '@/lib/boardPages'
import { cn } from '@/lib/utils'
import { useCanvasStore } from '@/store/useCanvasStore'
import type { CanvasLayer } from '@/types/canvas'

const VIEWS = [
  { isPages: false, label: 'Liber', hint: 'Tablă liberă: pui fiecare lucru unde vrei' },
  { isPages: true, label: 'A4', hint: 'Foi A4, una sub alta: fiecare piesă pe foaia ei' },
]

/** Free board or A4 pages. On pages, a song that comes, goes or moves in Fir lays them again. */
export function PagesSwitch({ isDarkSurface = false }: { isDarkSurface?: boolean }) {
  const { boardId, rows, songs } = useBoardProgram()
  const allLayers = useCanvasStore((s) => s.layers)
  const layers = useMemo(() => allLayers.filter((l) => l.song_id === boardId), [allLayers, boardId])
  const isPages = isOnPages(layers)

  const content = useMemo(() => (isPages ? pageContent(layers, songs) : null), [isPages, layers, songs])
  const known = useRef<{ content: string | null; rows: typeof rows | null }>({ content, rows: null })
  useEffect(() => {
    const before = known.current
    known.current = { content, rows }
    if (before.content === null || content === null) return
    const isMoved = before.rows !== rows && boardStateOf(layers, rows, songs).isReordered
    if (before.content === content && !isMoved) return
    const laid = new Map(layOnPages(layers, rows, songs).map((l) => [l.id, l]))
    // Part of the change that brought the songs, not a step of its own in the history
    useCanvasStore.setState((s) => ({ layers: s.layers.map((l): CanvasLayer => laid.get(l.id) ?? l) }))
  }, [content, layers, rows, songs])

  const show = (toPages: boolean) => {
    if (toPages === isPages) return
    if (layers.length === 0) {
      showToast('Tabla e goală. Pune întâi o piesă, apoi o vezi pe foi A4.')
      return
    }
    useCanvasStore.getState().replaceLayers(
      layers.map((l) => l.id),
      toPages ? layOnPages(layers, rows, songs) : layFree(layers, songs)
    )
  }

  return (
    <div
      role="group"
      aria-label="Cum se vede tabla"
      className={cn(
        'flex gap-0.5 rounded-2xl border p-1 shadow-sm backdrop-blur-xl',
        isDarkSurface ? 'border-[#3B3E36] bg-[#262823]/88 text-[#F2F1EC]' : 'border-[#DFDDD5] bg-[#FAF9F6]/92 text-[#4A4944]'
      )}
    >
      {VIEWS.map((view) => (
        <button
          key={view.label}
          type="button"
          aria-pressed={view.isPages === isPages}
          title={view.hint}
          onClick={() => show(view.isPages)}
          className={cn(
            'h-11 min-w-11 rounded-xl px-3 text-[13px] font-bold transition-colors lg:h-8',
            view.isPages !== isPages
              ? 'hover:bg-[#8BA5BE]/25'
              : isDarkSurface
                ? 'bg-[#F2F1EC] text-[#1A1A18]'
                : 'bg-[#1F1F1D] text-[#FAF9F6]'
          )}
        >
          {view.label}
        </button>
      ))}
    </div>
  )
}
