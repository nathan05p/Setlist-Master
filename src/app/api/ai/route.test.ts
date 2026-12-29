import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_AI_BODY, MAX_AI_TEXT } from '@/lib/ai/limits'
import { POST } from './route'

const { limit, context } = vi.hoisted(() => {
  const limit = vi.fn(async () => ({ success: true }))
  return { limit, context: vi.fn((): object => ({ env: { AI_RATE_LIMIT: { limit } } })) }
})
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: context }))

const ask = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/ai', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const question = (content = 'Salut', more: object = {}) => ({ messages: [{ role: 'user', content }], ...more })
const upstream = (body: string, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))
const sent = () => JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))

beforeEach(() => {
  vi.stubEnv('NVIDIA_API_KEY_FAST', 'cheia-mea')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  upstream('{"choices":[{"message":{"content":"Bună"}}]}')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('in production', () => {
  beforeEach(() => vi.stubEnv('NODE_ENV', 'production'))

  it('counts the request on the address Cloudflare gives', async () => {
    const res = await POST(ask(question(), { 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' }))
    expect(res.status).toBe(200)
    expect(limit).toHaveBeenCalledWith({ key: '1.2.3.4' })
  })

  it('refuses above the limit, before reading anything', async () => {
    limit.mockResolvedValueOnce({ success: false })
    const request = ask(question())
    const res = await POST(request)
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe('Prea multe cereri. Încearcă din nou peste un minut.')
    expect(request.bodyUsed).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['the limiter is not there', () => ({ env: {} })],
    ['it does not run on Cloudflare', () => { throw new Error('no context') }],
  ])('is closed when %s', async (_, given) => {
    context.mockImplementationOnce(given)
    expect((await POST(ask(question()))).status).toBe(503)
    expect(fetch).not.toHaveBeenCalled()
  })
})

it('needs no limiter in development', async () => {
  vi.stubEnv('NODE_ENV', 'development')
  expect((await POST(ask(question()))).status).toBe(200)
  expect(context).not.toHaveBeenCalled()
})

it.each([
  ['a text that is too long', question('a'.repeat(MAX_AI_TEXT + 1)), {}, 413],
  ['a body announced as too large', question(), { 'content-length': String(MAX_AI_BODY + 1) }, 413],
  ['a body that is not JSON', '{"messages":', {}, 400],
  ['a body that is not an object', 'null', {}, 400],
])('refuses %s', async (_, body, headers, status) => {
  expect((await POST(ask(body, headers))).status).toBe(status)
  expect(fetch).not.toHaveBeenCalled()
})

it('shortens older messages and the context, and lets nobody speak as the system', async () => {
  const long = 'a'.repeat(MAX_AI_TEXT + 500)
  const messages = [null, { role: 'system', content: long }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }]
  expect((await POST(ask({ messages, context: { songTitle: long } }))).status).toBe(200)
  const [system, ...rest] = sent().messages
  expect(system.content.length).toBeLessThan(5000)
  expect(rest.map((m: { role: string; content: string }) => [m.role, m.content.length])).toEqual([
    ['user', MAX_AI_TEXT],
    ['assistant', 1],
    ['user', 1],
  ])
})

it.each([401, 500])('does not pass on what the AI service wrote with a %s', async (status) => {
  upstream('corp-secret cheia-mea', status)
  const res = await POST(ask(question()))
  expect(res.status).toBe(502)
  expect(await res.text()).not.toMatch(/corp-secret|cheia-mea|NVIDIA/)
})

it('describes the screens of today in the help mode', async () => {
  await POST(ask(question('Ajutor', { mode: 'help' })))
  const help = sent().messages[0].content
  for (const name of ['Acasă', 'Piese', 'Mai multe', 'Fir', 'Tablă', 'Live']) expect(help).toContain(name)
  expect(help).not.toMatch(/Panoul Stânga|Edit \/ Live|Librărie/)
})
