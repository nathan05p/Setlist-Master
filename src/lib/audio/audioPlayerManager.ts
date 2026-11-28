/**
 * Coordinates playback across all Audio Objects placed on the Canvas.
 * Default: exclusive playback (starting one pauses all others).
 * Supports "Allow simultaneous playback" toggle (e.g., track + click).
 */
type PauseFn = () => void

class CanvasAudioPlayerManager {
  private registry = new Map<string, PauseFn>()
  private allowSimultaneous = false
  private listeners = new Set<() => void>()

  public register(layerId: string, pauseFn: PauseFn) {
    this.registry.set(layerId, pauseFn)
  }

  public unregister(layerId: string) {
    this.registry.delete(layerId)
  }

  public notifyStarted(layerId: string) {
    if (this.allowSimultaneous) return
    this.registry.forEach((pauseFn, id) => {
      if (id !== layerId) pauseFn()
    })
  }

  public pauseAll() {
    this.registry.forEach((pauseFn) => pauseFn())
  }

  public getAllowSimultaneous() {
    return this.allowSimultaneous
  }

  public setAllowSimultaneous(val: boolean) {
    this.allowSimultaneous = val
    this.listeners.forEach((fn) => fn())
  }

  public subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
}

export const audioPlayerManager = new CanvasAudioPlayerManager()
