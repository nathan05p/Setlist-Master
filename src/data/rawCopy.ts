import { AUTH_STORAGE_KEY } from '@/lib/storageKeys'
import { downloadBackup } from './backup'

/** The account and the Planning Center keys do not belong in a file that may be passed on */
const PRIVATE_KEYS = [AUTH_STORAGE_KEY, 'setlist-master-pco-storage']

export const rawCopyKeys = (): string[] =>
  Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter(
    (key) => key.startsWith('setlist-') && !PRIVATE_KEYS.includes(key)
  )

/**
 * For data the app cannot open: everything of its own in this browser, also what a usual copy
 * does not know. The file is a usual copy otherwise, so it can be restored if its data is good.
 */
export const downloadRawCopy = (): void => downloadBackup(rawCopyKeys())
