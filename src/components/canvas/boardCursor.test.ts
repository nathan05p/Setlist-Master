import { describe, expect, it } from 'vitest'
import { boardCursor } from './boardCursor'

describe('boardCursor', () => {
  it('is dark on a light board and light on a dark one, with a rim of the other', () => {
    for (const kind of ['default', 'grab', 'grabbing', 'crosshair', 'cell'] as const) {
      const [light, dark] = [false, true].map((isDark) => decodeURIComponent(boardCursor(kind, isDark)))
      expect(light).toMatch(/#1F1F1D/)
      expect(light).toMatch(/#FFFFFF/)
      expect(dark).toMatch(/#FAF9F6/)
      expect(dark).not.toBe(light)
      expect(light.endsWith(`, ${kind}`)).toBe(true)
    }
  })
})
