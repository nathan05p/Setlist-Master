import type { ProgramItem } from '@/domain/model'
import { useCanvasStore } from '@/store/useCanvasStore'
import { newId, useProgramStore } from './useProgramStore'

/**
 * A new program with the same rows and the same board. It has no day yet, so what was written only
 * for that day of a song stays behind. Returns its id.
 */
export function duplicateProgram(id: string, title: string): string | null {
  const { programs, createProgram, updateProgram } = useProgramStore.getState()
  const source = programs.find((p) => p.id === id)
  if (!source) return null

  const rowIds = new Map(source.items.map((i) => [i.id, newId()]))
  const items = source.items.map((item): ProgramItem => {
    const copy = { ...item, id: rowIds.get(item.id)! }
    // The copy is not the plan from Planning Center
    delete copy.pcoItemId
    if (copy.kind !== 'song') return copy
    return { ...copy, note: '', ...(copy.keyHint && source.source && { keyHintFrom: 'plan' as const }) }
  })
  const copyId = createProgram({ title, details: source.details, items })
  if (source.metronome) updateProgram(copyId, { metronome: source.metronome })

  // The end of a layer's id says what it is, so the old one stays inside the new one
  const layerId = (old: string) => `${copyId}-${old}`
  useCanvasStore.setState((s) => ({
    layers: [
      ...s.layers,
      ...s.layers
        .filter((l) => l.song_id === id)
        .map((l) => ({
          ...l,
          id: layerId(l.id),
          song_id: copyId,
          ...(l.parent_layer_id && { parent_layer_id: layerId(l.parent_layer_id) }),
          ...(l.programItemId && { programItemId: rowIds.get(l.programItemId) }),
        })),
    ],
  }))
  return copyId
}
