import type { Page } from '@playwright/test'
import { dataWith, newProgram } from './support'

export const LIVE = '/program?id=p1&view=live'
export const title = (page: Page) => page.getByRole('heading', { level: 1 })
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
export const next = (page: Page) => button(page, 'Înainte')
export const back = (page: Page) => button(page, 'Înapoi')
/** The sheet on screen; the ones beside it are ready, but hidden */
export const sheet = (page: Page) => page.locator('[data-sheet]:visible')
export const stage = (page: Page) => page.getByTestId('live')

/** The level and the text size are in the bar where there is room, and in the settings where there is not */
export async function withSettings(page: Page, change: () => Promise<void>) {
  await button(page, 'Setări').click()
  await change()
  await button(page, 'Setări').click()
}
export async function press(page: Page, name: string | RegExp) {
  if (await button(page, name).isVisible()) await button(page, name).click()
  else await withSettings(page, () => button(page, name).click())
}
export const chooseLevel = (page: Page, name: string) => press(page, name)

export const items = (page: Page, id: string) =>
  page.evaluate(
    (wanted) =>
      JSON.parse(localStorage.getItem('setlist-programs-v1')!).state.programs.find((p: { id: string }) => p.id === wanted)
        ?.items,
    id
  )
/** Changes the programs the way another window would */
export const elsewhere = (page: Page, code: string) =>
  page.evaluate((change) => {
    const key = 'setlist-programs-v1'
    const oldValue = localStorage.getItem(key)
    const saved = JSON.parse(oldValue!)
    saved.state.programs = new Function('programs', `${change}; return programs`)(saved.state.programs)
    const newValue = JSON.stringify(saved)
    localStorage.setItem(key, newValue)
    window.dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue, storageArea: localStorage }))
  }, code)

export const LONG_SHEET = Array.from(
  { length: 12 },
  (_, i) => `[Strofa ${i + 1}]\n[Bb]Lampa arde [Eb]în fereastră\n[F7]Noaptea-i lungă [Gm]și albastră`
).join('\n\n')

export const songItem = (id: string, songId: string, over: object = {}) => ({
  id, kind: 'song', songId, transpose: 0, bpm: null, note: '', transitionAfter: '', ...over,
})
export const momentItem = (id: string, name: string, over: object = {}) => ({
  id, kind: 'moment', title: name, durationSec: null, note: '', transitionAfter: '', ...over,
})
/** Song with both notes, sermon, song without a chart, and a long one */
export const SERVICE = {
  ...dataWith({
    s1: { notes: 'Intru pe G\nTobele de la refren' },
    s3: { title: 'Lampa', original_key: 'Bb', tempo: 96, chart: LONG_SHEET },
  }),
  'setlist-programs-v1': {
    state: {
      programs: [
        newProgram('p1', 'Duminică, 3 ianuarie', '2027-01-03', [
          songItem('a', 's1', { note: 'Fără tobe', transitionAfter: 'țin D, fără pauză' }),
          momentItem('b', 'Predică', { durationSec: 2100, note: 'Rămân la pian, încet' }),
          songItem('c', 's2', { transpose: 2, bpm: 80, note: 'Doar pian și voce' }),
          songItem('d', 's3', { transitionAfter: 'nu se vede' }),
        ]),
      ],
    },
    version: 0,
  },
}

type Finger = [number, number]

/** Fingers on a touch screen, as the browser gets them from the device */
export async function touch(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: object[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints } as never)
  const drag = async (fingers: { from: Finger; to: Finger }[], settle = 250) => {
    const at = (part: number) =>
      fingers.map(({ from, to }, id) => ({ id, x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part }))
    await send('touchStart', at(0))
    for (let i = 1; i <= 8; i++) {
      await send('touchMove', at(i / 8))
      await page.waitForTimeout(16)
    }
    await send('touchEnd', [])
    await page.waitForTimeout(settle)
  }
  const tap = async (x: number, y: number, slip = 0) => {
    await send('touchStart', [{ x, y }])
    if (slip) await send('touchMove', [{ x: x - slip, y }])
    await send('touchEnd', [])
  }
  return { drag, tap }
}

/** Measures what really reaches the speakers, so that a click with the sound off can be told from one that is heard */
export const hear = (page: Page) =>
  page.addInitScript(() => {
    const heard = { peak: 0 }
    ;(window as unknown as { heard: { peak: number } }).heard = heard
    const connect = AudioNode.prototype.connect as (...args: unknown[]) => AudioNode
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const meter = this.context.createAnalyser()
        meter.fftSize = 4096
        connect.call(this, meter)
        const samples = new Float32Array(meter.fftSize)
        setInterval(() => {
          meter.getFloatTimeDomainData(samples)
          for (const s of samples) heard.peak = Math.max(heard.peak, Math.abs(s))
        }, 20)
      }
      return connect.apply(this, args)
    } as typeof AudioNode.prototype.connect
  })

/** The loudest sound of the next `ms` */
export const loudest = async (page: Page, ms: number) => {
  await page.evaluate(() => ((window as unknown as { heard: { peak: number } }).heard.peak = 0))
  await page.waitForTimeout(ms)
  return page.evaluate(() => (window as unknown as { heard: { peak: number } }).heard.peak)
}
