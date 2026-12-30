'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { MissingMessage } from '@/features/shell/MissingMessage'
import { SONGS_HREF } from '@/features/shell/routes'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SongList } from './SongList'
import { SongSheet } from './SongSheet'
import { useSongSearch } from './songSearchStore'
import { songsTexts as t } from './texts'

// The board's tools are heavy, and most songs are opened only to be read
const SongBoard = dynamic(() => import('./SongBoard').then((m) => ({ default: m.SongBoard })), {
  ssr: false,
})

/** One song at its own address: its sheet, or its board with `view=tabla`. */
export function SongScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const id = params.get('id')
  const exists = useLibraryStore((s) => s.songs.some((song) => song.id === id))
  const [deletedId, setDeletedId] = useState<string | null>(null)
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    useSongSearch.setState({ lastOpened: id })
    // The link that led here may be gone, and the focus with it
    if (document.activeElement === document.body) {
      sheetRef.current?.querySelector('h1')?.focus({ preventScroll: true })
    }
  }, [id])

  if (!id || !exists) {
    // Already on the way to the list
    if (id && id === deletedId) return null
    return (
      <MissingMessage title={t.missingTitle} hint={t.missingHint} href={SONGS_HREF} linkLabel={t.back} />
    )
  }
  if (params.get('view') === 'tabla') return <SongBoard songId={id} />

  return (
    <main className="mx-auto max-w-[1180px] px-3 pb-8 pt-2 sm:px-9 sm:pb-9 lg:grid lg:grid-cols-12 lg:gap-6 lg:pt-9">
      <div className="hidden lg:sticky lg:top-9 lg:col-span-4 lg:block lg:h-[calc(100dvh-124px)]">
        <SongList openId={id} />
      </div>
      <div ref={sheetRef} className="min-w-0 lg:col-span-8">
        <Link
          href={SONGS_HREF}
          className="mb-1 inline-flex h-11 items-center gap-1 rounded-xl pl-1.5 pr-3 text-[14px] font-bold text-[#354659] transition-colors hover:bg-[#ECE9E2] lg:hidden"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          {t.all}
        </Link>
        <SongSheet
          key={id}
          songId={id}
          onDelete={() => {
            setDeletedId(id)
            router.replace(SONGS_HREF)
          }}
        />
      </div>
    </main>
  )
}
