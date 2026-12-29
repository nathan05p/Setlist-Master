import { RESTORING_KEY } from '@/lib/storageKeys'

const CHANNEL = 'setlist-restore'
const THIS_WINDOW = Math.random().toString(36).slice(2)

type Step = 'begun' | 'ended' | 'undid' // of one length, so that the last ones fit where the first did

/**
 * Tells the other windows that all the data is being replaced. Said through the storage itself,
 * because the browser passes its changes on in the order they were made; through a channel only
 * where there is no room left for that.
 */
export function announceRestore(): (step: 'ended' | 'undid') => void {
  const write = (step: Step) => localStorage.setItem(RESTORING_KEY, `${THIS_WINDOW}:${step}`)
  const post = (step: Step) => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(CHANNEL)
    channel.postMessage(`${THIS_WINDOW}:${step}`)
    channel.close()
  }
  let isWritten = true
  try {
    write('begun')
  } catch {
    isWritten = false
    post('begun')
  }
  return (step) => {
    if (!isWritten) return post(step)
    try {
      write(step)
      localStorage.removeItem(RESTORING_KEY)
    } catch {
      post(step)
    }
  }
}

/** Runs at each step of a restore made in another window. Returns the way to stop. */
export function onRestoreElsewhere(run: (step: Step) => void): () => void {
  const hear = (message: unknown) => {
    const [from, step] = String(message ?? '').split(':')
    if (step && from !== THIS_WINDOW) run(step as Step)
  }
  const onStorage = ({ key, newValue }: StorageEvent) => {
    if (key === RESTORING_KEY) hear(newValue)
  }
  window.addEventListener('storage', onStorage)
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
  if (channel) {
    // The changes of the storage come by another way and may still be coming
    channel.onmessage = ({ data }) => setTimeout(hear, String(data).endsWith('undid') ? 500 : 0, data)
  }
  return () => {
    window.removeEventListener('storage', onStorage)
    channel?.close()
  }
}
