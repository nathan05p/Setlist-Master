import { chartOfItem, withChart } from '@/domain/importPlan'
import { fetchPcoSongLyrics } from '@/lib/pcoApi'
import { useLibraryStore } from '@/store/useLibraryStore'

const songById = (id: string) => useLibraryStore.getState().songs.find((s) => s.id === id)

/**
 * Brings the chart of a song that has none from Planning Center and keeps it in the library.
 * Returns the chart of the song; '' when there is none anywhere or it cannot be reached.
 */
export async function fetchMissingChart(songId: string, pcoSongId: string): Promise<string> {
  try {
    const { best, arrangements } = await fetchPcoSongLyrics(pcoSongId)
    // Something may have been written while the answer was on its way
    const song = songById(songId)
    if (song) {
      const own = arrangements?.find((a) => a.id === song.pco?.arrangementId)
      const from = own && chartOfItem(own) ? own : best
      const filled = from ? withChart(song, chartOfItem(from), from.chordChartKey) : song
      if (filled !== song) {
        useLibraryStore.getState().updateSong(songId, { chart: filled.chart, original_key: filled.original_key })
      }
    }
  } catch (error) {
    console.error('Foaia piesei nu a putut fi adusă din Planning Center', error)
  }
  return songById(songId)?.chart ?? ''
}
