import { useCallback, useMemo } from 'react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { DEFAULT_BOARD_SETLIST, useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { buildLiveProgram, getBoardProgram, type LiveProgram } from '@/lib/boardSongs'

/** The open board with its name and running order, as Live mode, sharing and PDF export see it. */
export function useBoardProgram() {
  const boardId = useWorkspaceStore(selectActiveBoardId)
  const { currentBoardId, currentSetlistId, currentSongId } = useWorkspaceStore()
  const { folders, boards, songs } = useLibraryStore()
  const { items, activeItemId } = useBoardSetlistStore(
    (s) => s.byBoard[boardId] || DEFAULT_BOARD_SETLIST
  )

  const board = boards.find((b) => b.id === currentBoardId)
  const setlist = currentBoardId
    ? undefined
    : folders.flatMap((f) => f.setlists || []).find((sl) => sl.id === currentSetlistId)

  const program = useMemo(
    () => getBoardProgram(boardId, items, setlist?.songIds || [], songs),
    [boardId, items, setlist?.songIds, songs]
  )

  const song = songs.find((s) => s.id === currentSongId)

  // The chosen row counts while it agrees with the current song, which is empty for a row that is
  // not in the library. Otherwise the song was chosen elsewhere, and its first row is meant.
  const activeRow = program.find((p) => p.id === activeItemId)
  const activeRowSong = songs.find((s) => s.id === activeRow?.librarySongId)
  const currentRow =
    activeRow && activeRowSong?.id === song?.id
      ? activeRow
      : song && program.find((p) => p.librarySongId === song.id)

  const buildProgram = useCallback(
    (): LiveProgram =>
      buildLiveProgram(
        boardId,
        useCanvasStore.getState().layers.filter((l) => l.song_id === boardId),
        program,
        songs
      ),
    [boardId, program, songs]
  )

  return {
    boardId,
    board,
    setlist,
    song,
    currentRow,
    songs,
    program,
    title: board?.name || setlist?.name || song?.title || 'SetlistMaster',
    details: board?.details || setlist?.details || '',
    buildProgram,
  }
}
