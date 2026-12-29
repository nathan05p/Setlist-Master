import { program, row, song } from '@/domain/testData'
import { songsForProgram, type ProgramSong } from '@/domain/program'
import type { CanvasLayer } from '@/types/canvas'
import { toLayoutItem, type KeyRow } from './boardSongs'
import { buildBoardSongDropLayers } from './smartChords'

export const songs = [
  song('s1', { title: 'Oceans', original_key: 'D', tempo: 66, chart: '[Verse 1]\n[D]Pașii mei pe [A]mal se duc' }),
  song('s2', { title: 'Har', original_key: 'F', chart: '[F]Dimineața vine [Bb]iar' }),
]

export const rowsOf = (...items: ReturnType<typeof row>[]): ProgramSong[] =>
  songsForProgram(program('p', { items }), songs)

export const board = { boardKey: 'G', boardTranspose: 0, boardDisplayFormat: 'letters' as const }

export const key = (itemId: string, songId: string, steps: number): KeyRow => ({
  itemId,
  songId,
  title: songs.find((s) => s.id === songId)!.title,
  steps,
})

/** A song placed on the board for a row, as the app does it */
export const place = (songId: string, itemId: string, { x = 0, y = 0 } = {}): CanvasLayer[] =>
  buildBoardSongDropLayers(toLayoutItem(rowsOf(row(itemId, songId))[0]), 'p', x, y)

/** The same layers as they were saved before stage 1; the oldest had at most a group */
export const strip = (layers: CanvasLayer[], { keepGroup = false } = {}): CanvasLayer[] =>
  layers.map((layer) => {
    const old = { ...layer }
    delete old.programItemId
    delete old.chartStamp
    if (keepGroup) {
      delete old.placementId
      delete old.songRef
      old.groupId = 'g1'
    }
    return old
  })

const loose = (id: string, type: CanvasLayer['type'], x: number, y: number, content: object): CanvasLayer => ({
  id,
  song_id: 'p',
  type,
  content,
  x,
  y,
  rotation: 0,
  z_index: 1,
  is_locked: false,
})
export const text = (id: string, x: number, y: number, words: string) =>
  loose(id, 'TEXT', x, y, { text: words, fontSize: 16 })
export const drawing = (id: string) =>
  loose(id, 'DRAWING', 110, 90, { points: [0, 0, 200, 40], stroke: '#111111', strokeWidth: 3 })
export const chord = (id: string, name: string, x = 5000, content = {}) =>
  loose(id, 'CHORD', x, -900, { chord: name, ...content })
