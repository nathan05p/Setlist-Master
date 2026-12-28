import { redirect } from 'next/navigation'
import { moreHref } from '@/features/shell/routes'

export default function SettingsPage() {
  redirect(moreHref('setari'))
}
