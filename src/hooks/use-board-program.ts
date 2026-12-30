import { useCallback, useMemo } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import { songsForProgram } from '@/domain/program'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import {
  buildLiveProgram,
  keyRowsOf,
  toLayoutItem,
  type LabelContext,
  type LiveProgram,
} from '@/lib/boardSongs'
import { isOnPages, layFree, layOnPages } from '@/lib/boardPages'
import { writeHeardChords } from '@/lib/boardChords'
import type { CanvasLayer } from '@/types/canvas'

/**
 * The open program and its rows, as the board, Live mode, sharing and PDF export see them.
 * On a song's own board there is no program and no row.
 */
export function useBoardProgram() {
  const boardId = useWorkspaceStore(selectActiveBoardId)
  const currentProgramId = useWorkspaceStore((s) => s.currentProgramId)
  const currentSongId = useWorkspaceStore((s) => s.currentSongId)
  const songs = useLibraryStore((s) => s.songs)
  const program = useProgramStore(
    (s) => s.programs.find((p) => p.id === currentProgramId) ?? null
  )
  const activeItemId = useBoardSetlistStore((s) => s.byBoard[boardId]?.activeItemId)

  const rows = useMemo(() => (program ? songsForProgram(program, songs) : []), [program, songs])
  const keyRows = useMemo(() => keyRowsOf(rows), [rows])
  const layoutItems = useMemo(
    () => rows.map((row) => ({ ...toLayoutItem(row), boardId })),
    [rows, boardId]
  )

  const song = songs.find((s) => s.id === currentSongId)

  // The chosen row counts while it agrees with the current song. Otherwise the song was chosen
  // elsewhere, and its first row is meant.
  const ofSong = song ? rows.filter((r) => r.song.id === song.id) : []
  const currentRow = ofSong.find((r) => r.item.id === activeItemId) ?? ofSong[0]

  /** Where a change of key goes: to the chosen row, or to the song when it has no row here */
  const songId = song?.id
  const itemId = currentRow?.item.id
  const keyTarget = useMemo(
    () => (songId ? { songId, programId: program?.id, itemId } : null),
    [songId, program?.id, itemId]
  )

  const boardKey = useCanvasStore((s) => s.boardKey)
  const boardTranspose = useCanvasStore((s) => s.boardTranspose)
  const boardDisplayFormat = useCanvasStore((s) => s.boardDisplayFormat)
  const labelContext = useMemo(
    (): LabelContext => ({
      songs,
      rows: keyRows,
      activeSongId: songId ?? null,
      activeItemId: itemId,
      board: { boardKey, boardTranspose, boardDisplayFormat },
    }),
    [songs, keyRows, songId, itemId, boardKey, boardTranspose, boardDisplayFormat]
  )

  /** Adds chords that read on the board as they were pressed, tied to the chosen song and row */
  const addChords = useCallback(
    (chords: CanvasLayer[]) => {
      const { layers, addLayers } = useCanvasStore.getState()
      addLayers(writeHeardChords(chords, layers.filter((l) => l.song_id === boardId), labelContext))
    },
    [boardId, labelContext]
  )

  /** As the board shows it, or as it is when free or on A4 pages */
  const buildProgram = useCallback(
    (view: 'shown' | 'free' | 'pages' = 'shown'): LiveProgram => {
      const layers = useCanvasStore.getState().layers.filter((l) => l.song_id === boardId)
      const program = buildLiveProgram(boardId, view === 'free' ? layFree(layers, songs) : layers, rows, songs)
      // Songs that are not on the board get pages too
      const isWhole = isOnPages(layers) && program.layers.length === layers.length
      return view === 'pages' && !isWhole ? { ...program, layers: layOnPages(program.layers, rows, songs) } : program
    },
    [boardId, rows, songs]
  )

  return {
    boardId,
    program,
    rows,
    keyRows,
    layoutItems,
    currentRow,
    keyTarget,
    labelContext,
    addChords,
    song,
    songs,
    title: program?.title || song?.title || 'SetlistMaster',
    details: program?.details || '',
    buildProgram,
  }
}
