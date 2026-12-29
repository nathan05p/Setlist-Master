import { expect, it, vi } from 'vitest'
import { checkAiLimit } from './rateLimit'

const limiter = (success: boolean) => ({ limit: vi.fn(async () => ({ success })) })

it.each([
  ['no limiter in development', undefined, false, 'ok'],
  ['no limiter in production', undefined, true, 'unavailable'],
  ['room left', limiter(true), true, 'ok'],
  ['no room left', limiter(false), true, 'limited'],
] as const)('%s', async (_, l, isProduction, out) => {
  expect(await checkAiLimit(l, '1.2.3.4', isProduction)).toBe(out)
})

it('counts each address by itself, and those without one together', async () => {
  const l = limiter(true)
  for (const ip of ['1.2.3.4', null, '', ' ']) await checkAiLimit(l, ip, true)
  expect(l.limit.mock.calls).toEqual([
    [{ key: '1.2.3.4' }],
    [{ key: 'unknown' }],
    [{ key: 'unknown' }],
    [{ key: 'unknown' }],
  ])
})

it('refuses when the limiter itself fails', async () => {
  const broken = { limit: async () => Promise.reject(new Error('x')) }
  expect(await checkAiLimit(broken, '1.2.3.4', true)).toBe('unavailable')
})
