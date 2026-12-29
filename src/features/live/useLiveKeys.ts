import { useEffect } from 'react'

interface LiveKeys {
  onStep: (by: 1 | -1) => void
  /** By half a screen */
  onScroll: (by: 1 | -1) => void
  onEscape: () => void
}

/** The keyboard and the pedal, wherever the focus is. Pedals send the arrows or Page Up and Page Down. */
export function useLiveKeys({ onStep, onScroll, onEscape }: LiveKeys) {
  useEffect(() => {
    const steps: Record<string, 1 | -1> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }
    const scrolls: Record<string, 1 | -1> = { ArrowDown: 1, ArrowUp: -1 }

    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return
      const step = steps[e.key]
      const scroll = scrolls[e.key]
      if (step || scroll) {
        e.preventDefault()
        // Held down it repeats, and one press is one step or one scroll
        if (e.repeat) return
        if (step) onStep(step)
        else onScroll(scroll)
      } else if (e.key === 'Enter' && e.repeat) {
        // The browser would press the button in focus again and again
        e.preventDefault()
      } else if (e.key === 'Escape' && !e.repeat) onEscape()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [onStep, onScroll, onEscape])
}
