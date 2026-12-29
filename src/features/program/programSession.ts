import { useProgramStore } from '@/data/useProgramStore'
import { songsForProgram } from '@/domain/program'
import { getBoardSongs, keyRowsOf, rowsOfDrawings } from '@/lib/boardSongs'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'

const songsOnBoard = (id: string) =>
  getBoardSongs(
    useCanvasStore.getState().layers.filter((l) => l.song_id === id),
    useLibraryStore.getState().songs
  )

const rowsOf = (id: string) => {
  const program = useProgramStore.getState().programs.find((p) => p.id === id)
  return program ? songsForProgram(program, useLibraryStore.getState().songs) : []
}

/** Points the board tools at the program from the address, whatever was open before. */
export function openProgram(id: string) {
  const { songs } = useLibraryStore.getState()
  const workspace = useWorkspaceStore.getState()
  workspace.setCurrentProgramId(id)
  // Acasă shows the last program opened when none is ahead
  useProgramStore.getState().updateProgram(id, { lastOpenedAt: new Date().toISOString() })

  // A song can also exist only as layers, like one placed by hand
  const songIds = [
    ...rowsOf(id).map((row) => row.song.id),
    ...songsOnBoard(id).map((s) => s.songId),
  ].filter((songId) => songs.some((s) => s.id === songId))
  if (!songIds.includes(workspace.currentSongId ?? undefined)) {
    workspace.setCurrentSongId(songIds[0] ?? null)
  }
}

/** Points the board tools at the own board of a song, outside any program. */
export function openSongBoard(songId: string) {
  const workspace = useWorkspaceStore.getState()
  workspace.setCurrentProgramId(null)
  workspace.setCurrentSongId(songId)
  workspace.setMode('EDIT')
}

/** Ends everything that was started for the program, or the board of a song, being left. */
export function closeProgram() {
  // Nothing outside the board shows that the click is still running
  clickLiveScheduler.stop()

  const workspace = useWorkspaceStore.getState()
  workspace.setLiveAutoScroll(false)
  workspace.setClickModalOpen(false)
  workspace.setSongPreviewOpen(false)
  workspace.setAiStudioOpen(false)
  workspace.setSoundPaletteOpen(false)
  workspace.setSmartChordsOpen(false)
  workspace.closeAudioStudio()

  // With any of these still armed, one click would change the next program
  const canvas = useCanvasStore.getState()
  canvas.setPlacingSetlist(null)
  canvas.setPlacingLyrics(null)
  canvas.setPlacingChords(null)
  canvas.setDraggingSong(null)
  canvas.selectLayers([])
  canvas.setCurrentTool('pointer')
}

/** Selecting a piece of a song on the board makes that song the current one. */
export function followSelection() {
  return useCanvasStore.subscribe((state, before) => {
    // Deleting or duplicating layers changes the selection too, but chooses nothing
    if (state.selectedLayerIds === before.selectedLayerIds || state.layers !== before.layers) return
    const added = state.selectedLayerIds.filter((id) => !before.selectedLayerIds.includes(id))
    // Pressing a selected song again counts: a row may have made another song current since
    const chosen = added.length > 0 ? added : state.selectedLayerIds

    const boardId = selectActiveBoardId(useWorkspaceStore.getState())
    const onBoard = songsOnBoard(boardId)
    const picked = onBoard.filter((s) => chosen.some((id) => s.layerIds.has(id)))
    // Selecting everything says nothing about which song is meant
    if (picked.length !== 1) return

    const [song] = picked
    const row = rowsOfDrawings(onBoard, keyRowsOf(rowsOf(boardId))).get(song.key)
    if (row) useBoardSetlistStore.getState().setActiveItem(boardId, row.itemId)
    useWorkspaceStore.getState().setCurrentSongId(row?.songId ?? song.songId ?? null)
  })
}
