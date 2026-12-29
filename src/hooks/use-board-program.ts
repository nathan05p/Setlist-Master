import { useCallback, useMemo } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import { songsForProgram } from '@/domain/program'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { buildLiveProgram, toLayoutItem, type LiveProgram } from '@/lib/boardSongs'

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
  const layoutItems = useMemo(
    () => rows.map((row) => ({ ...toLayoutItem(row), boardId })),
    [rows, boardId]
  )

  const song = songs.find((s) => s.id === currentSongId)

  // The chosen row counts while it agrees with the current song. Otherwise the song was chosen
  // elsewhere, and its first row is meant.
  const ofSong = song ? rows.filter((r) => r.song.id === song.id) : []
  const currentRow = ofSong.find((r) => r.item.id === activeItemId) ?? ofSong[0]

  const buildProgram = useCallback(
    (): LiveProgram =>
      buildLiveProgram(
        boardId,
        useCanvasStore.getState().layers.filter((l) => l.song_id === boardId),
        rows,
        songs
      ),
    [boardId, rows, songs]
  )

  return {
    boardId,
    program,
    rows,
    layoutItems,
    currentRow,
    song,
    songs,
    title: program?.title || song?.title || 'SetlistMaster',
    details: program?.details || '',
    buildProgram,
  }
}
