import { Suspense } from 'react'
import type { Metadata } from 'next'
import { MoreScreen } from '@/features/more/MoreScreen'

export const metadata: Metadata = { title: 'Mai multe · SetlistMaster' }

export default function MorePage() {
  return (
    <Suspense>
      <MoreScreen />
    </Suspense>
  )
}
