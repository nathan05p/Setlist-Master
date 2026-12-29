import { minutesOf } from './duration'
import type { LibrarySong, MomentItem, Program } from './model'
import { songsForProgram, type ProgramSong } from './program'

/** One screen of Live: a song, or a moment between songs. `after` says what comes next; '' at the end. */
export type LiveStepData =
  | { kind: 'song'; itemId: string; order: number; row: ProgramSong; after: string }
  | { kind: 'moment'; itemId: string; item: MomentItem; next: ProgramSong | null; after: string }

const nameOf = (step: LiveStepData): string => {
  if (step.kind === 'song') return step.row.song.title
  const { title, durationSec } = step.item
  return durationSec === null ? title : `${title} (${minutesOf(durationSec)} min)`
}

/** The program as it is played, one step after another; only songs are counted */
export function liveSteps(program: Program, songs: LibrarySong[]): { steps: LiveStepData[]; songCount: number } {
  const rows = songsForProgram(program, songs)
  const steps = program.items.flatMap((item): LiveStepData[] => {
    if (item.kind === 'moment') return [{ kind: 'moment', itemId: item.id, item, next: null, after: '' }]
    const row = rows.find((r) => r.item === item)
    return row ? [{ kind: 'song', itemId: item.id, order: row.order, row, after: '' }] : []
  })

  let next: ProgramSong | null = null
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    const { transitionAfter } = step.kind === 'song' ? step.row.item : step.item
    const following = steps[i + 1]
    if (following) step.after = [transitionAfter.trim(), nameOf(following)].filter(Boolean).join(' → ')
    if (step.kind === 'song') next = step.row
    else step.next = next
  }
  return { steps, songCount: rows.length }
}

/** Where someone is in the program. The row says it; the index is for when that row is taken out. */
export interface LivePlace {
  itemId: string
  index: number
}

/** The step to show for a place: its row, wherever it is now, or else the nearest one; -1 when there is none */
export function placeIn(steps: LiveStepData[], place: LivePlace | null): number {
  if (!place) return steps.length ? 0 : -1
  const at = steps.findIndex((s) => s.itemId === place.itemId)
  return at === -1 ? Math.min(place.index, steps.length - 1) : at
}
