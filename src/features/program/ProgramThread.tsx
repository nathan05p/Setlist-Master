'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong, MomentItem, SongItem } from '@/domain/model'
import { minutesOf } from '@/domain/duration'
import { isTypingTarget } from '@/lib/keyboard'
import { counted } from '@/lib/romanian'
import { useLibraryStore } from '@/store/useLibraryStore'
import { AddMomentDialog } from './AddMomentDialog'
import { AddSongDialog } from './AddSongDialog'
import { giveBackRoom, holdPlace } from './heldPlace'
import { MomentRow } from './MomentRow'
import { prefersReducedMotion, slideFrom } from './motion'
import { ProgramClick } from './ProgramClick'
import { moveRow, redoLast, removeRow, undoLast } from './programActions'
import { KeyFact, SongRow } from './SongRow'
import { headerTexts, threadTexts as t } from './texts'
import { ThreadNode } from './ThreadNode'
import { ToBoard } from './ToBoard'

type Entry = { title: string } & (
  | { item: SongItem; song: LibrarySong; order: number }
  | { item: MomentItem; song?: undefined; order?: undefined }
)

const onlyUpAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 })
// Kept out of the component: new objects would draw every row again, at every letter typed
const MODIFIERS = [onlyUpAndDown]
const POINTER = { activationConstraint: { distance: 4 } }
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates, scrollBehavior: 'auto' as const }
const DROP = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
const ADD = 'inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-bold transition-colors sm:px-5'
const QUIET = 'border border-[#C9C6BC] bg-[#FAF9F6] hover:border-[#354659]'
const DARK = 'bg-[#1F1F1D] text-[#FAF9F6] hover:bg-[#354659]'

interface ProgramThreadProps {
  programId: string
  /** The open row; kept by the screen, so that it is still open after Live or the board */
  openId: string | null
  onOpen: (itemId: string | null) => void
}

