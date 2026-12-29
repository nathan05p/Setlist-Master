import { flushSync } from 'react-dom'
import { slideFrom } from './motion'

interface Thread {
  scroller: HTMLElement
  /** Filled by the list, and at least as tall as the scroller */
  content: HTMLElement
  list: HTMLElement
}

const topOf = (el: Element) => el.getBoundingClientRect().top

/**
 * Makes a change that moves the rows, but keeps `anchor` where it is on the screen: what is lifted
 * must stay under the finger. Where the list cannot scroll that far, room is made at its end.
 */
export function holdPlace({ scroller, content }: Thread, anchor: Element, change: () => void) {
  const before = topOf(anchor)
  flushSync(change)
  scroller.scrollTop += topOf(anchor) - before
  const left = topOf(anchor) - before
  if (left < 0) content.style.paddingTop = `${-left}px`
  if (left > 0) {
    content.style.minHeight = `${scroller.scrollTop + left + scroller.clientHeight}px`
    scroller.scrollTop += left
  }
}

/** Takes away the room made by `holdPlace`; the rows slide back */
export function giveBackRoom({ content, list }: Thread) {
  if (!content.style.paddingTop && !content.style.minHeight) return
  const before = topOf(list)
  content.style.paddingTop = ''
  content.style.minHeight = ''
  slideFrom(list, before - topOf(list))
}
