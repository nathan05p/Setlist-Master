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
  const items = useBoardSetlistStore((s) => (s.byBoard[boardId] || DEFAULT_BOARD_SETLIST).items)

  const board = boards.find((b) => b.id === currentBoardId)
  const setlist = currentBoardId
    ? undefined
    : folders.flatMap((f) => f.setlists || []).find((sl) => sl.id === currentSetlistId)

  const program = useMemo(
    () => getBoardProgram(boardId, items, setlist?.songIds || [], songs),
    [boardId, items, setlist?.songIds, songs]
  )

  // The last song picked elsewhere in the app may not belong to this board
  const songId = program.some((p) => p.librarySongId === currentSongId)
    ? currentSongId
    : program.find((p) => p.librarySongId)?.librarySongId
  const song = songs.find((s) => s.id === songId)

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
    songs,
    program,
    title: board?.name || setlist?.name || song?.title || 'SetlistMaster',
    details: board?.details || setlist?.details || '',
    buildProgram,
  }
}
