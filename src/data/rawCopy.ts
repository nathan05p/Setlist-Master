import { AUTH_STORAGE_KEY } from '@/lib/storageKeys'
import { downloadBlob, toFileName } from '@/lib/fileName'

/** The account and the Planning Center keys do not belong in a file that may be passed on */
const PRIVATE_KEYS = [AUTH_STORAGE_KEY, 'setlist-master-pco-storage']

/** Saves everything this browser keeps, exactly as it is, so also what cannot be read */
export function downloadRawCopy(name: string): void {
  const copy: Record<string, string | null> = {}
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('setlist-') && !PRIVATE_KEYS.includes(key)) copy[key] = localStorage.getItem(key)
  }
  downloadBlob(
    new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' }),
    toFileName(name, 'json')
  )
}
