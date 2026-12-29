import { semitonesBetween } from '@/domain/key'
import type { SongItem } from '@/domain/model'
import { lastTransposeOf, normalizeTitle } from '@/domain/program'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import type { PcoItem, PcoPlan } from '@/store/usePcoStore'
import type { Song } from '@/types/database'
import { newId, useProgramStore } from './useProgramStore'

/** A row that is not in a program yet. It starts in the key the song was last used in. */
export function newSongRow(song: Song): SongItem {
  const { programs } = useProgramStore.getState()
  return {
    id: newId(),
    kind: 'song',
    songId: song.id,
    transpose: lastTransposeOf(programs, song.id) ?? song.transpose_steps ?? 0,
    bpm: null,
    note: '',
    transitionAfter: '',
  }
}

/** The library song of an item from Planning Center, added to the library if it is not there */
export function songOfPlanItem(item: Omit<PcoItem, 'id' | 'itemType' | 'length' | 'sequence'>): Song {
  const { songs, addSong, updateSong } = useLibraryStore.getState()
  const chart = (item.chordChart || item.lyrics || '').trim()
  const pco = item.songId && {
    songId: item.songId,
    arrangementId: item.arrangementId ?? null,
    chartSnapshot: item.chordChart || '',
  }
  const known =
    (pco &&
      songs.find(
        (s) =>
          s.pco?.songId === pco.songId &&
          (!s.pco.arrangementId || !pco.arrangementId || s.pco.arrangementId === pco.arrangementId)
      )) ||
    songs.find((s) => !s.pco && normalizeTitle(s.title) === normalizeTitle(item.title))

  let id = known?.id
  if (known) {
    if (chart && !known.chart.trim()) updateSong(known.id, { chart })
  } else {
    id = addSong(
      newSong({
        title: item.title,
        original_key: item.songKey || '',
        tempo: item.bpm || null,
        time_signature: item.meter || null,
        chart,
        ...(item.arrangementName && { arrangement: item.arrangementName }),
        ...(pco && { pco }),
      })
    )
  }
  return useLibraryStore.getState().songs.find((s) => s.id === id)!
}

/** One row for each song of a plan. What the plan says about the day stays on the row. */
function rowsOfPlan(items: PcoItem[]): SongItem[] {
  return items
    .filter((item) => item.itemType === 'song')
    .map((item) => {
      const song = songOfPlanItem(item)
      const row = newSongRow(song)
      // The plan says in which key the song is sung that day
      const steps = item.songKey ? semitonesBetween(song.original_key, item.songKey) : null
      const notes = (item.notes || []).map((n) => `[${n.category}] ${n.content}`)
      return {
        ...row,
        transpose: steps ?? row.transpose,
        bpm: item.bpm && item.bpm !== song.tempo ? item.bpm : null,
        note: [item.description, ...notes].filter(Boolean).join('\n'),
        pcoItemId: item.id,
        ...(item.songKey && steps === null && { keyHint: item.songKey }),
      }
    })
}

/** A program with the songs of a plan, in its order. Returns the id of the program. */
export function createProgramFromPlan(plan: PcoPlan, items: PcoItem[], title: string): string {
  return useProgramStore.getState().createProgram({
    title,
    date: plan.sortDate?.slice(0, 10) || null,
    details: `Planning Center • ${plan.serviceTypeName}`,
    items: rowsOfPlan(items),
    source: {
      kind: 'planning-center',
      serviceTypeId: plan.serviceTypeId,
      planId: plan.id,
      lastPulledAt: new Date().toISOString(),
    },
  })
}