/** The service as one thread: songs and moments in their order, with what happens between them. */
export function ProgramThread({ programId, openId, onOpen }: ProgramThreadProps) {
  const program = useProgramStore((s) => s.programs.find((p) => p.id === programId))
  const songs = useLibraryStore((s) => s.songs)
  const [adding, setAdding] = useState<'song' | 'moment' | null>(null)
  const [liftedId, setLiftedId] = useState<string | null>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)

  const items = program?.items
  const entries = useMemo(() => {
    const byId = new Map(songs.map((s) => [s.id, s]))
    let order = 0
    return (items ?? []).flatMap((item): Entry[] => {
      if (item.kind === 'moment') return [{ item, title: item.title }]
      const song = byId.get(item.songId)
      return song ? [{ item, song, title: song.title, order: (order += 1) }] : []
    })
  }, [items, songs])
  // The same list for as long as the order is the same, for the same reason
  const orderKey = JSON.stringify(entries.map((e) => e.item.id))
  const ids = useMemo((): string[] => JSON.parse(orderKey), [orderKey])
  const latest = useRef({ ids, openId })
  useLayoutEffect(() => {
    latest.current = { ids, openId }
  })

  const rowOf = (id: string) => listRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)

  // The row that was open closes above this one, which would otherwise jump away from the finger
  const held = useRef<{ id: string; top: number } | null>(null)
  const toggle = useCallback(
    (id: string) => {
      const row = rowOf(id)
      held.current = row ? { id, top: row.getBoundingClientRect().top } : null
      onOpen(latest.current.openId === id ? null : id)
    },
    [onOpen]
  )
  useLayoutEffect(() => {
    const { id, top } = held.current ?? {}
    held.current = null
    const row = id && rowOf(id)
    if (row && scrollerRef.current) scrollerRef.current.scrollTop += row.getBoundingClientRect().top - top!
  }, [openId])

  // Coming back from Live or from the board
  useLayoutEffect(() => {
    if (latest.current.openId) rowOf(latest.current.openId)?.scrollIntoView({ block: 'start' })
  }, [])

  // A row moved from its menu, or put back by Ctrl+Z, slides to its place; a dragged one is there already
  const order = useRef(ids)
  const wasDragged = useRef(false)
  useLayoutEffect(() => {
    const before = order.current
    const isDragged = wasDragged.current
    order.current = ids
    wasDragged.current = false
    if (isDragged || before === ids || before.length !== ids.length || before.every((id, i) => id === ids[i])) return
    const rows = new Map(ids.map((id) => [id, rowOf(id)]))
    if (before.some((id) => !rows.get(id))) return
    let top = 0
    const topBefore = new Map(before.map((id) => [id, (top += rows.get(id)!.offsetHeight) - rows.get(id)!.offsetHeight]))
    top = 0
    for (const id of ids) {
      const row = rows.get(id)!
      slideFrom(row, topBefore.get(id)! - top)
      top += row.offsetHeight
    }
  }, [ids])

  const move = useCallback(
    (id: string, by: 1 | -1) => {
      const next = latest.current.ids[latest.current.ids.indexOf(id) + by]
      if (next) moveRow(programId, id, next)
    },
    [programId]
  )

  const takeOut = useCallback(
    (id: string) => {
      const at = latest.current.ids.indexOf(id)
      const next = latest.current.ids[at + 1] ?? latest.current.ids[at - 1]
      if (latest.current.openId === id) onOpen(null)
      removeRow(programId, id)
      // The menu it was chosen from is gone, and the focus with it
      requestAnimationFrame(() => {
        const title = next && rowOf(next)?.querySelector<HTMLElement>('[data-open-row]')
        ;(title || addRef.current)?.focus({ preventScroll: true })
      })
    },
    [programId, onOpen]
  )

  const isLifted = liftedId !== null
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || isLifted) return
      const key = e.key.toLowerCase()
      const isRedo = (key === 'z' && e.shiftKey) || key === 'y'
      if (key !== 'z' && !isRedo) return
      // A field takes back its own letters, and a window works on something else
      if (isTypingTarget(e.target) || document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      if (isRedo) redoLast(programId)
      else undoLast(programId)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [programId, isLifted])

  const sensors = useSensors(
    useSensor(MouseSensor, POINTER),
    useSensor(TouchSensor, POINTER),
    useSensor(KeyboardSensor, KEYBOARD)
  )
  const announcements = useMemo((): Announcements => {
    const title = (id: unknown) => entries.find((e) => e.item.id === id)?.title ?? ''
    const place = (id: unknown) => ids.indexOf(String(id)) + 1
    // A row just lifted is over its own place, which was already said
    let said = 0
    return {
      onDragStart: ({ active }) => {
        said = place(active.id)
        return t.lifted(title(active.id), said, ids.length)
      },
      onDragOver: ({ active, over }) => {
        if (!over || place(over.id) === said) return undefined
        said = place(over.id)
        return t.over(title(active.id), said, ids.length)
      },
      onDragEnd: ({ active, over }) => t.dropped(title(active.id), place((over ?? active).id), ids.length),
      onDragCancel: ({ active }) => t.dropCancelled(title(active.id)),
    }
  }, [entries, ids])

  const roomTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const parts = () =>
    scrollerRef.current && contentRef.current && listRef.current
      ? { scroller: scrollerRef.current, content: contentRef.current, list: listRef.current }
      : null
  const giveBack = () => {
    clearTimeout(roomTimer.current)
    const thread = parts()
    if (thread) giveBackRoom(thread)
  }

  const lift = ({ active }: DragStartEvent) => {
    giveBack()
    // An open row is too tall to be carried, and too tall for the others to find their place beside
    // it. It closes before the places of the rows are measured.
    const thread = parts()
    const handle = rowOf(String(active.id))?.querySelector('[data-handle]')
    if (openId && thread && handle) holdPlace(thread, handle, () => onOpen(null))
    setLiftedId(String(active.id))
  }
  const letGo = () => {
    setLiftedId(null)
    // After the row has settled
    roomTimer.current = setTimeout(giveBack, prefersReducedMotion() ? 0 : DROP.duration)
  }

  const drop = ({ active, over }: DragEndEvent) => {
    letGo()
    if (!over || over.id === active.id) return
    wasDragged.current = true
    moveRow(programId, String(active.id), String(over.id))
  }

  /** The row was added at the end; a song made just now is opened, because it has nothing yet */
  const showAdded = (id: string, isNew = false) => {
    setAdding(null)
    if (isNew) onOpen(id)
    requestAnimationFrame(() => rowOf(id)?.scrollIntoView({ block: isNew ? 'start' : 'nearest' }))
  }

  if (!program) return null
  const lifted = entries.find((e) => e.item.id === liftedId)
  const hasSongs = entries.some((e) => e.song)
  const songCount = entries.filter((e) => e.song).length
  const momentSeconds = program.items.reduce((sum, i) => sum + (i.kind === 'moment' ? (i.durationSec ?? 0) : 0), 0)
  const row = { programId, onToggle: toggle, onMove: move, onTakeOut: takeOut }

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]">
        <div ref={contentRef} className="mx-auto flex min-h-full max-w-[880px] flex-col px-2 sm:px-6">
          {entries.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
              <h2 className="text-balance text-[24px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[28px]">
                {t.emptyTitle}
              </h2>
              <p className="mt-2 max-w-[44ch] text-balance text-[15px] leading-relaxed text-[#5C5A54]">{t.emptyHint}</p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col sm:my-7 sm:rounded-[14px] sm:border sm:border-[#E4E1D9] sm:bg-[#FDFCFA] sm:px-5 sm:shadow-[0_30px_60px_-44px_rgba(26,26,24,0.5)]">
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-3 text-[14px] text-[#5C5A54] sm:border-b sm:border-[#E4E1D9] sm:py-3">
              <p>
                {[
                  songCount > 0 && counted(songCount, 'piesă', 'piese'),
                  momentSeconds > 0 && t.moments(minutesOf(momentSeconds)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {program.metronome && <ProgramClick programId={programId} metronome={program.metronome} />}
            </div>
            <DndContext
              id={`fir-${programId}`}
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={MODIFIERS}
              accessibility={{ announcements, screenReaderInstructions: { draggable: t.dragHelp } }}
              onDragStart={lift}
              onDragEnd={drop}
              onDragCancel={letGo}
            >
              <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                <ol ref={listRef} aria-label={t.rows} className="flex-1 pb-4 pt-2 sm:pt-4">
                  {entries.map((entry, i) => {
                    const shared = {
                      ...row,
                      isFirst: i === 0,
                      isLast: i === entries.length - 1,
                      isOpen: entry.item.id === openId,
                    }
                    return entry.song ? (
                      <SongRow
                        key={entry.item.id}
                        {...shared}
                        item={entry.item}
                        song={entry.song}
                        order={entry.order}
                        isFromPlan={!!program.source || entry.item.keyHintFrom === 'plan'}
                      />
                    ) : (
                      <MomentRow key={entry.item.id} {...shared} item={entry.item} />
                    )
                  })}
                </ol>
              </SortableContext>
              <DragOverlay dropAnimation={prefersReducedMotion() ? null : DROP}>
                {lifted && <LiftedRow entry={lifted} />}
              </DragOverlay>
            </DndContext>
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-[#DFDDD5] pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-[880px] flex-wrap items-center gap-2 px-3 sm:gap-2.5 sm:px-6">
          <button ref={addRef} type="button" onClick={() => setAdding('song')} className={`${ADD} ${hasSongs ? QUIET : DARK}`}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t.addSong}
          </button>
          <button type="button" onClick={() => setAdding('moment')} className={`${ADD} ${QUIET}`}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t.addMoment}
          </button>
          {!hasSongs && (
            <p id="live-off" className="text-[14px] text-[#5C5A54] sm:ml-2">
              {headerTexts.liveNeedsSong}
            </p>
          )}
          <ToBoard program={program} />
        </div>
      </div>

      <AddSongDialog
        open={adding === 'song'}
        onOpenChange={(open) => setAdding(open ? 'song' : null)}
        program={program}
        onAdded={showAdded}
      />
      <AddMomentDialog
        open={adding === 'moment'}
        onOpenChange={(open) => setAdding(open ? 'moment' : null)}
        programId={programId}
        onAdded={showAdded}
      />
    </main>
  )
}

/** What is carried while a row is dragged */
function LiftedRow({ entry }: { entry: Entry }) {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[52px] cursor-grabbing items-center rounded-[20px] bg-[#FAF9F6] pr-6 shadow-[0_0_0_1.5px_#354659,0_22px_40px_-18px_rgba(26,26,24,0.5)]"
    >
      <ThreadNode order={entry.order} isOpen />
      <span className="min-w-0 flex-1 truncate py-4 pl-1.5 text-[17px] font-extrabold">{entry.title}</span>
      {entry.song && <KeyFact song={entry.song} steps={entry.item.transpose} />}
    </div>
  )
}
