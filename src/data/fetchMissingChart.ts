import { fetchPcoSongLyrics } from '@/lib/pcoApi'
import { useLibraryStore } from '@/store/useLibraryStore'

const songById = (id: string) => useLibraryStore.getState().songs.find((s) => s.id === id)

/**
 * Brings the chart of a song that has none from Planning Center and keeps it in the library.
 * Returns the chart of the song; '' when there is none anywhere or it cannot be reached.
 */
export async function fetchMissingChart(songId: string, pcoSongId: string): Promise<string> {
  try {
    const { best } = await fetchPcoSongLyrics(pcoSongId)
    const chart = (best?.chordChart || best?.lyrics || '').trim()
    // Something may have been written while the answer was on its way
    const song = songById(songId)
    if (chart && song && !song.chart.trim()) {
      useLibraryStore.getState().updateSong(songId, {
        chart,
        ...(!song.original_key && best?.chordChartKey && { original_key: best.chordChartKey }),
      })
    }
  } catch (error) {
    console.error('Foaia piesei nu a putut fi adusă din Planning Center', error)
  }
  return songById(songId)?.chart ?? ''
}
