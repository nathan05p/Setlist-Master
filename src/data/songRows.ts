import { sameChart } from '@/domain/chartMerge'
import { semitonesBetween } from '@/domain/key'
import type { SongItem } from '@/domain/model'
import { lastTransposeOf, normalizeTitle, toLocalDate } from '@/domain/program'
import type { ExtractedSongMeta } from '@/lib/ai/imageUtils'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import type { PcoItem, PcoPlan } from '@/store/usePcoStore'
import type { Song } from '@/types/database'
import { giveKey } from './songKey'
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

/**
 * The row in the key asked for. A key that no transposition leads to, like a minor one for a major
 * song, stays written on the row.
 */
export function rowInKey(row: SongItem, song: Song, key: string | undefined): SongItem {
  if (!key) return row
  const steps = semitonesBetween(song.original_key, key)
  return steps === null ? { ...row, keyHint: key } : { ...row, transpose: steps }
}

/** The row in the key the user chose. A song without a key takes it, however the row is moved. */
export function rowInChosenKey(row: SongItem, song: Song, key: string): SongItem {
  if (song.original_key || !key) return rowInKey(row, song, key)
  giveKey(song.id, key, row.transpose)
  return row
}

const songById = (id: string) => useLibraryStore.getState().songs.find((s) => s.id === id)!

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
    const missing = {
      ...(chart && !known.chart.trim() && { chart }),
      ...(pco && !known.pco && { pco }),
    }
    if (Object.keys(missing).length) updateSong(known.id, missing)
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
  return songById(id!)
}

/**
 * The library song for a chart the AI has read: the one with that title when it has no chart or the
 * same one, otherwise a new song. A chart already written is never replaced.
 */
export function addSongFromAi(meta: ExtractedSongMeta | null, chart: string): Song {
  const { songs, addSong, updateSong } = useLibraryStore.getState()
  const title = meta?.title || 'Piesă extrasă din poză'
  const read = {
    original_key: meta?.key || '',
    tempo: meta?.bpm || null,
    time_signature: meta?.meter || null,
  }
  const sameTitle = songs.filter((s) => normalizeTitle(s.title) === normalizeTitle(title))
  const known =
    sameTitle.find((s) => sameChart(s.chart, chart)) ?? sameTitle.find((s) => !s.chart.trim())
  if (!known) {
    const arrangement = sameTitle.length > 0 && { arrangement: 'Varianta citită de AI' }
    return songById(addSong(newSong({ title, ...read, chart, ...arrangement })))
  }
  if (!known.chart.trim() && chart.trim()) {
    updateSong(known.id, {
      chart,
      original_key: known.original_key || read.original_key,
      tempo: known.tempo ?? read.tempo,
      time_signature: known.time_signature ?? read.time_signature,
    })
  }
  return songById(known.id)
}

/** One row for each song of a plan. What the plan says about the day stays on the row. */
function rowsOfPlan(items: PcoItem[]): SongItem[] {
  return items
    .filter((item) => item.itemType === 'song')
    .map((item) => {
      const song = songOfPlanItem(item)
      // The plan says in which key the song is sung that day
      const row = rowInKey(newSongRow(song), song, item.songKey)
      const notes = (item.notes || []).map((n) => `[${n.category}] ${n.content}`)
      return {
        ...row,
        bpm: item.bpm && item.bpm !== song.tempo ? item.bpm : null,
        note: [item.description, ...notes].filter(Boolean).join('\n'),
        pcoItemId: item.id,
      }
    })
}

/** The day of the plan where the user is; its time comes in UTC */
function dayOfPlan(sortDate: string | undefined): string | null {
  if (!sortDate || /^\d{4}-\d{2}-\d{2}$/.test(sortDate)) return sortDate || null
  const time = new Date(sortDate)
  return Number.isNaN(time.getTime()) ? null : toLocalDate(time)
}

/** A program with the songs of a plan, in its order. Returns the id of the program. */
export function createProgramFromPlan(plan: PcoPlan, items: PcoItem[], title: string): string {
  return useProgramStore.getState().createProgram({
    title,
    date: dayOfPlan(plan.sortDate),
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
