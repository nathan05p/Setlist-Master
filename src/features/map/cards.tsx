'use client'

import { memo, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Copy, Ellipsis, FileText, Link2, ListMusic, PanelTop, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CARD_SIZE, HUB_SIZE, type Hub, type Point } from '@/domain/map'
import type { LibrarySong, Program } from '@/domain/model'
import { BoardPreview } from '@/features/preview/BoardPreview'
import { SheetPreview } from '@/features/preview/SheetPreview'
import { MENU_ITEM } from '@/features/program/ThreadRow'
import { programHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { mapTexts as t } from './texts'

const MENU_BUTTON =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5C5A54] transition-colors hover:bg-black/[0.07] hover:text-[#1A1A18] [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11'

/** Where a wire starts. What is seen is small; what can be pressed is not. */
function Port({ id, isOn, className }: { id: string; isOn?: boolean; className: string }) {
  return (
    <span
      data-port={id}
      aria-hidden="true"
      className={cn('group/port absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-crosshair items-center justify-center', className)}
    >
      <span
        className={cn(
          'h-3.5 w-3.5 rounded-full border-2 border-[#262624] transition-transform duration-150 group-hover/port:scale-[1.45] motion-reduce:transition-none',
          isOn ? 'scale-[1.45] bg-[#D9CCA8]' : 'bg-[#8BA5BE]'
        )}
      />
    </span>
  )
}

interface NameFieldProps {
  value: string
  onDone: (name: string | null) => void
}

function NameField({ value, onDone }: NameFieldProps) {
  const [name, setName] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  // Enter and Escape take the field away, and that is a blur too
  const isDone = useRef(false)
  const done = (result: string | null) => {
    if (isDone.current) return
    isDone.current = true
    onDone(result?.trim() || null)
  }
  useEffect(() => {
    // The menu it was opened from gives the focus back after it closes
    const timer = setTimeout(() => ref.current?.select(), 60)
    return () => clearTimeout(timer)
  }, [])
  return (
    <input
      ref={ref}
      autoFocus
      aria-label={t.name}
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={(e) => e.relatedTarget?.getAttribute('role') !== 'menu' && done(name)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(name)
        if (e.key === 'Escape') done(null)
      }}
      className="h-9 w-full min-w-0 rounded-lg border border-[#354659] bg-white px-2 text-[14px] font-bold text-[#1A1A18] outline-none"
    />
  )
}

export interface CardActions {
  rename: (id: string | null) => void
  saveName: (id: string, name: string | null) => void
  show: (program: Program, view: Program['lastView']) => void
  copy: (program: Program) => void
  link: (program: Program) => void
  send: (program: Program) => void
  remove: (program: Program) => void
  addTo: (hub: Hub) => void
  removeGroup: (hub: Hub) => void
}

interface ProgramCardProps {
  program: Program
  songs: LibrarySong[]
  at: Point
  subtitle: string
  isSeen: boolean
  isOnTop: boolean
  isMoving: boolean
  isTarget: boolean
  isRenaming: boolean
  actions: CardActions
}

