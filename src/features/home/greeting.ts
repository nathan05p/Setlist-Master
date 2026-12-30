import type { AppAccount } from '@/store/useAuthStore'
import { capitalized } from '@/lib/romanian'

/** The first name of whoever is signed in; empty for a guest or without an account */
export function firstNameOf(account: AppAccount | null): string {
  if (!account || account.id === 'guest-local-studio') return ''
  // Without a name, the account carries the start of the email address
  const [first = ''] = account.name.trim().split(/[\s._]+/)
  return capitalized(first)
}
