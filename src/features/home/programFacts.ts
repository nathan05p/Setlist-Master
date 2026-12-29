import type { Program } from '@/domain/model'
import { isDate, normalizeTitle } from '@/domain/program'
import { capitalized, dayName } from '@/lib/romanian'

/** Stays at the end of a line, never at the start of the next */
export const DOT = '\u00a0· '

/** The day and the details, without a day that the title already says */
export function subtitleOf({ title, date, details }: Program, today: string): string {
  const day = isDate(date) ? dayName(date, today) : ''
  const isInTitle = normalizeTitle(title).includes(day)
  return [!isInTitle && capitalized(day), details.trim()].filter(Boolean).join(DOT)
}
