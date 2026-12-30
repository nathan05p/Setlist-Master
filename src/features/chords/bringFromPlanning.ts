import { planSearch } from '@/data/songRows'
import { newId } from '@/data/useProgramStore'
import { bringSong } from '@/domain/importPlan'
import { fetchPcoSongLyrics, type PcoCatalogSong } from '@/lib/pcoApi'
import { useLibraryStore } from '@/store/useLibraryStore'

/**
 * The song from the Planning Center catalogue, in the library. One that is here already is not
 * doubled: only what it lacks is filled.
 */
export async function bringFromPlanning(found: PcoCatalogSong): Promise<{ id: string; hasChart: boolean }> {
  const { best, title } = await fetchPcoSongLyrics(found.id)
  const { song, songs } = bringSong(
    {
      id: '',
      itemType: 'song',
      title: title || found.title,
      songId: found.id,
      arrangementId: best?.id,
      arrangementName: best?.name,
      chartKey: best?.chordChartKey,
      songKey: best?.keys[0],
      bpm: best?.bpm ? Math.round(best.bpm) : undefined,
      meter: best?.meter,
      chordChart: best?.chordChart,
      lyrics: best?.lyrics,
    },
    useLibraryStore.getState().songs,
    { now: new Date().toISOString(), newId, ...planSearch() }
  )
  useLibraryStore.setState({ songs })
  return { id: song.id, hasChart: !!song.chart.trim() }
}
