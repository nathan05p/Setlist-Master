'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, Search } from 'lucide-react'
import { newSongRow } from '@/data/songRows'
import { useProgramStore } from '@/data/useProgramStore'
import { programsUsing } from '@/domain/program'
import { MissingMessage } from '@/features/shell/MissingMessage'
import { SONGS_HREF, programHref } from '@/features/shell/routes'
import { buildBoardSongDropLayers } from '@/lib/smartChords'
import { cn } from '@/lib/utils'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import type { Song } from '@/types/database'
import { songsTexts as t } from './texts'

const songFacts = (song: Song, ...more: (string | undefined)[]) =>
  [song.original_key || t.noKey, song.tempo && `${song.tempo} BPM`, ...more]
    .filter(Boolean)
    .join(' · ')

/** The program this song belongs to; a song without one gets a program of its own. */
function programOfSong(song: Song): string {
  const { programs, createProgram } = useProgramStore.getState()
  const [using] = programsUsing(programs, song.id)
  if (using) return using.id

  const { layers, addLayers } = useCanvasStore.getState()
  const drawn = programs.find(
    (p) =>
      p.title === song.title && layers.some((l) => l.song_id === p.id && l.songRef === song.id)
  )
  if (drawn) return drawn.id

  const row = newSongRow(song)
  const programId = createProgram({ title: song.title, items: [row] })
  addLayers(
    buildBoardSongDropLayers(
      {
        title: song.title,
        songKey: song.original_key,
        bpm: song.tempo,
        meter: song.time_signature,
        chordChart: song.chart,
        librarySongId: song.id,
      },
      programId,
      120,
      120,
      1
    ).map((layer) => ({ ...layer, programItemId: row.id }))
  )
  return programId
}

interface SongsScreenProps {
  /** The song from the address; without one the first song is shown */
  songId?: string | null
}

export function SongsScreen({ songId }: SongsScreenProps) {
  const router = useRouter()
  const { songs, updateSong } = useLibraryStore()
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(songId ?? songs[0]?.id)
  const [isLarge, setIsLarge] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)

  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return songs
    return songs.filter(
      (s) => s.title.toLowerCase().includes(q) || s.chart.toLowerCase().includes(q)
    )
  }, [songs, query])

  if (songId !== undefined && !songs.some((s) => s.id === songId)) {
    return (
      <MissingMessage
        title={t.missingTitle}
        hint={t.missingHint}
        href={SONGS_HREF}
        linkLabel={t.back}
      />
    )
  }

  const active = songs.find((s) => s.id === selectedId) || songs[0]

  const select = (id: string) => {
    setSelectedId(id)
    // On a phone the sheet is under the list
    sheetRef.current?.scrollIntoView({ block: 'nearest' })
  }

  const openOnBoard = (song: Song) => {
    const programId = programOfSong(song)
    useWorkspaceStore.getState().setCurrentSongId(song.id)
    router.push(programHref(programId, 'tabla'))
  }

  return (
    <main className="mx-auto max-w-[1180px] space-y-6 px-5 py-6 sm:px-9 sm:py-9">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-[clamp(1.8rem,3vw,2.5rem)] font-extrabold tracking-[-0.035em]">
          {t.title}
        </h1>
        <div className="relative w-full sm:w-[290px]">
          <Search
            aria-hidden="true"
            className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C5A54]"
          />
          <input
            type="search"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-full border border-[#DFDDD5] bg-[#FAF9F6] pl-10 pr-4 text-[14px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ul className="max-h-[38dvh] space-y-2 overflow-y-auto pr-1 lg:col-span-4 lg:max-h-[calc(100dvh-180px)]">
          {found.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={active?.id === s.id}
                onClick={() => select(s.id)}
                className={cn(
                  'w-full rounded-2xl border px-4 py-3 text-left transition-colors',
                  active?.id === s.id
                    ? 'border-[#354659] bg-[#354659] text-[#FAF9F6]'
                    : 'border-[#DFDDD5] bg-[#FAF9F6] hover:border-[#354659]'
                )}
              >
                <span className="block truncate text-[15px] font-bold">{s.title}</span>
                <span className="mt-0.5 block text-[13px] opacity-80">{songFacts(s)}</span>
              </button>
            </li>
          ))}
          {found.length === 0 && (
            <li className="text-[15px] text-[#5C5A54]">{songs.length ? t.noResults : t.empty}</li>
          )}
        </ul>

        {active && (
          <div
            ref={sheetRef}
            className="flex min-h-[420px] flex-col rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-5 sm:p-8 lg:col-span-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFDDD5] pb-4">
              <div className="min-w-0">
                <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">{active.title}</h2>
                <p className="mt-0.5 text-[13px] text-[#5C5A54]">
                  {songFacts(active, active.theme)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={isLarge ? t.smaller : t.larger}
                  onClick={() => setIsLarge(!isLarge)}
                  className="h-11 rounded-full bg-[#ECE9E2] px-4 text-[14px] font-bold hover:bg-[#DFDDD5]"
                >
                  {isLarge ? 'A−' : 'A+'}
                </button>
                <button
                  type="button"
                  onClick={() => openOnBoard(active)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#1F1F1D] px-5 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
                >
                  {t.onBoard}
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
            <textarea
              key={active.id}
              aria-label={t.lyricsLabel}
              value={active.chart}
              onChange={(e) => updateSong(active.id, { chart: e.target.value })}
              placeholder={t.lyricsHint}
              className={cn(
                'mt-5 min-h-[320px] w-full flex-1 resize-none rounded-lg bg-transparent leading-[1.85] placeholder:text-[#6C6961]',
                isLarge ? 'text-[19px]' : 'text-[16px]'
              )}
            />
            <p className="pt-2 text-[13px] text-[#5C5A54]">{t.saved}</p>
          </div>
        )}
      </div>
    </main>
  )
}
