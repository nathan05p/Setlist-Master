'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowDownToLine, LoaderCircle, Plus, Search, X } from 'lucide-react'
import { showToast } from '@/components/ui/feedback'
import { useProgramStore } from '@/data/useProgramStore'
import { chartSections } from '@/domain/chart'
import type { LibrarySong } from '@/domain/model'
import { findSongs } from '@/domain/songSearch'
import { chordsHref } from '@/features/shell/routes'
import type { PcoCatalogSong } from '@/lib/pcoApi'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { bringFromPlanning } from './bringFromPlanning'
import { chordsTexts as t } from './texts'
import { usePlanningSearch } from './usePlanningSearch'

// An edited song is a new object, so only its chart is counted again
const counts = new WeakMap<LibrarySong, number>()
function chordCount(song: LibrarySong): number {
  let n = counts.get(song)
  if (n === undefined) {
    n = chartSections(song.chart).reduce((sum, s) => sum + s.chords.length, 0)
    counts.set(song, n)
  }
  return n
}

interface ChordsListProps {
  openId: string | null
  onOpen: (songId: string) => void
  onAdd: () => void
}

/** One search over the songs from here and the catalogue of Planning Center. */
export function ChordsList({ openId, onOpen, onAdd }: ChordsListProps) {
  const songs = useLibraryStore((s) => s.songs)
  const programs = useProgramStore((s) => s.programs)
  const [query, setQuery] = useState('')
  const [isTodo, setIsTodo] = useState(false)
  const [bringing, setBringing] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const planning = usePlanningSearch(query)

  const found = useMemo(() => {
    const all = findSongs(songs, programs, query)
    return isTodo ? all.filter((s) => !chordCount(s)) : all
  }, [songs, programs, query, isTodo])
  // The ones already here are in the first list
  const known = useMemo(() => new Set(songs.map((s) => s.pco?.songId)), [songs])
  const elsewhere = planning.found?.filter((s) => !known.has(s.id)) ?? null

  useEffect(() => {
    listRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  }, [openId])

  const bring = async (song: PcoCatalogSong) => {
    setBringing(song.id)
    try {
      const { id, hasChart } = await bringFromPlanning(song)
      showToast(hasChart ? t.brought(song.title) : t.noChartThere(song.title))
      onOpen(id)
    } catch {
      showToast(t.failed, { tone: 'error' })
    } finally {
      setBringing(null)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col border-r border-[#DFDDD5] bg-[#F5F4F0]">
      <div className="shrink-0 px-4 pb-3 pt-5">
        <div className="flex items-center justify-between gap-2 pl-1">
          <h1 className="text-[24px] font-extrabold tracking-[-0.035em]">{t.title}</h1>
          <button
            type="button"
            onClick={onAdd}
            aria-label={t.add}
            title={t.add}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C9C6BC] bg-[#FAF9F6] transition-colors hover:border-[#354659]"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div className="relative mt-3">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C5A54]" />
          <input
            ref={searchRef}
            type="search"
            aria-label={t.search}
            placeholder={t.searchHint}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-full border border-[#C9C6BC] bg-white pl-10 pr-11 text-[16px] placeholder:text-[#6C6961] sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label={t.clear}
              onClick={() => {
                setQuery('')
                searchRef.current?.focus()
              }}
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full text-[#5C5A54] hover:text-[#1A1A18]"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
        <div role="group" aria-label={t.filters} className="mt-2 flex gap-1">
          {[false, true].map((todo) => (
            <button
              key={String(todo)}
              type="button"
              aria-pressed={isTodo === todo}
              onClick={() => setIsTodo(todo)}
              className={cn(
                'h-9 rounded-full px-3.5 text-[13px] font-bold transition-colors [@media(pointer:coarse)]:h-11',
                isTodo === todo ? 'bg-[#1F1F1D] text-[#FAF9F6]' : 'text-[#5C5A54] hover:bg-[#ECE9E2]'
              )}
            >
              {todo ? t.todo : t.all}
            </button>
          ))}
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {planning.isConnected && query && <GroupTitle>{t.here}</GroupTitle>}
        {found.length === 0 ? (
          <p className="px-3 py-3 text-[14px] leading-relaxed text-[#5C5A54]">
            {songs.length === 0
              ? planning.isConnected
                ? t.noSongs
                : t.noSongsHere
              : isTodo && !query
                ? t.allDone
                : t.noneHere}
          </p>
        ) : (
          <ul aria-label={t.here}>
            {found.map((song) => (
              <SongLine key={song.id} song={song} isOpen={song.id === openId} />
            ))}
          </ul>
        )}

        {planning.isConnected && (
          <section aria-label={t.planning} className="mt-3 border-t border-[#DFDDD5] pt-3">
            <GroupTitle>
              {t.planning}
              {planning.isSearching && (
                <LoaderCircle aria-label={t.searching} className="h-3.5 w-3.5 animate-spin text-[#354659]" />
              )}
            </GroupTitle>
            {planning.hasFailed ? (
              <p role="alert" className="px-3 py-2 text-[14px] text-[#8A3226]">
                {t.failed}
              </p>
            ) : !elsewhere ? (
              !planning.isSearching && <p className="px-3 py-2 text-[14px] text-[#5C5A54]">{t.typeToSearch}</p>
            ) : elsewhere.length === 0 ? (
              <p className="px-3 py-2 text-[14px] text-[#5C5A54]">{t.noneThere(query.trim())}</p>
            ) : (
              <ul>
                {elsewhere.map((song) => (
                  <li key={song.id}>
                    <button
                      type="button"
                      disabled={!!bringing}
                      onClick={() => bring(song)}
                      className="group flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors enabled:hover:bg-[#ECE9E2]"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{song.title}</span>
                        {song.author && <span className="block truncate text-[13px] text-[#5C5A54]">{song.author}</span>}
                      </span>
                      {bringing === song.id ? (
                        <LoaderCircle aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin text-[#354659]" />
                      ) : (
                        <ArrowDownToLine
                          aria-label={t.bring}
                          className="h-4 w-4 shrink-0 text-[#6C6961] transition-colors group-hover:text-[#354659]"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

const GroupTitle = ({ children }: { children: React.ReactNode }) => (
  <h2 className="flex items-center gap-2 px-3 pb-1 pt-1 text-[13px] font-bold text-[#5C5A54]">{children}</h2>
)

const SongLine = memo(function SongLine({ song, isOpen }: { song: LibrarySong; isOpen: boolean }) {
  const count = chordCount(song)
  return (
    <li>
      <Link
        href={chordsHref(song.id)}
        replace
        prefetch={false}
        aria-current={isOpen ? 'page' : undefined}
        className={cn(
          'flex min-h-[56px] items-center gap-3 rounded-xl px-3 py-2 transition-colors',
          isOpen ? 'bg-[#354659] text-[#FAF9F6]' : 'hover:bg-[#ECE9E2]'
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{song.title}</span>
          <span
            className={cn('block text-[13px]', isOpen ? 'text-[#DCE3EA]' : count ? 'text-[#5C5A54]' : 'text-[#6E5A28]')}
          >
            {count ? t.chords(count) : t.noChords}
          </span>
        </span>
        <span className={cn('shrink-0 text-[17px] font-extrabold', !isOpen && 'text-[#354659]')}>
          {song.original_key || t.noKey}
        </span>
      </Link>
    </li>
  )
})
