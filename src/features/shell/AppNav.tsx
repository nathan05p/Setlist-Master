'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Ellipsis, House, Music2, Piano, Waypoints } from 'lucide-react'
import { BrandMark } from '@/components/landing/LandingMotion'
import { cn } from '@/lib/utils'
import { CHORDS_HREF, HOME_HREF, MAP_HREF, SONGS_HREF, TOOLS_HREF, moreHref } from './routes'

const PLACES: {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  paths: string[]
  /** On a phone it is found in Mai multe, to leave room for the others */
  isWideOnly?: boolean
}[] = [
  { href: HOME_HREF, label: 'Acasă', icon: House, paths: ['/acasa'] },
  { href: SONGS_HREF, label: 'Piese', icon: Music2, paths: ['/piese', '/piesa'] },
  { href: CHORDS_HREF, label: 'Acorduri', icon: ChordIcon, paths: [CHORDS_HREF] },
  { href: MAP_HREF, label: 'Hartă', icon: Waypoints, paths: [MAP_HREF] },
  { href: TOOLS_HREF, label: 'Instrumente', icon: Piano, paths: [TOOLS_HREF], isWideOnly: true },
  { href: moreHref(), label: 'Mai multe', icon: Ellipsis, paths: ['/mai-multe'] },
]

/** A chord over a line of words */
function ChordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="4" width="9" height="7" rx="2.5" />
      <path d="M3 16h18M3 20.5h11" />
    </svg>
  )
}

/** The places of the app: a column on a large screen, a bar at the bottom of a phone. */
export function AppNav({ path }: { path: string }) {
  // The board of a song takes the whole screen, as the one of a program does
  const view = useSearchParams().get('view')
  if (path === '/piesa' && view === 'tabla') return null
  return (
    <div className="shrink-0 bg-[#1F1F1D] pb-[env(safe-area-inset-bottom,0px)] text-[#FAF9F6] md:w-[208px] md:pt-[env(safe-area-inset-top,0px)]">
      <div className="hidden items-center gap-2.5 px-5 pb-4 pt-6 md:flex">
        <BrandMark tone="light" className="h-6 w-8" />
        <span className="text-[14px] font-extrabold tracking-[-0.02em]">SetlistMaster</span>
      </div>
      <nav
        aria-label="Meniu principal"
        className="flex gap-1 px-2 py-1.5 md:flex-col md:px-3 md:py-2"
      >
        {PLACES.map(({ href, label, icon: Icon, paths, isWideOnly }) => {
          const isActive = paths.includes(path)
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[12px] font-bold transition-colors md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:px-3.5 md:text-[14px]',
                isWideOnly && 'hidden md:flex',
                isActive
                  ? 'bg-[#354659] text-[#FAF9F6]'
                  : 'text-[#C8C5BA] hover:bg-white/10 hover:text-[#FAF9F6]'
              )}
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0 md:h-4 md:w-4" />
              {label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
