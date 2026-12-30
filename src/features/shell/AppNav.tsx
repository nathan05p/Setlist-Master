'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ChevronLeft, Ellipsis, House, Music2, Waypoints } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CHORDS_HREF, HOME_HREF, MAP_HREF, SONGS_HREF, moreHref } from './routes'

const PLACES: {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  paths: string[]
}[] = [
  { href: HOME_HREF, label: 'Acasă', icon: House, paths: ['/acasa'] },
  { href: SONGS_HREF, label: 'Piese', icon: Music2, paths: ['/piese', '/piesa'] },
  { href: CHORDS_HREF, label: 'Acorduri', icon: ChordIcon, paths: [CHORDS_HREF] },
  { href: MAP_HREF, label: 'Hartă', icon: Waypoints, paths: [MAP_HREF] },
  // Instrumente is in Mai multe, to leave room for the others
  { href: moreHref(), label: 'Mai multe', icon: Ellipsis, paths: ['/mai-multe'] },
]

/** A chord over a line of words */
export function ChordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="4" width="9" height="7" rx="2.5" />
      <path d="M3 16h18M3 20.5h11" />
    </svg>
  )
}

/**
 * The places of the app: a bar at the bottom of a phone. On a large screen the cards of Acasă lead
 * to them, so the other screens only need the way back.
 */
export function AppNav({ path }: { path: string }) {
  // The board of a song takes the whole screen, as the one of a program does
  const view = useSearchParams().get('view')
  if (path === '/piesa' && view === 'tabla') return null
  const isMap = path === MAP_HREF
  return (
    <>
      {path !== HOME_HREF && (
        <nav
          aria-label="Meniu principal"
          className={cn('hidden shrink-0 px-3 pt-[calc(8px+env(safe-area-inset-top,0px))] md:block', isMap ? 'bg-[#262624]' : 'bg-[#F5F4F0]')}
        >
          <Link
            href={HOME_HREF}
            className={cn(
              'inline-flex h-11 items-center gap-1 rounded-xl pl-1.5 pr-3 text-[14px] font-bold transition-colors',
              isMap ? 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]' : 'text-[#354659] hover:bg-[#ECE9E2]'
            )}
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            Acasă
          </Link>
        </nav>
      )}
      <nav
        aria-label="Meniu principal"
        className="order-last flex shrink-0 gap-1 bg-[#1F1F1D] px-2 pb-[calc(6px+env(safe-area-inset-bottom,0px))] pt-1.5 md:hidden"
      >
        {PLACES.map(({ href, label, icon: Icon, paths }) => {
          const isActive = paths.includes(path)
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[12px] font-bold transition-colors',
                isActive ? 'bg-[#354659] text-[#FAF9F6]' : 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]'
              )}
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
              {label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
