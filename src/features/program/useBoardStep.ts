import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { showToast } from '@/components/ui/feedback'
import type { Program } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { arrangeProgram, boardStateOf, placeMissing, type Direction } from '@/lib/boardArrange'
import { changeOnPages, isOnPages, layFree } from '@/lib/boardPages'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { stepTexts as t } from './texts'

/** How far the way from Fir to Tablă has got */
export type BoardStage = 'empty' | 'new' | 'partial' | 'placed'

/** One line down, one line across, or A4 pages */
export type BoardLayout = Direction | 'a4'

/** What of the program is on its board, and the ways to put the rest there. */
export function useBoardStep(program: Program) {
  const songs = useLibraryStore((s) => s.songs)
  const layers = useCanvasStore(useShallow((s) => s.layers.filter((l) => l.song_id === program.id)))
  const rows = useMemo(() => songsForProgram(program, songs), [program, songs])
  const isPages = isOnPages(layers)
  const free = useMemo(() => layFree(layers, songs), [layers, songs])
  const state = useMemo(() => boardStateOf(free, rows, songs), [free, rows, songs])
  const [picked, setPicked] = useState<BoardLayout | null>(null)
  // A phone and a tablet held upright are read downwards
  const [usual] = useState<Direction>(() =>
    window.matchMedia('(min-width: 1024px) and (orientation: landscape)').matches ? 'horizontal' : 'vertical'
  )
  const present: BoardLayout | null = isPages ? 'a4' : state.direction
  const direction = picked ?? present ?? usual

  const stage: BoardStage =
    rows.length === 0 ? 'empty' : state.drawn.size === 0 ? 'new' : state.missing.length > 0 ? 'partial' : 'placed'

  /** Everything again in one line, or only what is not there yet; one step to undo either way */
  const place = (what: 'all' | 'missing') => {
    const isA4 = direction === 'a4'
    const options = {
      boardId: program.id,
      layers: free,
      rows,
      songs,
      direction: isA4 ? (state.direction ?? 'vertical') : direction,
      title: program.title,
    }
    // Pages are a way of seeing the board: songs already on it keep their free places
    const change =
      isA4 && stage === 'placed'
        ? { removeIds: [], add: [] }
        : isA4 || what === 'missing'
          ? placeMissing(options)
          : arrangeProgram(options)
    const { removeIds, add } = isA4
      ? changeOnPages(layers, change, rows, songs)
      : isPages
        ? {
            removeIds: layers.map((l) => l.id),
            add: [...free.filter((l) => !change.removeIds.includes(l.id)), ...change.add],
          }
        : change
    useCanvasStore.getState().replaceLayers(removeIds, add)
    // The board lets them down one song after another when it opens
    useCanvasStore.setState({ recentlyAddedIds: add.map((l) => l.id) })
    showToast(what === 'all' ? t.arranged : t.added, {
      action: { label: t.undo, onClick: () => useCanvasStore.getState().undo(program.id) },
    })
  }

  return {
    rows,
    stage,
    direction,
    setDirection: setPicked,
    missingCount: state.missing.length,
    /** Pages follow the order of Fir by themselves */
    isReordered: state.isReordered && !isPages,
    /** Another way of laying them was chosen than the one on the board */
    isTurned: !!picked && !!present && picked !== present,
    hasDrawings: layers.length > 0,
    place,
  }
}

export type BoardStep = ReturnType<typeof useBoardStep>
