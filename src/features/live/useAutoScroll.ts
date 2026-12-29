import { useEffect, type RefObject } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'

const PIXELS_A_SECOND = 28

/** Moves the sheet slowly while it is asked for, and stops by itself at the end */
export function useAutoScroll(sheetRef: RefObject<HTMLDivElement | null>) {
  const isOn = useWorkspaceStore((s) => s.liveAutoScroll)
  const speed = useWorkspaceStore((s) => s.liveScrollSpeed)

  useEffect(() => {
    if (!isOn) return
    let frame = 0
    let last = performance.now()
    let at = sheetRef.current?.scrollTop ?? 0
    const tick = (now: number) => {
      const sheet = sheetRef.current
      if (!sheet) return
      // Moved by hand since: it goes on from there
      if (Math.abs(sheet.scrollTop - at) > 2) at = sheet.scrollTop
      at += (PIXELS_A_SECOND * speed * Math.min(100, now - last)) / 1000
      last = now
      sheet.scrollTop = at
      if (at >= sheet.scrollHeight - sheet.clientHeight) useWorkspaceStore.getState().setLiveAutoScroll(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isOn, speed, sheetRef])
}
