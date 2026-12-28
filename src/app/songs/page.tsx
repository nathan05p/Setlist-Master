import { redirect } from 'next/navigation'
import { SONGS_HREF } from '@/features/shell/routes'

export default function OldSongsPage() {
  redirect(SONGS_HREF)
}
