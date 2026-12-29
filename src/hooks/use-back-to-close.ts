import { useEffect, useRef } from 'react'

const MARK = 'openWindow'
let isReturning = false

const isMarked = () => !!(window.history.state as Record<string, unknown> | null)?.[MARK]
// Keeping the rest of the state lets the router take this for the page it already shows
const mark = () => window.history.pushState({ ...window.history.state, [MARK]: true }, '')

/** Steps off the entry of a window that is no longer open, as after a reload */
export function dropWindowEntry() {
  if (!isMarked() || isReturning) return
  isReturning = true
  // Every listener still has to know that this step back was not the user's
  window.addEventListener('popstate', () => setTimeout(() => (isReturning = false)), { once: true })
  window.history.back()
}

/** Runs `then` when no window has an entry of its own in the history, so that a step back leaves the page */
export function afterWindowEntry(then: () => void) {
  dropWindowEntry()
  if (isReturning) window.addEventListener('popstate', () => setTimeout(then), { once: true })
  else then()
}

/**
 * While a window is open, Back is asked to close it instead of leaving the page.
 * One history entry stands for the open window; it goes away with it.
 * `onBack` returns false when the window has to stay open.
 */
export function useBackToClose(isOpen: boolean, onBack: () => boolean) {
  const latest = useRef(onBack)
  useEffect(() => {
    latest.current = onBack
  })

  useEffect(() => {
    if (!isOpen) {
      dropWindowEntry()
      return
    }
    if (!isMarked()) mark()
    const onPop = () => {
      if (isMarked()) return
      if (isReturning || !latest.current()) mark()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [isOpen])
}
