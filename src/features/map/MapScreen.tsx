'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, LayoutGrid, Link2, Maximize, Minus, Plus, X } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { duplicateProgram } from '@/data/duplicateProgram'
import { useProgramStore } from '@/data/useProgramStore'
import { arrange, CARD_SIZE, HUB_SIZE, hubsOf, monthId, UNDATED, wiresOf, type Hub, type Point } from '@/domain/map'
import type { Program } from '@/domain/model'
import { toLocalDate } from '@/domain/program'
import { askToDelete } from '@/features/home/askToDelete'
import { subtitleOf } from '@/features/home/programFacts'
import { headerTexts } from '@/features/program/texts'
import { unionBounds } from '@/lib/boardGeometry'
import { capitalized, monthName } from '@/lib/romanian'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useMapStore } from '@/store/useMapStore'
import { HubCard, ProgramCard, type CardActions } from './cards'
import { LinkDialog, SongsDialog } from './dialogs'
import { mapTexts as t } from './texts'
import { useMapView, type View } from './useMapView'

/** Cards stop on the lines of the grid, so that they line up without effort */
const STEP = 24
const snap = (n: number) => Math.round(n / STEP) * STEP
/** Below this a press is a press, not a drag */
const SLACK = 5

type Gesture =
  | { kind: 'pan'; start: Point; view: View }
  | { kind: 'pinch'; distance: number; middle: Point }
  | { kind: 'card'; id: string; start: Point; at: Point; isMoved: boolean }
  | { kind: 'wire'; from: string }

interface Drop {
  program: Program
  hub: Hub
  at: Point
}

