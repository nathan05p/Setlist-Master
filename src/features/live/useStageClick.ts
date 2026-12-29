import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isPlayable } from '@/domain/tempo'
import type { ClickConfig } from '@/lib/click/beatPlan'
import { clickLiveScheduler } from '@/lib/click/liveScheduler'
import { parseMeter } from '@/lib/click/songClick'
import { useClickStore } from '@/store/useClickStore'

interface StageClickConfig {
  /** Null when unknown: the click cannot start, and a running one stops */
  bpm: number | null
  meter: string
  /** Without sound only the beat is seen */
  sound: boolean
}

/**
 * The click of one song on screen, with the sounds chosen in the click generator. Starting it stops
 * any other click. It stops with the component that uses it, which is drawn again on every beat.
 */
export function useStageClick({ bpm, meter, sound }: StageClickConfig) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [beat, setBeat] = useState(-1)
  // There is one scheduler for the whole app, and it may be running for someone else
  const isOwn = useRef(false)

  const config = useMemo((): ClickConfig | null => {
    if (bpm === null || !isPlayable(bpm)) return null
    return {
      ...useClickStore.getState().config,
      ...parseMeter(meter),
      bpm,
      subdivision: 1,
      swing: 0,
      lengthMode: 'infinite',
      countInBars: 0,
      rampEnabled: false,
      muted: false,
      ...(!sound && { masterVolume: 0 }),
    }
  }, [bpm, meter, sound])

  const stop = useCallback(() => {
    if (isOwn.current) clickLiveScheduler.stop()
  }, [])

  useEffect(() => {
    const unsubscribe = clickLiveScheduler.subscribe(
      (state) => {
        if (isOwn.current) setBeat(state.beat)
      },
      (playing) => {
        if (playing) return
        isOwn.current = false
        setIsPlaying(false)
        setBeat(-1)
      }
    )
    return () => {
      stop()
      unsubscribe()
    }
  }, [stop])

  useEffect(() => {
    if (!isOwn.current) return
    if (config) clickLiveScheduler.updateConfig(config)
    else stop()
  }, [config, stop])

  const toggle = useCallback(() => {
    if (isOwn.current) {
      stop()
      return
    }
    if (!config) return
    clickLiveScheduler.stop()
    isOwn.current = true
    setIsPlaying(true)
    clickLiveScheduler.start(config)
  }, [config, stop])

  return { isPlaying, beat, toggle, stop }
}
