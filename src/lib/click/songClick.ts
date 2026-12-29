import { useClickStore } from '@/store/useClickStore'
import { clickLiveScheduler } from './liveScheduler'

/** True while the click is heard; a paused one takes its settings again when it goes on. */
export const isClickRunning = () => {
  const { isPlaying, isPaused } = clickLiveScheduler.getStatus()
  return isPlaying && !isPaused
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