const TOOL =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-[14px] font-bold text-[#E6E3DB] transition-colors hover:bg-white/10 hover:text-[#FAF9F6]'

/** The end of a wire, and the side of the card it comes in through: 0 and -1 is from above */
interface End extends Point {
  dx: number
  dy: number
}

/** A wire leaves to the right and comes in straight, whatever the side */
const bend = (a: Point, b: End) => {
  const reach = b.dy ? Math.max(56, Math.abs(b.y - a.y) * 0.5) : Math.max(56, Math.abs(b.x - a.x) * 0.5)
  return {
    out: { x: a.x + Math.max(60, Math.abs(b.x - a.x) * (b.dy ? 0.7 : 0.5)), y: a.y },
    in: { x: b.x + b.dx * reach, y: b.y + b.dy * reach },
  }
}
const curve = (a: Point, b: End) => {
  const { out, in: end } = bend(a, b)
  return `M${a.x} ${a.y} C${out.x} ${out.y} ${end.x} ${end.y} ${b.x} ${b.y}`
}
const middleOf = (a: Point, b: End): Point => {
  const { out, in: end } = bend(a, b)
  return { x: (a.x + 3 * out.x + 3 * end.x + b.x) / 8, y: (a.y + 3 * out.y + 3 * end.y + b.y) / 8 }
}

/** All the programs on one surface, with wires from the months and groups they belong to. */
export function MapScreen() {
  const programs = useProgramStore((s) => s.programs)
  const songs = useLibraryStore((s) => s.songs)
  const { places, groups, links } = useMapStore()
  const { rootRef, worldRef, current, view, apply, toWorld, zoomAt, fit } = useMapView()
  const today = toLocalDate(new Date())

  const [moving, setMoving] = useState<{ id: string; at: Point } | null>(null)
  const [pulled, setPulled] = useState<{ from: string; to: Point; target: string | null } | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [linking, setLinking] = useState<string | null>(null)
  const [sending, setSending] = useState<{ from: string; to: string | null } | null>(null)
  const [lastMoved, setLastMoved] = useState<string | null>(null)
  const [isPanning, setIsPanning] = useState(false)

  const hubs = useMemo(() => hubsOf(programs, groups, links, today), [programs, groups, links, today])
  const wires = useMemo(() => wiresOf(programs, hubs, links), [programs, hubs, links])
  const arranged = useMemo(() => arrange(programs, hubs, wires), [programs, hubs, wires])
  const placeOf = (id: string): Point => (moving?.id === id ? moving.at : (places[id] ?? arranged[id]))

  const programOf = (id: string) => programs.find((p) => p.id === id)
  const nameOf = useCallback(
    (hub: Hub) =>
      hub.kind === 'month' ? capitalized(monthName(hub.title)) : hub.kind === 'undated' ? t.undated : hub.title,
    []
  )
  const sizeOf = (id: string) => {
    const program = programOf(id)
    return program ? CARD_SIZE[program.lastView] : HUB_SIZE
  }
  const outOf = (id: string): Point => {
    const { x, y } = placeOf(id)
    const { width, height } = sizeOf(id)
    return { x: x + width, y: y + height / 2 }
  }
  /** Through the side that faces where the wire comes from, so that the card does not cover it */
  const into = (id: string, from: string): End => {
    const { x, y } = placeOf(id)
    const { width, height } = sizeOf(id)
    const start = outOf(from)
    if (start.y <= y) return { x: x + width / 2, y, dx: 0, dy: -1 }
    if (start.y >= y + height) return { x: x + width / 2, y: y + height, dx: 0, dy: 1 }
    return { x, y: y + height / 2, dx: -1, dy: 0 }
  }

  const all = () => [...hubs.map((h) => h.id), ...programs.map((p) => p.id)]
  const showAll = () => {
    const bounds = unionBounds(all().map((id) => ({ ...placeOf(id), ...sizeOf(id) })))
    if (bounds) fit(bounds)
  }

  const linkTo = (program: Program, hub: Hub) => {
    if (wires.some((w) => w.from === hub.id && w.to === program.id)) {
      showToast(t.already(program.title, nameOf(hub)))
      return
    }
    useMapStore.getState().link(hub.id, program.id)
    showToast(t.linked(program.title, nameOf(hub)))
  }

  const copy = (program: Program, hub?: Hub) => {
    const id = duplicateProgram(program.id, headerTexts.copyOf(program.title))
    if (!id) return
    useProgramStore.getState().updateProgram(id, { lastView: program.lastView })
    const map = useMapStore.getState()
    // Its own wire, because the copy has no day yet
    const from = hub?.id ?? wires.find((w) => w.to === program.id && w.from !== UNDATED)?.from
    if (from) map.link(from, id)
    // Beside the one it comes from, when that one was moved; otherwise it takes its place in the band
    const near = !hub && places[program.id]
    if (near) map.place(id, { x: near.x + STEP * 2, y: near.y + STEP * 2 })
    setRenaming(id)
  }

  const live = useRef(copy)
  live.current = copy
  const actions = useMemo(
    (): CardActions => ({
      rename: setRenaming,
      saveName: (id, name) => {
        setRenaming(null)
        if (!name) return
        if (id.startsWith('group:')) useMapStore.getState().renameGroup(id, name)
        else useProgramStore.getState().updateProgram(id, { title: name })
      },
      show: (program, lastView) => useProgramStore.getState().updateProgram(program.id, { lastView }),
      copy: (program) => live.current(program),
      link: (program) => setLinking(program.id),
      send: (program) => setSending({ from: program.id, to: null }),
      remove: (program) => void askToDelete(program, () => rootRef.current?.focus()),
      addTo: (hub) => {
        const id = useProgramStore.getState().createProgram({ title: t.newProgram })
        if (hub.id !== UNDATED) useMapStore.getState().link(hub.id, id)
        setRenaming(id)
      },
      removeGroup: (hub) =>
        confirmDelete({
          title: t.removeGroupTitle(hub.title),
          description: t.removeGroupText,
          onConfirm: () => useMapStore.getState().removeGroup(hub.id),
        }),
    }),
    [rootRef]
  )

  const addGroup = () => {
    // It gets its own band; the field for its name then brings it in sight
    setRenaming(useMapStore.getState().addGroup(t.groupName))
  }

  // Everything that is dragged is followed here: the map, a card, or the end of a wire
  const gesture = useRef<Gesture | null>(null)
  const pointers = useRef(new Map<number, Point>())
  const wasDragged = useRef(false)

  const cardAt = (client: Point) =>
    document.elementFromPoint(client.x, client.y)?.closest<HTMLElement>('[data-card]')?.dataset.card ?? null

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return
    const target = e.target as HTMLElement
    // The menus and windows opened from here are drawn elsewhere on the page
    if (!rootRef.current!.contains(target) || target.closest('[data-fixed]')) return
    const at = { x: e.clientX, y: e.clientY }
    wasDragged.current = false
    setDrop(null)
    pointers.current.set(e.pointerId, at)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      setMoving(null)
      setPulled(null)
      gesture.current = {
        kind: 'pinch',
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      }
      return
    }
    const port = target.closest<HTMLElement>('[data-port]')?.dataset.port
    const card = target.closest<HTMLElement>('[data-card]')?.dataset.card
    if (port && e.button === 0) {
      e.preventDefault()
      rootRef.current!.setPointerCapture(e.pointerId)
      gesture.current = { kind: 'wire', from: port }
      setPulled({ from: port, to: toWorld(at), target: null })
    } else if (card && e.button === 0) {
      if (target.closest('button, input')) return
      gesture.current = { kind: 'card', id: card, start: at, at: placeOf(card), isMoved: false }
    } else {
      rootRef.current!.setPointerCapture(e.pointerId)
      gesture.current = { kind: 'pan', start: at, view: current.current }
      setIsPanning(true)
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const now = gesture.current
    if (!now || !pointers.current.has(e.pointerId)) return
    const at = { x: e.clientX, y: e.clientY }
    pointers.current.set(e.pointerId, at)
    if (now.kind === 'pan') {
      const { x, y, scale } = now.view
      apply({ scale, x: x + at.x - now.start.x, y: y + at.y - now.start.y })
    } else if (now.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const { x, y, scale } = current.current
      apply({ scale, x: x + middle.x - now.middle.x, y: y + middle.y - now.middle.y })
      zoomAt(distance / now.distance, middle)
      gesture.current = { kind: 'pinch', distance, middle }
    } else if (now.kind === 'card') {
      const dx = at.x - now.start.x
      const dy = at.y - now.start.y
      if (!now.isMoved && Math.hypot(dx, dy) < SLACK) return
      if (!now.isMoved) {
        now.isMoved = true
        rootRef.current!.setPointerCapture(e.pointerId)
      }
      const { scale } = current.current
      setMoving({ id: now.id, at: { x: now.at.x + dx / scale, y: now.at.y + dy / scale } })
    } else {
      const over = cardAt(at)
      const isPlace = over && over !== now.from && over !== UNDATED && !(isHub(now.from) && isHub(over))
      setPulled({ from: now.from, to: toWorld(at), target: isPlace ? over : null })
    }
  }

  const isHub = (id: string) => hubs.some((h) => h.id === id)

  const onPointerUp = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return
    const now = gesture.current
    gesture.current = null
    setIsPanning(false)
    if (!now) return
    if (now.kind === 'pinch') {
      // The finger that is left goes on moving the map
      const [rest] = pointers.current.values()
      if (rest) gesture.current = { kind: 'pan', start: rest, view: current.current }
      wasDragged.current = true
      return
    }
    if (now.kind === 'card' && now.isMoved) {
      wasDragged.current = true
      if (moving && e.type === 'pointerup') {
        useMapStore.getState().place(now.id, { x: snap(moving.at.x), y: snap(moving.at.y) })
      }
      setMoving(null)
      setLastMoved(now.id)
    }
    if (now.kind === 'wire') {
      wasDragged.current = true
      const end = pulled
      setPulled(null)
      if (!end?.target || e.type !== 'pointerup') return
      const [from, to] = [programOf(end.from), programOf(end.target)]
      const hub = hubs.find((h) => h.id === (from ? end.target : end.from))
      if (from && to) setSending({ from: from.id, to: to.id })
      else if (from && hub) {
        const box = rootRef.current!.getBoundingClientRect()
        setDrop({ program: from, hub, at: { x: e.clientX - box.left, y: e.clientY - box.top } })
      } else if (to && hub) linkTo(to, hub)
    }
  }

  const root = rootRef.current
  const isSeen = (id: string) => {
    if (!root || view.scale < 0.26) return !root
    const { x, y } = placeOf(id)
    const { width, height } = sizeOf(id)
    const [left, top] = [x * view.scale + view.x, y * view.scale + view.y]
    // A little more than the screen, so that nothing appears late while moving
    return (
      left < root.clientWidth + 500 &&
      top < root.clientHeight + 500 &&
      left + width * view.scale > -500 &&
      top + height * view.scale > -500
    )
  }

  // With the keyboard, the card that has the focus is brought in sight
  const onFocus = (e: React.FocusEvent) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-card]')?.dataset.card
    const box = rootRef.current!
    box.scrollTo(0, 0)
    if (!id || !(e.target as HTMLElement).matches(':focus-visible') || gesture.current) return
    const { x, y } = placeOf(id)
    const { width, height } = sizeOf(id)
    const { scale, x: vx, y: vy } = current.current
    const isInside =
      x * scale + vx > 0 && y * scale + vy > 60 &&
      (x + width) * scale + vx < box.clientWidth && (y + height) * scale + vy < box.clientHeight - 60
    if (isInside) return
    apply({ scale, x: box.clientWidth / 2 - (x + width / 2) * scale, y: box.clientHeight / 2 - (y + height / 2) * scale }, true)
  }

  const linkingProgram = linking ? programOf(linking) : undefined
  const sendingFrom = sending ? programOf(sending.from) : undefined
  const hasOwnWires = wires.some((w) => w.isOwn)

  return (
    <main
      ref={rootRef}
      tabIndex={-1}
      aria-label={t.label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        if (!wasDragged.current) return
        wasDragged.current = false
        e.preventDefault()
        e.stopPropagation()
      }}
      onFocusCapture={onFocus}
      className={cn(
        'relative h-full min-h-0 touch-none select-none overflow-hidden bg-[#262624] outline-none',
        'bg-[linear-gradient(to_right,rgba(255,255,255,0.075)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.075)_1px,transparent_1px),linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)]',
        isPanning ? 'cursor-grabbing' : 'cursor-default'
      )}
    >
      <div ref={worldRef} className="absolute left-0 top-0 h-0 w-0 origin-top-left motion-reduce:!transition-none">
        <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible">
          {wires.map((w) => (
            <path
              key={`${w.from}>${w.to}`}
              d={curve(outOf(w.from), into(w.to, w.from))}
              fill="none"
              strokeWidth={w.isOwn ? 2.5 : 2}
              stroke={w.isOwn ? '#8BA5BE' : '#6F6C62'}
            />
          ))}
          {wires.map((w) => (
            <circle key={`${w.from}>${w.to}`} cx={into(w.to, w.from).x} cy={into(w.to, w.from).y} r={4.5} fill={w.isOwn ? '#8BA5BE' : '#8A877C'} />
          ))}
        </svg>
        {hubs.map((hub) => {
          const count = wires.filter((w) => w.from === hub.id).length
          const isNow = hub.id === monthId(today.slice(0, 7))
          return (
            <HubCard
              key={hub.id}
              hub={hub}
              name={nameOf(hub)}
              subtitle={[isNow && t.thisMonth, t.programs(count)].filter(Boolean).join(' · ')}
              at={placeOf(hub.id)}
              isNow={isNow}
              isMoving={moving?.id === hub.id}
              isTarget={pulled?.target === hub.id}
              isRenaming={renaming === hub.id}
              actions={actions}
            />
          )
        })}
        {programs.map((program) => (
          <ProgramCard
            key={program.id}
            program={program}
            songs={songs}
            at={placeOf(program.id)}
            subtitle={subtitleOf(program, today)}
            isOnTop={lastMoved === program.id}
            isSeen={isSeen(program.id)}
            isMoving={moving?.id === program.id}
            isTarget={pulled?.target === program.id}
            isRenaming={renaming === program.id}
            actions={actions}
          />
        ))}
        {wires
          .filter((w) => w.isOwn)
          .map((w) => {
            const middle = middleOf(outOf(w.from), into(w.to, w.from))
            const program = programOf(w.to)!
            return (
              <button
                key={`${w.from}>${w.to}`}
                type="button"
                data-fixed
                aria-label={t.unlink(program.title, nameOf(hubs.find((h) => h.id === w.from)!))}
                onClick={() => {
                  useMapStore.getState().unlink(w.from, w.to)
                  showToast(t.unlinked, {
                    action: { label: t.undo, onClick: () => useMapStore.getState().link(w.from, w.to) },
                  })
                }}
                style={{ transform: `translate(${middle.x - 22}px, ${middle.y - 22}px)` }}
                className="group/cut absolute left-0 top-0 flex h-11 w-11 items-center justify-center"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#8BA5BE] text-[#1F1F1D] opacity-0 transition-opacity duration-200 group-hover/cut:opacity-100 group-focus-visible/cut:opacity-100 [@media(hover:none)]:opacity-100">
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </button>
            )
          })}
        {pulled && (
          <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-30 h-px w-px overflow-visible">
            <path
              d={curve(outOf(pulled.from), pulled.target ? into(pulled.target, pulled.from) : { ...pulled.to, dx: -1, dy: 0 })}
              fill="none"
              stroke="#D9CCA8"
              strokeWidth={3}
              strokeDasharray={pulled.target ? undefined : '7 7'}
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#262624] via-[#262624]/80 to-transparent px-4 pb-6 pt-4 sm:px-6">
        <h1 className="text-[clamp(1.4rem,2.4vw,1.9rem)] font-extrabold tracking-[-0.035em] text-[#FAF9F6]">{t.title}</h1>
        <div data-fixed className="pointer-events-auto flex rounded-full border border-white/10 bg-[#1F1F1D] px-1">
          <button type="button" onClick={addGroup} className={cn(TOOL, 'px-4')}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t.newGroup}
          </button>
          <button
            type="button"
            onClick={() => {
              const before = useMapStore.getState().places
              useMapStore.getState().arrangeAgain()
              showToast(t.arranged, { action: { label: t.undo, onClick: () => useMapStore.setState({ places: before }) } })
            }}
            className={cn(TOOL, 'px-4')}
          >
            <LayoutGrid aria-hidden="true" className="h-4 w-4" />
            {t.arrange}
          </button>
        </div>
      </div>

      <div data-fixed className="absolute bottom-4 right-4 flex rounded-full border border-white/10 bg-[#1F1F1D] px-1 sm:right-6">
        <button type="button" aria-label={t.zoomOut} title={t.zoomOut} onClick={() => zoomAt(1 / 1.25, undefined, true)} className={TOOL}>
          <Minus aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" aria-label={t.zoomIn} title={t.zoomIn} onClick={() => zoomAt(1.25, undefined, true)} className={TOOL}>
          <Plus aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" aria-label={t.showAll} title={t.showAll} onClick={showAll} className={TOOL}>
          <Maximize aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {!hasOwnWires && programs.length > 0 && (
        <p className="pointer-events-none absolute bottom-4 left-4 max-w-[min(340px,calc(100%-190px))] rounded-2xl bg-[#1F1F1D]/95 px-3.5 py-2.5 text-[13px] leading-snug text-[#C8C5BA] sm:left-6">
          {t.hint}
        </p>
      )}

      {drop && (
        <DropMenu
          drop={drop}
          root={rootRef.current!}
          name={nameOf(drop.hub)}
          onLink={() => linkTo(drop.program, drop.hub)}
          onCopy={() => copy(drop.program, drop.hub)}
          onClose={() => setDrop(null)}
        />
      )}
      {linkingProgram && (
        <LinkDialog program={linkingProgram} hubs={hubs} wires={wires} nameOf={nameOf} onClose={() => setLinking(null)} />
      )}
      {sending && sendingFrom && (
        <SongsDialog
          from={sendingFrom}
          to={(sending.to && programOf(sending.to)) || null}
          programs={programs}
          songs={songs}
          onClose={() => setSending(null)}
        />
      )}
    </main>
  )
}

