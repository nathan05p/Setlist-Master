import { redirect } from 'next/navigation'
import { HOME_HREF } from '@/features/shell/routes'

export default function SetlistsPage() {
  redirect(HOME_HREF)
}
