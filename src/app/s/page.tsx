import type { Metadata } from 'next'
import { SharedStage } from '@/components/share/SharedStage'

export const metadata: Metadata = {
  title: 'Program partajat · SetlistMaster',
  robots: { index: false },
}

export default function SharedProgramPage() {
  return <SharedStage />
}