/** A program: a wide card when it is worked on as a board, an A4 page when it is worked on in Fir. */
export const ProgramCard = memo(function ProgramCard({
  program,
  songs,
  at,
  subtitle,
  isSeen,
  isOnTop,
  isMoving,
  isTarget,
  isRenaming,
  actions,
}: ProgramCardProps) {
  const { id, title, lastView } = program
  const size = CARD_SIZE[lastView]
  return (
    <article
      data-card={id}
      aria-label={title}
      style={{ ...size, transform: `translate(${at.x}px, ${at.y}px)` }}
      className={cn(
        'group absolute left-0 top-0 flex cursor-grab flex-col bg-[#FAF9F6] text-[#1A1A18] transition-[box-shadow] duration-200',
        lastView === 'tabla' ? 'rounded-[14px]' : 'rounded-[8px]',
        isMoving ? 'z-20 cursor-grabbing' : isOnTop && 'z-10',
        isTarget
          ? 'shadow-[0_0_0_3px_#D9CCA8]'
          : isMoving
            ? 'shadow-[0_30px_50px_-18px_rgba(0,0,0,0.75)]'
            : 'shadow-[0_14px_28px_-16px_rgba(0,0,0,0.7)] hover:shadow-[0_0_0_2px_#8BA5BE,0_18px_34px_-16px_rgba(0,0,0,0.75)]'
      )}
    >
      <div className={cn('min-h-0 flex-1 overflow-hidden', lastView === 'tabla' ? 'rounded-t-[14px]' : 'rounded-t-[8px]')}>
        {isSeen &&
          (lastView === 'tabla' ? (
            <BoardPreview program={program} songs={songs} span={820} className="h-full w-full" />
          ) : (
            <SheetPreview program={program} songs={songs} className="h-full w-full" />
          ))}
      </div>
      <div className="flex items-center gap-1 border-t border-[#E4E1D9] py-1 pl-3 pr-1">
        {isRenaming ? (
          <NameField value={title} onDone={(name) => actions.saveName(id, name)} />
        ) : (
          <div className="min-w-0 flex-1">
            <Link
              href={programHref(id, lastView)}
              draggable={false}
              className="line-clamp-2 text-[13px] font-extrabold leading-tight after:absolute after:inset-0 after:rounded-[inherit]"
            >
              {title}
            </Link>
            {subtitle && lastView === 'tabla' && <p className="truncate text-[12px] leading-tight text-[#5C5A54]">{subtitle}</p>}
          </div>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={t.menu(title)} className={cn(MENU_BUTTON, 'relative z-10')}>
            <Ellipsis aria-hidden="true" className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 rounded-2xl p-1.5">
            <DropdownMenuItem render={<Link href={programHref(id, 'fir')} />} className={MENU_ITEM}>
              <ListMusic aria-hidden="true" /> {t.openThread}
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href={programHref(id, 'tabla')} />} className={MENU_ITEM}>
              <PanelTop aria-hidden="true" /> {t.openBoard}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.show(program, lastView === 'fir' ? 'tabla' : 'fir')} className={MENU_ITEM}>
              <FileText aria-hidden="true" /> {lastView === 'fir' ? t.asBoard : t.asThread}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.rename(id)} className={MENU_ITEM}>
              <Pencil aria-hidden="true" /> {t.rename}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.copy(program)} className={MENU_ITEM}>
              <Copy aria-hidden="true" /> {t.copy}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.link(program)} className={MENU_ITEM}>
              <Link2 aria-hidden="true" /> {t.linkTo}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.send(program)} className={MENU_ITEM}>
              <Send aria-hidden="true" /> {t.sendSongs}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.remove(program)} className={cn(MENU_ITEM, 'text-[#8A3226]')}>
              <Trash2 aria-hidden="true" /> {t.remove}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Port id={id} isOn={isTarget} className="-right-[22px]" />
    </article>
  )
})

interface HubCardProps {
  hub: Hub
  name: string
  subtitle: string
  at: Point
  isNow: boolean
  isMoving: boolean
  isTarget: boolean
  isRenaming: boolean
  actions: CardActions
}

/** Where the wires start: a month, a group, or the programs without a day. */
export const HubCard = memo(function HubCard({
  hub,
  name,
  subtitle,
  at,
  isNow,
  isMoving,
  isTarget,
  isRenaming,
  actions,
}: HubCardProps) {
  return (
    <section
      data-card={hub.id}
      aria-label={name}
      style={{ ...HUB_SIZE, transform: `translate(${at.x}px, ${at.y}px)` }}
      className={cn(
        'absolute left-0 top-0 flex cursor-grab items-center gap-1 rounded-[18px] pl-4 pr-3 transition-shadow duration-200',
        isNow ? 'bg-[#D9CCA8] text-[#1A1A18]' : 'bg-[#3A3A36] text-[#FAF9F6]',
        isTarget ? 'shadow-[0_0_0_3px_#8BA5BE]' : 'shadow-[0_14px_28px_-16px_rgba(0,0,0,0.7)]',
        isMoving && 'z-20 cursor-grabbing'
      )}
    >
      {isRenaming ? (
        <NameField value={name} onDone={(text) => actions.saveName(hub.id, text)} />
      ) : (
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-extrabold leading-tight tracking-[-0.01em]">{name}</h2>
          <p className={cn('truncate text-[13px]', isNow ? 'text-[#4A4028]' : 'text-[#C8C5BA]')}>{subtitle}</p>
        </div>
      )}
      {hub.kind === 'group' && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t.menu(name)}
            className={cn(MENU_BUTTON, 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]')}
          >
            <Ellipsis aria-hidden="true" className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 rounded-2xl p-1.5">
            <DropdownMenuItem onClick={() => actions.rename(hub.id)} className={MENU_ITEM}>
              <Pencil aria-hidden="true" /> {t.rename}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.removeGroup(hub)} className={cn(MENU_ITEM, 'text-[#8A3226]')}>
              <Trash2 aria-hidden="true" /> {t.remove}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <button
        type="button"
        aria-label={t.addHere(name)}
        title={t.addHere(name)}
        onClick={() => actions.addTo(hub)}
        className={cn(MENU_BUTTON, 'mr-1', isNow ? 'text-[#4A4028]' : 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]')}
      >
        <Plus aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <Port id={hub.id} isOn={isTarget} className="-right-[22px]" />
    </section>
  )
})
