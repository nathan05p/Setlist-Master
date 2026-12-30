import { newId } from '@/data/useProgramStore'
import { useCanvasStore } from '@/store/useCanvasStore'

/** A line of text on the board of a program, under everything that is there. */
export function putOnBoard(programId: string, title: string, notes: string) {
  const { layers, addLayers } = useCanvasStore.getState()
  const onBoard = layers.filter((l) => l.song_id === programId)
  const x = onBoard.length ? Math.min(...onBoard.map((l) => l.x)) : 120
  const y = onBoard.length ? Math.max(...onBoard.map((l) => l.y + (l.height ?? 40))) + 60 : 120
  const text = (id: string, content: object, dy: number) => ({
    id: `${newId()}-${id}`,
    song_id: programId,
    type: 'TEXT' as const,
    content: { fontFamily: 'Plus Jakarta Sans', ...content },
    x,
    y: y + dy,
    rotation: 0,
    z_index: onBoard.length + 10,
    is_locked: false,
  })
  addLayers([
    text('nume', { text: title, fontSize: 22, fill: '#354659', fontStyle: 'bold' }, 0),
    text('note', { text: notes, fontSize: 18, fill: '#1A1A18' }, 34),
  ])
}
