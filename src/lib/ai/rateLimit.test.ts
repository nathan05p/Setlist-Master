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

it.each([
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
  ['2001:0DB8:0001:0002::9', '2001:db8:1:2::/64'],
  ['2001:db8::1', '2001:db8:0:0::/64'],
  ['::1', '0:0:0:0::/64'],
  ['2001:db8:1:2:3::', '2001:db8:1:2::/64'],
  ['::ffff:1.2.3.4', '1.2.3.4'],
  ['::ffff:102:304', '1.2.3.4'],
])('counts the IPv6 address %s with its whole network', async (ip, key) => {
  const l = limiter(true)
  await checkAiLimit(l, ip, true)
  expect(l.limit).toHaveBeenCalledWith({ key })
})

it('refuses when the limiter itself fails', async () => {
  const broken = { limit: async () => Promise.reject(new Error('x')) }
  expect(await checkAiLimit(broken, '1.2.3.4', true)).toBe('unavailable')
})
