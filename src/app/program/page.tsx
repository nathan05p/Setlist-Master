import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ProgramScreen } from '@/features/program/ProgramScreen'

export const metadata: Metadata = { title: 'Program · SetlistMaster' }

export default function ProgramPage() {
  return (
    <Suspense>
      <ProgramScreen />
    </Suspense>
  )
}