interface DropMenuProps {
  drop: Drop
  root: HTMLElement
  name: string
  onLink: () => void
  onCopy: () => void
  onClose: () => void
}

/** What a wire pulled to a month means: the same program there too, or a copy of it. */
function DropMenu({ drop, root, name, onLink, onCopy, onClose }: DropMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.querySelector('button')?.focus({ preventScroll: true }), [])
  const width = 272
  const left = Math.max(12, Math.min(drop.at.x + 8, root.clientWidth - width - 12))
  const top = Math.max(12, Math.min(drop.at.y + 8, root.clientHeight - 190))
  const choice = (onChoose: () => void, Icon: typeof Link2, label: string, hint: string) => (
    <button
      type="button"
      onClick={() => {
        onClose()
        onChoose()
      }}
      className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#ECE9E2]"
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#354659]" />
      <span>
        <span className="block text-[15px] font-bold leading-tight">{label}</span>
        <span className="block text-[13px] text-[#5C5A54]">{hint}</span>
      </span>
    </button>
  )
  return (
    <div
      ref={ref}
      role="dialog"
      data-fixed
      aria-label={`${drop.program.title}, ${name}`}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      style={{ left, top, width }}
      className="rise absolute z-40 rounded-2xl bg-[#FAF9F6] p-1.5 text-[#1A1A18] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]"
    >
      <p className="truncate px-3 pb-1 pt-2 text-[13px] font-semibold text-[#5C5A54]">{name}</p>
      {choice(onLink, Link2, t.linkHere, t.linkHint)}
      {choice(onCopy, Copy, t.copyHere, t.copyHint)}
      <button
        type="button"
        onClick={onClose}
        className="h-11 w-full rounded-xl px-3 text-left text-[14px] font-semibold text-[#5C5A54] transition-colors hover:bg-[#ECE9E2]"
      >
        {t.cancel}
      </button>
    </div>
  )
}
