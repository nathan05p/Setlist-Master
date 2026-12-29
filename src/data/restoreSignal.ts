const CHANNEL = 'setlist-restore'
const THIS_WINDOW = Math.random().toString(36).slice(2)

/** Said before the first write, so that no other window saves its older data over the restored one */
export function announceRestore(): void {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage(THIS_WINDOW)
  channel.close()
}

/** Runs when another window restores a copy. Returns the way to stop. */
export function onRestoreElsewhere(run: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {}
  const channel = new BroadcastChannel(CHANNEL)
  channel.onmessage = ({ data }) => {
    if (data !== THIS_WINDOW) run()
  }
  return () => channel.close()
}
