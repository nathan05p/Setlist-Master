import { Suspense } from 'react'
import type { Metadata } from 'next'
import { SongScreen } from '@/features/song/SongScreen'

export const metadata: Metadata = { title: 'Piesă · SetlistMaster' }

export default function SongPage() {
  return (
    <Suspense>
      <SongScreen />
    </Suspense>
  )
}
