import type { Metadata } from 'next'
import { HomeScreen } from '@/features/home/HomeScreen'

export const metadata: Metadata = { title: 'Acasă · SetlistMaster' }

export default function HomePage() {
  return <HomeScreen />
}
