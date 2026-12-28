import { useCanvasStore } from '@/store/useCanvasStore'

let frame = 0

export function cancelStageMotion() {
  cancelAnimationFrame(frame)
}

/** Glides the board to a new view; jumps straight there when reduced motion is requested. */
export function moveStageTo(
  target: { scale: number; position: { x: number; y: number } },
  duration = 320
) {
  cancelStageMotion()
  const { stageScale, stagePosition, setStageConfig } = useCanvasStore.getState()
  if (duration === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setStageConfig(target)
    return
  }

  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const k = 1 - Math.pow(1 - t, 4)
    setStageConfig({
      scale: stageScale + (target.scale - stageScale) * k,
      position: {
        x: stagePosition.x + (target.position.x - stagePosition.x) * k,
        y: stagePosition.y + (target.position.y - stagePosition.y) * k,
      },
    })
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}
