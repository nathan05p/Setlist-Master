export type LayerType = 'TEXT' | 'CHORD' | 'DRAWING' | 'NOTE' | 'MARKER' | 'SHAPE' | 'AUDIO'

export interface AudioLayerContent {
  audioId: string
  name: string
  duration: number
  peaks: number[]
  color?: string
  songId?: string | null
  trimStart?: number
  trimEnd?: number
  loop?: boolean
  volume?: number
  playbackRate?: number
  mimeType?: string
  fileSize?: number
  offlineCached?: boolean
}

export interface CanvasLayer {
  id: string
  song_id: string
  type: LayerType
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: any
  x: number
  y: number
  width?: number
  height?: number
  rotation: number
  z_index: number
  is_locked: boolean
  parent_layer_id?: string | null
  groupId?: string
  /** Shared by all layers created when one song is placed on a board */
  placementId?: string
  /** Library id of the song these layers were built from */
  songRef?: string
  /** Row of the program these layers belong to */
  programItemId?: string
  /** Tells whether the song's chart has changed since these layers were made */
  chartStamp?: string
  /** Set while the board is on A4 pages: the width of a page, the place on the free board and the one it was given */
  sheet?: {
    width: number
    from?: { x: number; y: number; width?: number; height?: number }
    at?: { x: number; y: number }
  }
  /** The song on whose page this was put, when it stands too far from it on the free board to tell */
  withSong?: string
}
