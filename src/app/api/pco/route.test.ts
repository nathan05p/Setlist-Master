import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET, POST } from './route'

const URL_BASE = 'http://localhost/api/pco'
const req = (action: string, headers: Record<string, string> = {}) =>
  new NextRequest(`${URL_BASE}?action=${action}&serviceTypeId=1&planId=2&songId=3`, { headers })
const post = (body: object) => new NextRequest(URL_BASE, { method: 'POST', body: JSON.stringify(body) })
const answer = (body: string, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))

beforeEach(() => {
  vi.stubEnv('PCO_APP_ID', 'cheia-mea')
  vi.stubEnv('PCO_APP_SECRET', 'secretul-meu')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  answer('{"data":{"attributes":{"name":"Biserica"}}}')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('in production', () => {
  beforeEach(() => vi.stubEnv('NODE_ENV', 'production'))

  it.each(['plans', 'plan-details', 'songs', 'song-lyrics', 'altceva'])(
    'refuses %s without calling Planning Center',
    async (action) => {
      const res = await GET(req(action, { 'x-pco-app-id': 'a', 'x-pco-app-secret': 'b' }))
      expect(res.status).toBe(403)
      expect(await res.json()).toMatchObject({ source: 'disabled', error: expect.stringContaining('calculatorul tău') })
      expect(fetch).not.toHaveBeenCalled()
    }
  )

  it('refuses writes without reading them', async () => {
    const write = post({ action: 'update-chord-chart', songId: '1', arrangementId: '2', chordChart: '[G]Da' })
    expect((await POST(write)).status).toBe(403)
    expect(write.bodyUsed).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reports itself as disabled', async () => {
    const res = await GET(req('status', { host: 'localhost:3000', 'x-pco-app-id': 'a', 'x-pco-app-secret': 'b' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ configured: false, source: 'disabled' })
    expect(fetch).not.toHaveBeenCalled()
  })
})

it('stays closed when nothing says that this is development', async () => {
  vi.stubEnv('NODE_ENV', '')
  expect((await GET(req('plans'))).status).toBe(403)
})

describe('in development', () => {
  beforeEach(() => vi.stubEnv('NODE_ENV', 'development'))

  it('still uses the local keys', async () => {
    const res = await GET(req('status'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ configured: true, source: 'server', orgName: 'Biserica' })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    expect(init?.headers).toMatchObject({
      Authorization: `Basic ${Buffer.from('cheia-mea:secretul-meu').toString('base64')}`,
    })
  })

  it.each([
    ['a refusal', 'corp-secret', 401],
    ['a page instead of data', '<html>corp-secret</html>', 200],
  ])('does not pass on what Planning Center wrote in %s', async (_, body, status) => {
    answer(body, status)
    const answers = await Promise.all([
      GET(req('status')),
      GET(req('songs')),
      POST(post({ action: 'update-chord-chart', songId: '1', arrangementId: '2', chordChart: '[G]Da' })),
    ])
    for (const res of answers) {
      expect(res.ok).toBe(false)
      const text = await res.text()
      expect(text).toContain('Planning Center')
      expect(text).not.toMatch(/corp-secret|cheia-mea|secretul-meu/)
    }
  })

  it('tells the key of the chart apart from the key of the day', async () => {
    const arrangement = { type: 'Arrangement', id: '70', attributes: { chord_chart: '[D]Vers', chord_chart_key: 'D' } }
    const relationships = { arrangement: { data: { type: 'Arrangement', id: '70' } } }
    const item = { id: '1', attributes: { item_type: 'song', title: 'Oceans', key_name: 'E' }, relationships }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [item], included: [arrangement] }))))
    const { items } = await (await GET(req('plan-details'))).json()
    expect(items[0]).toMatchObject({ songKey: 'E', chartKey: 'D', chordChart: '[D]Vers' })
  })

  it('says that no plan could be read, instead of showing none', async () => {
    const types = JSON.stringify({ data: [{ id: '1', attributes: { name: 'Duminică' } }] })
    const plansFail = async (url: unknown) =>
      String(url).includes('/plans?') ? new Response('', { status: 429 }) : new Response(types)
    vi.stubGlobal('fetch', vi.fn(plansFail))
    const res = await GET(req('plans'))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toContain('429')
  })
})
