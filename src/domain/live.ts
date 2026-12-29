import { minutesOf } from './duration'
import type { LibrarySong, MomentItem, Program } from './model'
import { songsForProgram, type ProgramSong } from './program'

interface Following {
  /** All that is said of what comes next; '' at the end */
  after: string
  /** Its two parts: what the player does until then, which may be '', and the name of the next step */
  transition: string
  following: string
}

/** One screen of Live: a song, or a moment between songs */
export type LiveStepData = Following &
  (
    | { kind: 'song'; itemId: string; order: number; row: ProgramSong }
    | { kind: 'moment'; itemId: string; item: MomentItem; next: ProgramSong | null }
  )

const LAST: Following = { after: '', transition: '', following: '' }

const nameOf = (step: LiveStepData): string => {
  if (step.kind === 'song') return step.row.song.title
  const { title, durationSec } = step.item
  return durationSec === null ? title : `${title} (${minutesOf(durationSec)} min)`
}

/** The program as it is played, one step after another; only songs are counted */
export function liveSteps(program: Program, songs: LibrarySong[]): { steps: LiveStepData[]; songCount: number } {
  const rows = songsForProgram(program, songs)
  const steps = program.items.flatMap((item): LiveStepData[] => {
    if (item.kind === 'moment') return [{ kind: 'moment', itemId: item.id, item, next: null, ...LAST }]
    const row = rows.find((r) => r.item === item)
    return row ? [{ kind: 'song', itemId: item.id, order: row.order, row, ...LAST }] : []
  })

  let next: ProgramSong | null = null
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    const { transitionAfter } = step.kind === 'song' ? step.row.item : step.item
    if (steps[i + 1]) {
      step.transition = transitionAfter.trim()
      step.following = nameOf(steps[i + 1])
      step.after = [step.transition, step.following].filter(Boolean).join(' → ')
    }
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
