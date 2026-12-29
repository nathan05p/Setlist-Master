import { getBoardProgram, getBoardSongs, isSameTitle } from '@/lib/boardSongs'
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

/** Points the board tools at the program from the address, whatever was open before. */
export function openProgram(id: string) {
  const { songs, folders } = useLibraryStore.getState()
  const setlist = folders.flatMap((f) => f.setlists || []).find((sl) => sl.id === id)
  const workspace = useWorkspaceStore.getState()
  if (setlist) workspace.setCurrentSetlistId(id)
  else workspace.setCurrentBoardId(id)

  // A song can also exist only as layers, like on the board made by „Pe tablă”
  const items = useBoardSetlistStore.getState().byBoard[id]?.items || []
  const songIds = [
    ...getBoardProgram(id, items, setlist?.songIds || [], songs).map((s) => s.librarySongId),
    ...songsOnBoard(id).map((s) => s.songId),
  ].filter((songId) => songs.some((s) => s.id === songId))
  if (!songIds.includes(workspace.currentSongId ?? undefined)) {
    workspace.setCurrentSongId(songIds[0] ?? null)
  }
}

/** Ends everything that was started for the program being left. */
export function closeProgram() {
  // Nothing outside the board shows that the click is still running
  clickLiveScheduler.stop()

  const workspace = useWorkspaceStore.getState()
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
    const picked = songsOnBoard(boardId).filter((s) => chosen.some((id) => s.layerIds.has(id)))
    // Selecting everything says nothing about which song is meant
    if (picked.length !== 1) return

    const [song] = picked
    useWorkspaceStore.getState().setCurrentSongId(song.songId ?? null)
    if (!song.songId) {
      // Without a library song, only the row tells which one is current
      const { byBoard, setActiveItem } = useBoardSetlistStore.getState()
      const row = byBoard[boardId]?.items.find((it) => isSameTitle(it.title, song.title))
      if (row) setActiveItem(boardId, row.id)
    }
  })
}
