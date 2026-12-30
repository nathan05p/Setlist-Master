import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ChordsScreen } from '@/features/chords/ChordsScreen'

export const metadata: Metadata = { title: 'Acorduri · SetlistMaster' }

export default function ChordsPage() {
  return (
    <Suspense>
      <ChordsScreen />
    </Suspense>
  )
}
