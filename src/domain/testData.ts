import type { LibrarySong, Program, SongItem } from './model'

export const program = (id: string, over: Partial<Program> = {}): Program => ({
  id,
  title: id,
  date: null,
  details: '',
  items: [],
  source: null,
  lastView: 'fir',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  lastOpenedAt: null,
  ...over,
})

export const song = (id: string, over: Partial<LibrarySong> = {}): LibrarySong => ({
  id,
  user_id: 'u',
  title: id,
  original_key: 'G',
  tempo: null,
  time_signature: null,
  chart: '[G]Vers',
  notes: '',
  has_track: false,
  track_url: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...over,
})

export const row = (id: string, songId: string, over: Partial<SongItem> = {}): SongItem => ({
  id,
  kind: 'song',
  songId,
  transpose: 0,
  bpm: null,
  note: '',
  transitionAfter: '',
  ...over,
})
