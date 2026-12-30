import type { Metadata } from 'next'
import { ToolsScreen } from '@/features/tools/ToolsScreen'

export const metadata: Metadata = { title: 'Instrumente · SetlistMaster' }

export default function ToolsPage() {
  return <ToolsScreen />
}
