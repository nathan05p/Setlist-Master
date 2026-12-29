const MAX_MINUTES = 600

/** Seconds for the minutes written in a field: null when it is empty, undefined when they are not minutes */
export function parseMinutes(text: string): number | null | undefined {
  const written = text.trim()
  if (!written) return null
  const minutes = /^\d+$/.test(written) ? Number(written) : 0
  return minutes >= 1 && minutes <= MAX_MINUTES ? minutes * 60 : undefined
}

/** Whole minutes; anything shorter than one still counts as one */
export const minutesOf = (seconds: number): number => Math.max(1, Math.round(seconds / 60))
