/** True for a field that keeps its own undo and takes every letter */
export const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)

const INTERACTIVE =
  'a[href], button, input, select, textarea, summary, [role="button"], [role="menuitem"], [role="tab"], [role="slider"], [role="switch"], [contenteditable="true"]'

/**
 * True when someone moved to this control with the keyboard. Global shortcuts on Space or Tab must
 * leave it alone, otherwise the control cannot be pressed. A control that was only clicked with the
 * mouse does not count, so Space still pans the board or starts playback right after a click.
 */
export function isKeyboardFocused(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(INTERACTIVE) &&
    target.matches(':focus-visible')
  )
}
