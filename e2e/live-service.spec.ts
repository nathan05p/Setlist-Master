import { expect, test, type Page } from '@playwright/test'
import {
  button, chooseLevel, hear, LIVE, loudest, momentItem, sheet, songItem, stage, title, touch,
} from './liveSupport'
import { dataWith, goToBoardLive, isOnDevServer, LONG_PROGRAM, newProgram, openAs, PROGRAMS } from './support'

// What must not happen during a service: a place that is lost, a sound nobody asked for, a page that is gone

const LONG_LIVE = '/program?id=p20&view=live'
const top = (page: Page) => sheet(page).evaluate((el) => el.scrollTop)
const scroll = (page: Page) => button(page, 'Derulare automată')
const inFir = (page: Page) => page.getByRole('list', { name: 'Ordinea programului' })
const settings = (page: Page) => button(page, 'Luminos')
const more = (page: Page) => page.getByTestId('live-more').locator('visible=true')

/** One program, p1, with these rows, over the usual songs changed in this way */
const service = (rows: object[], songs: Record<string, object> = {}, prefs: object = {}) => ({
  ...dataWith(songs),
  'setlist-programs-v1': { state: { programs: [newProgram('p1', 'Duminică, 3 ianuarie', '2027-01-03', rows)] }, version: 0 },
  'setlist-prefs-v1': { state: prefs, version: 0 },
})

