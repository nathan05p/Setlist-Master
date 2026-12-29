export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Rows already in place slide there from where they were; anyone who asked for less motion sees none */
export function slideFrom(row: HTMLElement, distance: number) {
  if (!distance || prefersReducedMotion()) return
  row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
    duration: 240,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
  })
}
