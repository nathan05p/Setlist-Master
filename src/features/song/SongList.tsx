'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Plus, Search, X } from 'lucide-react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong } from '@/domain/model'
import { findSongs } from '@/domain/songSearch'
import { songHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { QUIET_BUTTON } from './field'
import { NewSongDialog } from './NewSongDialog'
import { useSongSearch } from './songSearchStore'
import { songsTexts as t } from './texts'

interface SongListProps {
  /** The song open next to the list; without one, the list has the page to itself */
  openId?: string
}

export function SongList({ openId }: SongListProps) {
  const songs = useLibraryStore((s) => s.songs)
  const programs = useProgramStore((s) => s.programs)
  const { query, lastOpened } = useSongSearch()
  const [isAdding, setIsAdding] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const found = useMemo(() => findSongs(songs, programs, query), [songs, programs, query])
  const isBeside = !!openId
  const Heading = isBeside ? 'h2' : 'h1'

  const search = (text: string) => useSongSearch.setState({ query: text })
  const clear = () => {
    search('')
    searchRef.current?.focus()
  }

  // Coming back from a song, or opening one by its address, its row is on the screen
  const shownId = openId ?? lastOpened
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-song="${CSS.escape(shownId ?? '')}"]`)
      ?.scrollIntoView({ block: isBeside ? 'nearest' : 'center' })
    // Only on the way in; a list that moves by itself while it is read would lose the place
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={cn(isBeside && 'flex max-h-full min-h-0 flex-col')}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Heading
          className={cn(
            'font-extrabold tracking-[-0.035em]',
            isBeside ? 'text-[24px]' : 'text-[clamp(1.6rem,3vw,2.5rem)]'
          )}
        >
          {t.title}
        </Heading>
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C9C6BC] bg-[#FAF9F6] pl-4 pr-5 text-[14px] font-bold transition-colors hover:border-[#354659]"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          {t.add}
        </button>
      </div>

      {songs.length === 0 ? (
        <div className="flex min-h-[min(55dvh,440px)] flex-col items-center justify-center text-center">
          <p className="text-[20px] font-extrabold tracking-[-0.02em]">{t.emptyTitle}</p>
          <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-[#5C5A54]">{t.emptyHint}</p>
        </div>
      ) : (
        <>
          <div className="relative shrink-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C5A54]"
            />
            <input
              ref={searchRef}
              type="search"
              aria-label={t.search}
              placeholder={t.searchHint}
              value={query}
              onChange={(e) => search(e.target.value)}
              className="h-11 w-full rounded-full border border-[#C9C6BC] bg-[#FAF9F6] pl-10 pr-11 text-[16px] placeholder:text-[#6C6961] [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={clear}
                aria-label={t.clearSearch}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full text-[#5C5A54] hover:text-[#1A1A18]"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
          <p role="status" className="sr-only">
            {query.trim() && t.found(found.length)}
          </p>

          {found.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-[16px] font-bold [overflow-wrap:anywhere]">{t.noResults(query.trim())}</p>
              <button type="button" onClick={clear} className={cn(QUIET_BUTTON, 'mt-4')}>
                {t.showAll}
              </button>
            </div>
          ) : (
            <ul
              ref={listRef}
              aria-label={t.title}
              className={cn(
                'mt-3 divide-y divide-[#DFDDD5] rounded-[20px] border border-[#DFDDD5] bg-[#FAF9F6]',
                isBeside ? 'min-h-0 overflow-y-auto' : 'overflow-hidden'
              )}
            >
              {found.map((song) => (
                <SongRow key={song.id} song={song} isOpen={song.id === openId} />
              ))}
            </ul>
          )}
        </>
      )}
      <NewSongDialog open={isAdding} onOpenChange={setIsAdding} />
    </div>
  )
}

/** Memoized: every key pressed in the open song changes the library, but not the other songs */
const SongRow = memo(function SongRow({ song, isOpen }: { song: LibrarySong; isOpen: boolean }) {
  const quiet = isOpen ? 'text-[#DCE3EA]' : 'text-[#5C5A54]'
  return (
    <li>
      <Link
        href={songHref(song.id)}
        prefetch={false}
        data-song={song.id}
        aria-current={isOpen ? 'page' : undefined}
        className={cn(
          'flex min-h-[60px] items-center gap-4 px-5 py-2.5 outline-offset-[-2px] transition-colors',
          isOpen ? 'bg-[#354659] text-[#FAF9F6]' : 'hover:bg-[#F3F1EB]'
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{song.title}</span>
          {song.arrangement && (
            <span className={cn('block text-[14px] [overflow-wrap:anywhere]', quiet)}>{song.arrangement}</span>
          )}
        </span>
        <span className="shrink-0 text-right">
          <span
            className={cn(
              'block',
              song.original_key
                ? cn('text-[16px] font-extrabold', !isOpen && 'text-[#354659]')
                : cn('text-[14px]', quiet)
            )}
          >
            {song.original_key || t.noKey}
          </span>
          {song.tempo && <span className={cn('block text-[13px] tabular-nums', quiet)}>{t.bpm(song.tempo)}</span>}
        </span>
      </Link>
    </li>
  )
})