async function openLong(page: Page) {
  await openAs(page, { ...LONG_PROGRAM, 'setlist-prefs-v1': { state: { liveLevel: 'foaie' }, version: 0 } }, LONG_LIVE)
  await expect(page.getByText('1 / 20')).toBeVisible()
}
async function hold(page: Page, key: string, repeats: number) {
  for (let i = 0; i <= repeats; i++) await page.keyboard.down(key)
  await page.keyboard.up(key)
}

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`Down held is one scroll, with motion: ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion })
    await openLong(page)
    const half = await sheet(page).evaluate((el) => el.clientHeight / 2)
    await hold(page, 'ArrowDown', 10)
    await page.waitForTimeout(900)
    expect(Math.abs((await top(page)) - half)).toBeLessThan(4)
    await hold(page, 'ArrowUp', 10)
    // Half of an odd height is rounded
    await expect.poll(() => top(page)).toBeLessThan(2)
  })
}

test('Down held does not end the scrolling that goes on by itself', async ({ page }) => {
  await openLong(page)
  await scroll(page).click()
  await hold(page, 'ArrowDown', 10)
  await page.waitForTimeout(200)
  await expect(scroll(page)).toHaveAttribute('aria-pressed', 'true')
})

test('quick presses of Down add up', async ({ page }) => {
  await openLong(page)
  const half = await sheet(page).evaluate((el) => el.clientHeight / 2)
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(80)
  }
  await page.waitForTimeout(1000)
  expect(Math.abs((await top(page)) - 3 * half)).toBeLessThan(6)
})

test('a pedal held down moves one song also in Live of the board', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/acasa')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await goToBoardLive(page, 'p20')
  await expect(page.getByTestId('live-title')).toHaveText('Cântecul 01')
  await hold(page, 'PageDown', 2)
  await expect(page.getByTestId('live-title')).toHaveText('Cântecul 02')
  await page.waitForTimeout(300)
  await expect(page.getByTestId('live-title')).toHaveText('Cântecul 02')
  await hold(page, 'ArrowRight', 2)
  await expect(page.getByTestId('live-title')).toHaveText('Cântecul 03')
})

test('Back closes the settings and keeps the place; then it leaves', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await button(page, 'Setări').click()
  await expect(settings(page)).toBeVisible()
  await page.goBack()
  await expect(settings(page)).toHaveCount(0)
  await expect(title(page)).toHaveText('Har')
  await expect(page).toHaveURL(LIVE)
  await page.goBack()
  await expect(page).toHaveURL('/program?id=p1&view=fir')
  await expect(inFir(page)).toBeVisible()
})

test('closed in any other way, the settings leave nothing in the history', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => button(page, 'Setări').click(),
    // The tap beside them, on the title
    () => page.mouse.click(60, 30),
  ]) {
    await button(page, 'Setări').click()
    await expect(settings(page)).toBeVisible()
    await close()
    await expect(settings(page)).toHaveCount(0)
  }
  await page.waitForTimeout(200)
  await page.goBack()
  await expect(page).toHaveURL('/program?id=p1&view=fir')
  await expect(inFir(page)).toBeVisible()
})

for (const from of ['Fir', 'Acasă'] as const) {
  test(`with the settings open, X leaves Live in one press, opened from ${from}`, async ({ page }) => {
    await openAs(page, PROGRAMS, from === 'Fir' ? '/program?id=p1&view=fir' : '/acasa')
    await page.getByRole('link', { name: 'Live' }).first().click()
    await button(page, 'Setări').click()
    await expect(settings(page)).toBeVisible()
    await button(page, 'Ieși din Live').click()
    await expect(inFir(page)).toBeVisible()
    await expect(page).toHaveURL('/program?id=p1&view=fir')
    if (from === 'Acasă') {
      await page.goBack()
      await expect(page).toHaveURL('/acasa')
    }
  })
}

test('a reload with the settings open keeps the song, and X still leaves in one press', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await button(page, 'Setări').click()
  await expect(settings(page)).toBeVisible()
  await page.reload()
  await expect(title(page)).toHaveText('Har')
  await expect(settings(page)).toHaveCount(0)
  await button(page, 'Ieși din Live').click()
  await expect(inFir(page)).toBeVisible()
})

test.describe('without a network', () => {
  test('Live opened from Acasă can be left, by X and by Escape', async ({ page, context }) => {
    for (const leave of [() => button(page, 'Ieși din Live').click(), () => page.keyboard.press('Escape')]) {
      await context.setOffline(false)
      await openAs(page, PROGRAMS, '/acasa')
      await page.getByRole('link', { name: 'Live' }).first().click()
      await expect(title(page)).toHaveText('Oceans')
      await context.setOffline(true)
      await page.keyboard.press('PageDown')
      await expect(title(page)).toHaveText('Har')
      await leave()
      await expect(inFir(page)).toBeVisible()
      await expect(page).toHaveURL('/program?id=p1&view=fir')
    }
  })

  test('Live opens from Fir, and closes after a reload', async ({ page, context }) => {
    await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
    await expect(inFir(page)).toBeVisible()
    await context.setOffline(true)
    await page.getByRole('link', { name: 'Live' }).click()
    await expect(title(page)).toHaveText('Oceans')
    await page.keyboard.press('Escape')
    await expect(inFir(page)).toBeVisible()
    await page.getByRole('link', { name: 'Live' }).click()
    await expect(title(page)).toHaveText('Oceans')
    await context.setOffline(false)
    await page.reload()
    await expect(title(page)).toHaveText('Oceans')
    await context.setOffline(true)
    await page.keyboard.press('Escape')
    await expect(inFir(page)).toBeVisible()
  })

  test('Live of the board opens and closes', async ({ page, context }) => {
    test.skip(await isOnDevServer(page), 'The dev server makes the code of the board only when it is asked for')
    await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
    await expect(page.locator('canvas').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await page.getByRole('link', { name: 'Live' }).click()
    await expect(page.getByTestId('live-title')).toBeVisible()
    await button(page, 'Ieși din Live').click()
    await expect(page).toHaveURL('/program?id=p1&view=tabla')
    await expect(page.getByTestId('live-title')).toHaveCount(0)
  })
})

test('the Live link opens in a new tab when it is asked to', async ({ page, context }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  const opened = context.waitForEvent('page')
  await page.getByRole('link', { name: 'Live' }).click({ modifiers: ['Control'] })
  expect((await opened).url()).toContain('view=live')
  await expect(inFir(page)).toBeVisible()
})

test('scrolling by itself does not go on in the next Live, however this one was left', async ({ page }) => {
  await openAs(page, { ...LONG_PROGRAM, 'setlist-prefs-v1': { state: { liveLevel: 'foaie' }, version: 0 } }, '/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await scroll(page).click()
  await expect.poll(() => top(page)).toBeGreaterThan(5)
  await page.goBack()
  await expect(page).toHaveURL('/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(title(page)).toBeVisible()
  await expect(scroll(page)).toHaveAttribute('aria-pressed', 'false')
  await page.waitForTimeout(500)
  expect(await top(page)).toBe(0)
})

test('scrolling by itself does not go on after Live of the board either', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=tabla')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.goto('/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(page.getByTestId('live-title')).toBeVisible()
  const isScrolling = () =>
    page.getByRole('button', { name: 'Derulare automată' }).getAttribute('aria-pressed')
  await page.getByRole('button', { name: 'Derulare automată' }).click()
  expect(await isScrolling()).toBe('true')
  await page.goBack()
  await expect(page).toHaveURL('/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(page.getByTestId('live-title')).toBeVisible()
  expect(await isScrolling()).toBe('false')
})

test('pressed at the end of the sheet, Derulare says so', async ({ page }) => {
  await openLong(page)
  await sheet(page).evaluate((el) => (el.scrollTop = el.scrollHeight))
  await scroll(page).click()
  await expect(page.getByText('Foaia s-a terminat.')).toBeVisible()
  await expect(scroll(page)).toHaveAttribute('aria-pressed', 'false')
  expect(await top(page)).toBeGreaterThan(100)
})

const SIX = ['Strofa 1', 'Refren', 'Strofa 2', 'Refren', 'Punte', 'Refren'].map((n) => `[${n}]\nG  C  D  Em`).join('\n\n')

test('a sign shows that the song goes on below, until its end is seen', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await openAs(page, service([songItem('a', 's1', { note: 'Fără tobe', transitionAfter: 'țin D' }), songItem('b', 's2')], { s1: { chart: SIX } }), LIVE)
  await expect(more(page)).toBeVisible()
  await sheet(page).evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(more(page)).toHaveCount(0)
  await sheet(page).evaluate((el) => (el.scrollTop = 0))
  await expect(more(page)).toBeVisible()
  // Only the notes fit whole; so does a song without a chart
  await chooseLevel(page, 'Notițe')
  await expect(more(page)).toHaveCount(0)
  await chooseLevel(page, 'Foaie completă')
  await expect(more(page)).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await expect(more(page)).toHaveCount(0)
  // The sign lies over the sheet, and must not take its taps
  await page.keyboard.press('PageUp')
  await expect(more(page)).toBeVisible()
  const box = (await sheet(page).boundingBox())!
  await page.mouse.click(box.x + box.width * 0.97, box.y + box.height - 5)
  await expect(title(page)).toHaveText('Har')
})

test('the sign follows the size of the text', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openAs(page, service([songItem('a', 's1')], { s1: { chart: SIX } }), LIVE)
  await expect(title(page)).toBeVisible()
  await expect(more(page)).toHaveCount(0)
  for (let i = 0; i < 10; i++) await button(page, 'A+ Text mai mare').click()
  await expect(more(page)).toBeVisible()
  for (let i = 0; i < 10; i++) await button(page, 'A− Text mai mic').click()
  await expect(more(page)).toHaveCount(0)
})

test('repeats are read at Acorduri too, in Live and in Fir', async ({ page }) => {
  const chart = '[Solo]\n| G C | D Em | x2\n\n[Refren]\nG C\n2x'
  await openAs(page, service([songItem('a', 's1')], { s1: { chart } }), LIVE)
  await expect(sheet(page)).toContainText('Em')
  const rows = async () => (await sheet(page).innerText()).replace(/\s+/g, ' ').trim()
  await expect.poll(rows).toBe('Solo G C D Em x2 Refren G C 2x')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect(page.getByText('x2', { exact: true })).toBeVisible()
  await expect(page.getByText('2x', { exact: true })).toBeVisible()
})

test('a long transition leaves room for the chords, and can be read whole', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  const long = 'țin acordul de D până termină vorbitorul de spus rugăciunea, '.repeat(6) + 'apoi gata'
  await openAs(page, service([songItem('a', 's1', { transitionAfter: long }), momentItem('b', 'Predică', { durationSec: 2100 })], { s1: { chart: SIX } }), LIVE)
  await expect(title(page)).toBeVisible()
  const after = page.locator('[data-after]:visible')
  await expect(after).toContainText('→ Predică (35 min)')
  const { height, line } = await after.evaluate((el) => ({ height: el.clientHeight, line: parseFloat(getComputedStyle(el).lineHeight) }))
  expect(height).toBeLessThan(3 * line + 24)
  // What comes next is seen whole
  expect(await after.getByText('→ Predică').evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
  await expect(sheet(page)).toContainText('apoi gata')
})

test('A+ makes the transition larger too, but not without end', async ({ page }) => {
  const rows = [songItem('a', 's1', { transitionAfter: 'țin D' }), songItem('b', 's2')]
  const size = () => page.locator('[data-after]:visible').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  await openAs(page, service(rows, {}, { liveFontScale: 1 }), LIVE)
  await expect(title(page)).toBeVisible()
  const normal = await size()
  for (const [scale, factor] of [[1.3, 1.3], [2, 1.4]]) {
    await page.evaluate((s) => localStorage.setItem('setlist-prefs-v1', JSON.stringify({ state: { liveFontScale: s }, version: 0 })), scale)
    await page.reload()
    await expect(title(page)).toBeVisible()
    expect((await size()) / normal).toBeCloseTo(factor, 1)
    await expect(sheet(page).getByText('țin D')).toHaveCount(0)
  }
})

test('a very long chord stays on a narrow phone at the largest text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await openAs(page, service([songItem('a', 's1')], { s1: { original_key: 'F#', chart: '[Verse 1]\nF#maj7(#11)/A#  G#m7' } }, { liveFontScale: 2, format: 'solfege' }), LIVE)
  await expect(title(page)).toBeVisible()
  expect(await sheet(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('a tempo the click cannot play is not called missing', async ({ page }) => {
  await openAs(page, service([songItem('a', 's1', { bpm: 72.5 }), songItem('b', 's1', { bpm: 400 }), songItem('c', 's1', { bpm: 0 })]), LIVE)
  await expect(page.getByText('72.5 BPM').locator('visible=true')).toBeVisible()
  await button(page, 'Click').click()
  await expect(page.getByTestId('live-beats')).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(page.getByText('400 BPM').locator('visible=true')).toBeVisible()
  await expect(button(page, 'Click: doar între 20 și 300 BPM')).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('PageDown')
  await expect(button(page, 'Click: piesa nu are tempo')).toBeVisible()
  await expect(page.getByText('0 BPM', { exact: true }).locator('visible=true')).toHaveCount(0)
})

test('the focus stays on Click from song to song', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, LONG_LIVE)
  const click = button(page, 'Click')
  await click.focus()
  await page.keyboard.press('Space')
  await expect(click).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('PageDown')
  await expect(page.getByText('2 / 20')).toBeVisible()
  await expect(click).toHaveAttribute('aria-pressed', 'false')
  await expect(click).toBeFocused()
  await page.keyboard.press('Space')
  await expect(click).toHaveAttribute('aria-pressed', 'true')
})

test('two moments with one name are both announced', async ({ page }) => {
  await openAs(page, service([momentItem('a', 'Rugăciune'), momentItem('b', 'Rugăciune'), songItem('c', 's1')]), LIVE)
  const status = stage(page).getByRole('status')
  await expect(status).toHaveText('Pasul 1 din 3: Rugăciune')
  await page.keyboard.press('PageDown')
  await expect(status).toHaveText('Pasul 2 din 3: Rugăciune')
})

test('what Fir said goes away when Live opens, but not an error', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('button', { name: 'Opțiuni pentru Har' }).click()
  await page.getByRole('menuitem', { name: 'Scoate din program' }).click()
  await expect(button(page, 'Anulează')).toBeVisible()
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
  // It goes away by itself after 8 seconds
  await expect(button(page, 'Anulează')).toHaveCount(0, { timeout: 2000 })
})

test('the screen is kept on while Live is open', async ({ page }) => {
  await page.addInitScript(() => {
    const kept = { now: 0 }
    ;(window as unknown as { kept: { now: number } }).kept = kept
    Object.defineProperty(navigator, 'wakeLock', {
      value: { request: async () => ((kept.now += 1), { release: async () => (kept.now -= 1) }) },
    })
  })
  const kept = () => page.evaluate(() => (window as unknown as { kept: { now: number } }).kept.now)
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await expect(inFir(page)).toBeVisible()
  expect(await kept()).toBe(0)
  await page.getByRole('link', { name: 'Live' }).click()
  await expect.poll(kept).toBe(1)
  await page.keyboard.press('PageDown')
  expect(await kept()).toBe(1)
  await page.keyboard.press('Escape')
  await expect.poll(kept).toBe(0)
})

test('a place left behind does not turn Live of the board into the other one', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await goToBoardLive(page, 'p1')
  await page.reload()
  await expect(page.getByTestId('live-title')).toBeVisible()
  await button(page, 'Ieși din Live').click()
  await expect(page).toHaveURL('/program?id=p1&view=tabla')
})

test('Live of another program, opened by its address, does not keep the place of the first', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await page.goto('/program?id=p2&view=live')
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Acasă' }).click()
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(title(page)).toHaveText('Oceans')
  await expect(page.getByText('1 / 2')).toBeVisible()
})

test('the click of the board and of the generator sound as before, and are silent when muted', async ({ page }, info) => {
  await hear(page)
  await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
  await page.getByTitle('Pornește metronomul direct').click()
  expect(await loudest(page, 1200)).toBeGreaterThan(0.2)
  await page.getByTitle('Oprește metronomul').click()

  await page.goto('/mai-multe?sectiune=click')
  const generator = page.getByRole('dialog', { name: 'Generator de Click și Metronom' })
  await expect(generator).toBeVisible()
  await generator.getByRole('button', { name: 'Mut', exact: true }).click()
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
  await page.keyboard.press('Space')
  expect(await loudest(page, 1500), info.project.name).toBe(0)
  await page.keyboard.press('Space')
  await generator.getByRole('button', { name: 'Activează sunetul' }).click()
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
  await page.keyboard.press('Space')
  expect(await loudest(page, 1500)).toBeGreaterThan(0.2)
})

test.describe('with a finger', () => {
  test.beforeEach(async ({}, info) => test.skip(info.project.name !== 'telefon', 'Needs a touch screen'))

  test('a tap at the edge that slips a little still counts', async ({ page }) => {
    await openLong(page)
    const { tap } = await touch(page)
    await tap(380, 400, 12)
    await expect(page.getByText('2 / 20')).toBeVisible()
    await page.waitForTimeout(400)
    await expect(page.getByText('2 / 20')).toBeVisible()
  })

  test('a tap at the edge right after a swipe counts, once', async ({ page }) => {
    await openLong(page)
    const { drag, tap } = await touch(page)
    await drag([{ from: [300, 400], to: [80, 400] }], 60)
    await expect(page.getByText('2 / 20')).toBeVisible()
    await tap(380, 400)
    await expect(page.getByText('3 / 20')).toBeVisible()
    await page.waitForTimeout(800)
    await tap(380, 400)
    await expect(page.getByText('4 / 20')).toBeVisible()
    await page.waitForTimeout(400)
    await expect(page.getByText('4 / 20')).toBeVisible()
  })

  test('a swipe and a tap work on the line that says what is next', async ({ page }) => {
    await openLong(page)
    const { drag, tap } = await touch(page)
    const line = (await page.locator('[data-after]:visible').boundingBox())!
    await drag([{ from: [300, line.y + 15], to: [80, line.y + 15] }], 900)
    await expect(page.getByText('2 / 20')).toBeVisible()
    await tap(380, line.y + 15)
    await expect(page.getByText('3 / 20')).toBeVisible()
  })

  test('a second tap on X does not open the menu under it', async ({ page }) => {
    await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
    await page.getByRole('link', { name: 'Live' }).click()
    const x = (await button(page, 'Ieși din Live').boundingBox())!
    const { tap } = await touch(page)
    await tap(x.x + 24, x.y + 24)
    await page.waitForTimeout(150)
    await tap(x.x + 24, x.y + 24)
    await expect(inFir(page)).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.getByRole('menu')).toHaveCount(0)
    // After that moment the menu opens as always
    await page.getByRole('button', { name: 'Mai multe', exact: true }).click()
    await expect(page.getByRole('menu')).toBeVisible()
  })
})
