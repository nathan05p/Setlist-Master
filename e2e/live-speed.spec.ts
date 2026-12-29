import { expect, test, type Page } from '@playwright/test'
import { isOnDevServer, LONG_PROGRAM, openAs } from './support'

// It runs in the project „viteza”, after the others and alone: tests running beside it take the
// processor too, and then the time says how busy the computer is, not how fast Live is. The dev
// server is several times slower than what people get, so there it is not measured.
const NOT_MEASURED = 'NOT MEASURED: the 100 ms limit needs a finished build. Run: npm run e2e:viteza'

/** From the key to the second frame after it, for each of `count` steps */
const stepTimes = (page: Page, count: number) =>
  page.evaluate(async (n) => {
    const frame = () => new Promise<number>((done) => requestAnimationFrame(() => done(performance.now())))
    const times: number[] = []
    for (let i = 0; i < n; i++) {
      const start = performance.now()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }))
      await frame()
      times.push((await frame()) - start)
      // A person plays a song in between
      await new Promise((done) => setTimeout(done, 400))
    }
    return times
  }, count)

for (const [width, height] of [[1280, 800], [390, 844]]) {
  test(`the next song shows in under 100 ms on a slow device, at ${width}x${height}`, async ({ page }) => {
    const isDevServer = await isOnDevServer(page)
    if (isDevServer) console.log(NOT_MEASURED)
    test.skip(isDevServer, NOT_MEASURED)
    await page.setViewportSize({ width, height })
    const slow = { ...LONG_PROGRAM, 'setlist-prefs-v1': { state: { liveLevel: 'foaie' }, version: 0 } }
    await openAs(page, slow, '/program?id=p20&view=live')
    await expect(page.getByText('1 / 20')).toBeVisible()
    await expect(page.locator('[data-sheet]:visible')).toContainText('Drumul')
    // Opening the page is not what is measured
    await page.waitForLoadState('networkidle')
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const times = await stepTimes(page, 10)
    console.log('step times (ms):', times.map(Math.round).join(' '))
    expect(Math.max(...times)).toBeLessThan(100)
    await expect(page.getByText('11 / 20')).toBeVisible()
  })
}
