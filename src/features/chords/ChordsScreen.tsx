'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { NewSongDialog } from '@/features/song/NewSongDialog'
import { CHORDS_HREF, chordsHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { ChordsList } from './ChordsList'
import { chordsTexts as t } from './texts'

// It brings the sound engine with it, which finding a song does not need
const ChordStudio = dynamic(
  () => import('@/components/ui-custom/SmartChordStudioModal').then((m) => ({ default: m.SmartChordStudioModal })),
  { ssr: false }
)

/** All songs on the left, the chords of the chosen one on the right. On a phone, one after the other. */
export function ChordsScreen() {
  const router = useRouter()
  const wanted = useSearchParams().get('id')
  const song = useLibraryStore((s) => s.songs.find((one) => one.id === wanted))
  const [isAdding, setIsAdding] = useState(false)
  const open = (id: string) => router.replace(chordsHref(id))

  return (
    <main className="flex h-full min-h-0">
      <div className={cn('h-full w-full shrink-0 lg:block lg:w-[320px]', song && 'hidden')}>
        <ChordsList openId={song?.id ?? null} onOpen={open} onAdd={() => setIsAdding(true)} />
      </div>
      <div className={cn('h-full min-w-0 flex-1 flex-col', song ? 'flex' : 'hidden lg:flex')}>
        {song ? (
          <>
            <Link
              href={CHORDS_HREF}
              replace
              className="flex h-11 shrink-0 items-center gap-1 bg-[#FDFCFA] px-4 text-[14px] font-bold text-[#354659] lg:hidden"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              {t.back}
            </Link>
            <div className="min-h-0 flex-1">
              {/* What was not saved in a song waits there as a draft, so another one can be opened */}
              <ChordStudio key={song.id} isPage open onOpenChange={() => {}} songId={song.id} boardId={null} />
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <ChordSketch />
            <h2 className="mt-8 text-[24px] font-extrabold tracking-[-0.03em]">{t.chooseTitle}</h2>
            <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-[#5C5A54]">{t.chooseHint}</p>
          </div>
        )}
      </div>
      <NewSongDialog open={isAdding} onOpenChange={setIsAdding} onCreated={open} />
    </main>
  )
}

/** Two lines of a song with its chords, drawn instead of written */
function ChordSketch() {
  const line = (y: number, words: number[], chords: [number, string][]) => (
    <g key={y}>
      {words.reduce<{ x: number; bars: React.ReactNode[] }>(
        ({ x, bars }, width, i) => ({
          x: x + width + 10,
          bars: [...bars, <rect key={i} x={x} y={y} width={width} height="9" rx="4.5" fill="#DFDDD5" />],
        }),
        { x: 0, bars: [] }
      ).bars}
      {chords.map(([x, name]) => (
        <text key={x} x={x} y={y - 12} fontSize="17" fontWeight="800" fill="#354659">
          {name}
        </text>
      ))}
    </g>
  )
  return (
    <svg viewBox="0 0 300 110" className="w-[280px]" aria-hidden="true">
      {line(34, [54, 30, 72, 42, 60], [[0, 'D'], [104, 'A']])}
      {line(94, [38, 66, 48, 80], [[0, 'Bm'], [48, 'G']])}
    </svg>
  )
}
