import type { Metadata } from 'next'
import { SongsScreen } from '@/features/song/SongsScreen'

export const metadata: Metadata = { title: 'Piese · SetlistMaster' }

export default function SongsPage() {
  return <SongsScreen />
}
