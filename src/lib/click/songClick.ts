import { useClickStore } from '@/store/useClickStore'
import { TIME_SIGNATURE_PRESETS, type AccentLevel, type ClickConfig } from './beatPlan'
import { clickLiveScheduler } from './liveScheduler'

/** True while the click is heard; a paused one takes its settings again when it goes on. */
export const isClickRunning = () => {
  const { isPlaying, isPaused } = clickLiveScheduler.getStatus()
  return isPlaying && !isPaused
}

/** The beats of a bar and which are stronger; 4/4 for a meter that cannot be played */
export function parseMeter(meter: string): Pick<ClickConfig, 'numerator' | 'denominator' | 'accents'> {
  const preset = TIME_SIGNATURE_PRESETS.find((p) => p.label === meter.replace(/\s/g, ''))
  if (preset) {
    const { numerator, denominator, defaultAccents } = preset
    return { numerator, denominator, accents: defaultAccents }
  }
  const [numerator, denominator] = meter.split('/').map(Number)
  if (!(numerator >= 1 && numerator <= 16) || ![2, 4, 8, 16].includes(denominator)) return parseMeter('4/4')
  const accents = Array.from({ length: numerator }, (_, i): AccentLevel => (i === 0 ? 3 : 1))
  return { numerator, denominator: denominator as ClickConfig['denominator'], accents }
}

/** Sets the click to a song's tempo and meter, also while it is running. */
export function applySongClick(song: { bpm?: number | null; meter?: string | null }) {
  const { updateConfig, setNumerator } = useClickStore.getState()
  if (song.bpm && song.bpm >= 20 && song.bpm <= 300) updateConfig({ bpm: song.bpm })

  const [num, den] = (song.meter || '').split('/').map((part) => parseInt(part, 10))
  if (num > 0) setNumerator(num)
  if (den === 2 || den === 4 || den === 8 || den === 16) updateConfig({ denominator: den })

  if (clickLiveScheduler.getStatus().isPlaying) {
    clickLiveScheduler.updateConfig({
      ...useClickStore.getState().config,
      lengthMode: 'infinite',
      countInBars: 0,
    })
  }
}
