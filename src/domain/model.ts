export type DisplayFormat = 'letters' | 'nashville' | 'solfege'

export interface Program {
  id: string
  title: string
  date: string | null // AAAA-LL-ZZ, without a time
  details: string
  items: ProgramItem[] // list order is service order
  source: null | {
    kind: 'planning-center'
    serviceTypeId: string
    planId: string
    lastPulledAt: string
  }
  lastView: 'fir' | 'tabla'
  /** A click for the whole program, beside the ones of its songs */
  metronome?: { bpm: number; meter: string } | null
  createdAt: string
  updatedAt: string
  lastOpenedAt: string | null
}

export type ProgramItem = SongItem | MomentItem

export interface SongItem {
  id: string
  kind: 'song'
  songId: string
  transpose: number // semitones from the original, in this program only
  bpm: number | null // null = the song's BPM
  note: string
  transitionAfter: string
  keyHint?: string // key found during migration that did not match the song
  keyHintFrom?: 'plan' // the hint is from Planning Center, in a copy that is not that plan any more
  pcoItemId?: string
}

export interface MomentItem {
  id: string
  kind: 'moment'
  title: string
  durationSec: number | null
  note: string
  transitionAfter: string
  pcoItemId?: string
}

export interface LibrarySong {
  id: string
  user_id: string
  title: string
  original_key: string // '' = unknown
  tempo: number | null
  time_signature: string | null
  chart: string // ChordPro, the only source of chords and lyrics
  notes: string
  arrangement?: string
  pco?: { songId: string; arrangementId: string | null; chartSnapshot: string }
  theme?: string
  has_track: boolean
  track_url: string | null
  created_at: string
  updated_at: string
  // Only for the song's own board
  display_format?: DisplayFormat
  transpose_steps?: number
}
