import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installMemoryStorage } from './memoryStorage'

beforeEach(() => {
  installMemoryStorage()
  vi.stubGlobal('sessionStorage', localStorage)
  installMemoryStorage()
  vi.resetModules()
})
afterEach(() => vi.unstubAllGlobals())

const open = async () => {
  vi.resetModules()
  return import('./studioDrafts')
}
const draft = { base: 'vechi', text: '[G]nou', view: 'visual' as const, edits: { key: 'E' } }

it('keeps the draft of each song for this tab only', async () => {
  const before = await open()
  before.keepDraft('s1', draft)
  before.keepDraft('s2', { ...draft, text: 'alt text' })
  before.dropDraft('s2')
  const after = await open()
  expect(after.draftOf('s1')).toEqual(draft)
  expect(after.draftOf('s2')).toBeUndefined()
  expect(localStorage.length).toBe(0)
})

it('drops the draft of a deleted song', async () => {
  const { keepDraft, draftOf } = await open()
  const { deleteSong } = await import('./deleteSong')
  keepDraft('s1', draft)
  deleteSong('s1')
  expect(draftOf('s1')).toBeUndefined()
})
