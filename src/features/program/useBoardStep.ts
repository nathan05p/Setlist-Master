import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { showToast } from '@/components/ui/feedback'
import type { Program } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { arrangeProgram, boardStateOf, placeMissing, type Direction } from '@/lib/boardArrange'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { stepTexts as t } from './texts'

/** How far the way from Fir to Tablă has got */
export type BoardStage = 'empty' | 'new' | 'partial' | 'placed'

/** What of the program is on its board, and the ways to put the rest there. */
export function useBoardStep(program: Program) {
  const songs = useLibraryStore((s) => s.songs)
  const layers = useCanvasStore(useShallow((s) => s.layers.filter((l) => l.song_id === program.id)))
  const rows = useMemo(() => songsForProgram(program, songs), [program, songs])
  const state = useMemo(() => boardStateOf(layers, rows, songs), [layers, rows, songs])
  const [picked, setPicked] = useState<Direction | null>(null)
  // A phone and a tablet held upright are read downwards
  const [usual] = useState<Direction>(() =>
    window.matchMedia('(min-width: 1024px) and (orientation: landscape)').matches ? 'horizontal' : 'vertical'
  )
  const direction = picked ?? state.direction ?? usual

  const stage: BoardStage =
    rows.length === 0 ? 'empty' : state.drawn.size === 0 ? 'new' : state.missing.length > 0 ? 'partial' : 'placed'

  /** Everything again in one line, or only what is not there yet; one step to undo either way */
  const place = (what: 'all' | 'missing') => {
    const options = { boardId: program.id, layers, rows, songs, direction, title: program.title }
    const { removeIds, add } = what === 'all' ? arrangeProgram(options) : placeMissing(options)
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
    isReordered: state.isReordered,
    /** Another way of laying them was chosen than the one on the board */
    isTurned: !!picked && !!state.direction && picked !== state.direction,
    hasDrawings: layers.length > 0,
    place,
  }
}

export type BoardStep = ReturnType<typeof useBoardStep>
