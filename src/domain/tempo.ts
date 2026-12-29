/** What the click can play */
export const BPM_MIN = 20
export const BPM_MAX = 300

export const isPlayable = (bpm: number) => bpm >= BPM_MIN && bpm <= BPM_MAX

/** The tempo written in a field: null when it is empty, undefined when it is not a tempo */
export function parseBpm(text: string): number | null | undefined {
  const written = text.trim()
  if (!written) return null
  return /^\d+$/.test(written) && isPlayable(Number(written)) ? Number(written) : undefined
}

/** The tempo of taps given by their times in milliseconds */
export function bpmOfTaps(times: number[]): number | null {
  if (times.length < 2) return null
  const bpm = Math.round((60_000 * (times.length - 1)) / (times[times.length - 1] - times[0]))
  return isPlayable(bpm) ? bpm : null
}
