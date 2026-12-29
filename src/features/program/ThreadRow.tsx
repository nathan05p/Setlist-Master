import { useId } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, X } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { ProgramItem } from '@/domain/model'
import { cn } from '@/lib/utils'
import { prefersReducedMotion } from './motion'
import { threadTexts as t } from './texts'
import { ThreadNode } from './ThreadNode'
import { TransitionField } from './TransitionField'

/** What the thread gives to every row; the functions stay the same, so a row is drawn only when it changes */
export interface RowProps {
  programId: string
  isFirst: boolean
  isLast: boolean
  isOpen: boolean
  onToggle: (itemId: string) => void
  onMove: (itemId: string, by: 1 | -1) => void
  onTakeOut: (itemId: string) => void
}

interface ThreadRowProps extends RowProps {
  item: ProgramItem
  title: string
  /** The number of a song; a moment has none */
  order?: number
  /** Under the title, while the row is closed */
  line?: React.ReactNode
  /** At the end of the closed row */
  facts?: React.ReactNode
  /** More for the menu of the row */
  menu?: React.ReactNode
  /** What is seen once the row is open */
  children: React.ReactNode
}

export const MENU_ITEM =
  'min-h-11 gap-2.5 rounded-xl px-3 text-[15px] font-semibold data-[disabled]:pointer-events-none data-[disabled]:opacity-50'
const ICON_BUTTON =
  'relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#5C5A54] transition-colors hover:bg-[#E6E3DB] hover:text-[#1A1A18]'
const LINE = 'absolute left-5 w-[1.5px] -translate-x-1/2 bg-[#B9B5A8] sm:left-6'

/** One row of the thread: its mark, its title, what opens under it and the transition after it. */
export function ThreadRow({
  programId,
  item,
  title,
  order,
  line,
  facts,
  menu,
  isFirst,
  isLast,
  isOpen,
  onToggle,
  onMove,
  onTakeOut,
  children,
}: ThreadRowProps) {
  const panelId = useId()
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    attributes: { roleDescription: t.dragRole },
    transition: prefersReducedMotion() ? null : { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  })

  return (
    <li
      ref={setNodeRef}
      data-row={item.id}
      style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cn('relative scroll-my-4', isDragging && 'opacity-0')}
    >
      {!isFirst && <span aria-hidden="true" className={cn(LINE, 'top-0 h-8')} />}
      {(!isLast || item.transitionAfter) && (
        <span aria-hidden="true" className={cn(LINE, 'top-8', isLast ? 'bottom-10' : 'bottom-0')} />
      )}

      <div
        className={cn(
          'relative rounded-[20px]',
          isOpen
            ? 'my-1.5 bg-[#FAF9F6] shadow-[0_0_0_1px_#DFDDD5,0_18px_36px_-22px_rgba(26,26,24,0.4)]'
            : 'transition-colors hover:bg-[rgba(223,221,213,0.4)]'
        )}
      >
        <div className={cn('relative flex items-center', order ? 'min-h-16' : 'min-h-[52px]')}>
          <ThreadNode order={order} isOpen={isOpen} />
          <div className="min-w-0 flex-1 py-2.5 pl-1.5">
            <h2 className={cn('leading-snug tracking-[-0.01em]', order ? 'text-[17px]' : 'text-[16px]')}>
              <button
                type="button"
                data-open-row
                aria-expanded={isOpen}
                aria-controls={isOpen ? panelId : undefined}
                onClick={() => onToggle(item.id)}
                className={cn(
                  'text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[#354659]',
                  order ? 'font-extrabold' : 'font-bold text-[#4A4944]',
                  isOpen && 'text-[20px] tracking-[-0.02em] sm:text-[22px]'
                )}
              >
                {title}
              </button>
            </h2>
            {!isOpen && line}
          </div>
          {!isOpen && facts}
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={t.options(title)} className={cn(ICON_BUTTON, 'ml-1')}>
              <Ellipsis aria-hidden="true" className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
              <DropdownMenuItem disabled={isFirst} onClick={() => onMove(item.id, -1)} className={MENU_ITEM}>
                <ArrowUp aria-hidden="true" /> {t.up}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={isLast} onClick={() => onMove(item.id, 1)} className={MENU_ITEM}>
                <ArrowDown aria-hidden="true" /> {t.down}
              </DropdownMenuItem>
              {menu}
              <DropdownMenuItem variant="destructive" onClick={() => onTakeOut(item.id)} className={MENU_ITEM}>
                <X aria-hidden="true" /> {t.takeOut}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            data-handle
            aria-label={t.drag(title)}
            // Only here a finger drags; everywhere else on the row it scrolls the page
            className={cn(ICON_BUTTON, 'mr-1 cursor-grab touch-none active:cursor-grabbing')}
          >
            <GripVertical aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {isOpen && (
          <div
            id={panelId}
            className="px-3.5 pb-5 duration-200 animate-in fade-in-0 slide-in-from-top-2 motion-reduce:animate-none sm:pl-[54px] sm:pr-6"
          >
            {children}
          </div>
        )}
      </div>

      <TransitionField
        programId={programId}
        itemId={item.id}
        title={title}
        value={item.transitionAfter}
        canAdd={isOpen && !isLast}
      />
    </li>
  )
}
