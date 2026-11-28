export interface User {
  id: string
  email: string
}

export interface Folder {
  id: string
  user_id: string
  name: string
  parent_id: string | null
  created_at: string
  setlists?: Setlist[] // Added for UI nested state
}

export interface Setlist {
  id: string
  user_id: string
  folder_id: string | null
  name: string
  event_date: string | null
  details: string | null
  created_at: string
  songIds?: string[] // Added for UI state
}

export interface SongSection {
  id: string
  name: string
  progression: string | null
  lyrics: string | null
}

export interface Song {
  id: string
  user_id: string
  title: string
  original_key: string
  tempo: number | null
  time_signature: string | null
  lyrics: string | null
  structure: SongSection[] | null
  has_track: boolean
  track_url: string | null
  created_at: string
  updated_at: string
  
  // UI Compatibility (temporar până la implementarea full SetlistSong)
  display_format?: 'letters' | 'nashville' | 'solfege'
  transpose_steps?: number
  theme?: string
}

export interface SongStructurePreset {
  id: string
  user_id: string | null
  name: string
  sections: string[]
  created_at: string
}

export interface SetlistSong {
  id: string
  setlist_id: string
  song_id: string
  order_index: number
  custom_key: string | null
  transpose_steps: number
  display_format: 'letters' | 'nashville' | 'solfege'
}

export interface Board {
  id: string
  name: string
  details?: string
}
