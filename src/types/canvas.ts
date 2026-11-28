export type LayerType = 'TEXT' | 'CHORD' | 'DRAWING' | 'NOTE' | 'MARKER' | 'SHAPE'

export interface CanvasLayer {
  id: string
  song_id: string
  type: LayerType
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: any // will type more specifically later
  x: number
  y: number
  width?: number
  height?: number
  rotation: number
  z_index: number
  is_locked: boolean
  parent_layer_id?: string | null
  groupId?: string
}
