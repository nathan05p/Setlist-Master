import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installMemoryStorage } from '@/data/memoryStorage'
import { createSafeStorage } from './safeStorage'

beforeEach(installMemoryStorage)
afterEach(() => {
  vi.unstubAllGlobals()
})

it('saves the same value again after another window changed it', () => {
  const storage = createSafeStorage<{ a: number }>()
  const mine = { state: { a: 1 }, version: 0 }
  storage.setItem('k', mine)
  localStorage.setItem('k', '{"state":{"a":2},"version":0}')
  storage.getItem('k')
  storage.setItem('k', mine)
  expect(JSON.parse(localStorage.getItem('k')!)).toEqual(mine)
})

it('still skips a write when nothing changed', () => {
  const storage = createSafeStorage<{ a: number }>()
  storage.setItem('k', { state: { a: 1 }, version: 0 })
  localStorage.setItem('k', 'altceva')
  storage.setItem('k', { state: { a: 1 }, version: 0 })
  expect(localStorage.getItem('k')).toBe('altceva')
})
