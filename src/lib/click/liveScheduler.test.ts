import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ClickConfig } from './beatPlan'

const calls: [string, number, number][] = []
const param = () => ({
  setValueAtTime: (value: number, at: number) => calls.push(['set', value, at]),
  setTargetAtTime: (value: number, at: number) => calls.push(['fade', value, at]),
  cancelScheduledValues: (at: number) => calls.push(['cancel', 0, at]),
})
class FakeContext {
  currentTime = 5
  state = 'running'
  destination = {}
  createGain = () => ({ gain: param(), connect: () => {} })
}
vi.mock('./clickSynth', () => ({ scheduleSynthClick: () => {}, triggerClickEvent: () => {} }))

const config = (over: Partial<ClickConfig>) =>
  ({ bpm: 60, numerator: 4, denominator: 4, accents: [3, 1, 1, 1], subdivision: 1, swing: 0, countInBars: 0,
    lengthMode: 'infinite', muted: false, masterVolume: 0.8, ...over }) as ClickConfig

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { AudioContext: FakeContext })
  calls.length = 0
})
afterEach(() => vi.useRealTimers())

it('starts at the volume asked for, and fades only while it plays', async () => {
  const { clickLiveScheduler: click } = await import('./liveScheduler')
  click.start(config({ masterVolume: 0 }))
  expect(calls.slice(-2)).toEqual([['cancel', 0, 5], ['set', 0, 5]])
  click.updateConfig(config({}))
  expect(calls[calls.length - 1]).toEqual(['fade', 0.8, 5])
  click.stop()
  click.start(config({ muted: true }))
  expect(calls[calls.length - 1]).toEqual(['set', 0, 5])
  click.stop()
  click.start(config({}))
  expect(calls[calls.length - 1]).toEqual(['set', 0.8, 5])
  // Started again while it plays, it goes on without a jump
  click.start(config({ masterVolume: 0.5 }))
  expect(calls[calls.length - 1]).toEqual(['fade', 0.5, 5])
  click.stop()
})
