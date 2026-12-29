import { expect, test } from '@playwright/test'
import {
  back, button, chooseLevel, elsewhere, hear, items, LIVE, loudest, next, press, SERVICE, sheet, stage, title, touch, withSettings,
} from './liveSupport'
import { dataWith, listen, LONG_PROGRAM, openAs, playedBpm, PROGRAMS, savedSong } from './support'

test('keys, pedal and reload keep the place', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await page.reload()
  await expect(title(page)).toHaveText('Har')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('1 / 2')).toBeVisible()
  await page.keyboard.press('PageUp')
  await expect(title(page)).toHaveText('Oceans')
})

test('a pedal held down moves one step', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  await page.keyboard.down('PageDown')
  await page.keyboard.down('PageDown')
  await page.keyboard.down('PageDown')
  await expect(page.getByText('2 / 20')).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.getByText('2 / 20')).toBeVisible()
  await page.keyboard.up('PageDown')
  await page.keyboard.press('PageDown')
  await expect(page.getByText('3 / 20')).toBeVisible()
})

test('level, text size and light survive leaving Live', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
  await expect(sheet(page)).not.toContainText('Pașii mei')
  const size = () => sheet(page).getByText('Bm', { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const before = await size()

  await chooseLevel(page, 'Foaie completă')
  await press(page, 'A+ Text mai mare')
  await withSettings(page, () => button(page, 'Luminos').click())
  const check = async () => {
    await expect(sheet(page)).toContainText('Pașii mei')
    await expect(stage(page)).toHaveAttribute('data-theme', 'light')
    // The words are a little larger than the chords over them, and both grew by a tenth
    expect((await size()) / before).toBeCloseTo(1.1 * 0.94, 1)
  }
  await check()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/view=fir/)
  await page.getByRole('link', { name: 'Live' }).click()
  await check()
  await page.reload()
  await check()
})

test('leaving goes back to the thread', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('Har')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
  // Also with the button, and with Back
  await next(page).click()
  await button(page, 'Ieși din Live').click()
  await expect(page).toHaveURL('/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
  await next(page).click()
  await page.goBack()
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(title(page)).toHaveText('Oceans')
})

test('leaving by the address starts again at the first song', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await page.goto('/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(title(page)).toHaveText('Oceans')
})

test('nothing moves past the first and the last step', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await expect(back(page)).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('PageUp')
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Predică')
  await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Predică')
  // Presses past the end are not saved up
  await page.keyboard.press('PageUp')
  await expect(title(page)).toHaveText('Har')
})

test('a focused button takes Space and Enter for itself, and the pedal still works after it', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  await next(page).focus()
  await page.keyboard.press('Space')
  await expect(page.getByText('2 / 20')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('3 / 20')).toBeVisible()
  // Enter held down on a button presses it again and again
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(page.getByText('4 / 20')).toBeVisible()
  await button(page, /^Click/).focus()
  await page.keyboard.press('Space')
  await expect(button(page, /^Click/)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('4 / 20')).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(page.getByText('5 / 20')).toBeVisible()
  // Alt and the arrow is Back in the browser
  await page.keyboard.press('Control+ArrowRight')
  await expect(page.getByText('5 / 20')).toBeVisible()
})

test('up and down scroll the sheet, and the next one starts at its top', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  await chooseLevel(page, 'Foaie completă')
  const top = () => sheet(page).evaluate((el) => el.scrollTop)
  const half = await sheet(page).evaluate((el) => el.clientHeight / 2)
  await page.keyboard.press('ArrowDown')
  await expect.poll(top).toBeGreaterThan(half - 5)
  await page.waitForTimeout(200)
  expect(await top()).toBeLessThan(half + 5)
  await expect(page.getByText('1 / 20')).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(page.getByText('2 / 20')).toBeVisible()
  expect(await top()).toBe(0)
  await page.keyboard.press('PageUp')
  await expect(page.getByText('1 / 20')).toBeVisible()
  expect(await top()).toBe(0)
})

test('a tap on either side of the sheet moves one step, one in the middle none', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  const box = (await sheet(page).boundingBox())!
  const tap = (part: number) => page.mouse.click(box.x + box.width * part, box.y + box.height / 2)
  await tap(0.95)
  await expect(page.getByText('2 / 20')).toBeVisible()
  await tap(0.5)
  await tap(0.8)
  await tap(0.2)
  await expect(page.getByText('2 / 20')).toBeVisible()
  await tap(0.05)
  await expect(page.getByText('1 / 20')).toBeVisible()
  // No button lies in the part that is tapped
  const covered = await page.evaluate(() => {
    const area = document.querySelector('[data-sheet][data-current]')!.getBoundingClientRect()
    return [...document.querySelectorAll('button')]
      .filter((b) => b.checkVisibility({ visibilityProperty: true }))
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return r.bottom > area.top + 1 && r.top < area.bottom - 1
      })
      .map((b) => b.textContent)
  })
  expect(covered).toEqual([])
})

test('a swipe moves one step, scrolling and two fingers none', async ({ page }, info) => {
  test.skip(info.project.name !== 'telefon', 'Needs a touch screen')
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  await chooseLevel(page, 'Foaie completă')
  const { drag } = await touch(page)
  await drag([{ from: [300, 400], to: [80, 415] }])
  await expect(page.getByText('2 / 20')).toBeVisible()
  // It ends on the left side, where a tap would go back
  await drag([{ from: [300, 400], to: [20, 390] }])
  await expect(page.getByText('3 / 20')).toBeVisible()
  await drag([{ from: [80, 400], to: [300, 400] }])
  await expect(page.getByText('2 / 20')).toBeVisible()

  await drag([{ from: [200, 600], to: [170, 300] }])
  expect(await sheet(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
  await expect(page.getByText('2 / 20')).toBeVisible()
  await drag([
    { from: [180, 400], to: [60, 400] },
    { from: [220, 400], to: [340, 400] },
  ])
  await expect(page.getByText('2 / 20')).toBeVisible()
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBeGreaterThan(1.2)
  // Enlarged, a finger moves the page
  await drag([{ from: [300, 400], to: [80, 400] }])
  await expect(page.getByText('2 / 20')).toBeVisible()
})

test('notes come first, also where there is no chart', async ({ page }) => {
  await openAs(page, SERVICE, LIVE)
  await expect(sheet(page)).toContainText('La piesă')
  const lines = (await sheet(page).innerText()).split('\n').map((l) => l.trim()).filter(Boolean)
  const at = (text: string) => lines.findIndex((l) => l.includes(text))
  expect(at('Intru pe G')).toBeGreaterThan(at('La piesă'))
  expect(at('Tobele de la refren')).toBe(at('Intru pe G') + 1)
  expect(at('Fără tobe')).toBeGreaterThan(at('Doar duminica asta'))
  expect(at('Verse 1')).toBeGreaterThan(at('Fără tobe'))

  // Only the notes, and larger
  const size = () => sheet(page).getByText('Fără tobe').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const before = await size()
  await chooseLevel(page, 'Notițe')
  await expect(sheet(page)).not.toContainText('Verse 1')
  expect(await size()).toBeGreaterThan(before * 1.2)
  await chooseLevel(page, 'Acorduri')

  await next(page).click()
  await next(page).click()
  await expect(title(page)).toHaveText('Har')
  await expect(sheet(page)).toContainText(/Doar pian și voce[\s\S]*Fără acorduri încă/)
})

test('a moment is a step of its own, with what comes after it', async ({ page }) => {
  await openAs(page, SERVICE, LIVE)
  await expect(page.getByText('1 / 3')).toBeVisible()
  await expect(stage(page)).toContainText('Apoi: țin D, fără pauză → Predică (35 min)')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Predică')
  await expect(page.getByText('35 min', { exact: true }).locator('visible=true')).toBeVisible()
  await expect(sheet(page)).toContainText('Rămân la pian, încet')
  const ahead = sheet(page).getByRole('group', { name: 'Urmează' })
  await expect(ahead).toContainText('Har')
  await expect(ahead).toContainText('G')
  await expect(ahead).toContainText('80 BPM')
  // Said to a screen reader too
  await expect(stage(page).getByRole('status')).toHaveText('Pasul 2 din 4: Predică, 35 min')
  await page.keyboard.press('PageDown')
  await expect(stage(page).getByRole('status')).toHaveText('Piesa 2 din 3: Har, tonalitatea G')
  await expect(page.getByText('Apoi: Lampa').locator('visible=true')).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect(page.getByText('3 / 3')).toBeVisible()
  await expect(page.getByText(/^Apoi/).locator('visible=true')).toHaveCount(0)
  await expect(page.getByText('nu se vede')).toHaveCount(0)
})

test('the steps beside the one on screen cannot be reached', async ({ page }) => {
  await openAs(page, SERVICE, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await expect(page.locator('h1')).toHaveCount(2)
  await expect(title(page)).toHaveCount(1)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement!.checkVisibility({ visibilityProperty: true }))).toBe(true)
  }
})

test('transposing changes this row, and the chords agree with the key', async ({ page }) => {
  await openAs(page, PROGRAMS, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await press(page, 'Urcă tonalitatea')
  await expect(page.getByTestId('live-key').locator('visible=true')).toHaveText('Eb')
  await expect(sheet(page)).toContainText('Bb')
  await press(page, 'Coboară tonalitatea')
  await press(page, 'Coboară tonalitatea')
  await expect(page.getByTestId('live-key').locator('visible=true')).toHaveText('Db')
  expect((await items(page, 'p1'))[0].transpose).toBe(-1)
  expect((await items(page, 'p2'))[0].transpose).toBe(0)
  expect((await savedSong(page, 's1')).original_key).toBe('D')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listitem').filter({ hasText: 'Oceans' })).toContainText('Db')
})

test('a song without a key is read in letters', async ({ page }) => {
  await openAs(
    page,
    { ...PROGRAMS, 'setlist-prefs-v1': { state: { format: 'nashville' }, version: 0 } },
    '/program?id=p3&view=live'
  )
  await expect(title(page)).toHaveText('Fără ton')
  await expect(sheet(page).getByText('G', { exact: true })).toBeVisible()
  await expect(button(page, 'Urcă tonalitatea')).toHaveCount(0)
  await page.goto(LIVE)
  await expect(sheet(page).getByText('6m', { exact: true })).toBeVisible()
  await withSettings(page, () => button(page, 'Solfegiu').click())
  await expect(sheet(page).getByText(/^Si ?m$/i)).toBeVisible()
})

test('the click is seen, heard only if asked, and stops with the song', async ({ page }) => {
  await listen(page)
  await hear(page)
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  const click = button(page, 'Click')
  const beats = page.getByTestId('live-beats')
  const played = () => page.evaluate(() => (window as unknown as { clickTimes: number[] }).clickTimes)
  const sound = () => withSettings(page, () => page.getByRole('switch', { name: 'Sunet la click' }).click())
  await expect(click).toBeVisible()
  await click.click()
  // The first beats, on a page that has made no sound yet
  expect(await loudest(page, 2200)).toBe(0)
  await expect(beats).toBeVisible()
  expect(await playedBpm(page)).toBeCloseTo(60, -1)
  // Opening the settings or changing the text must not start it again
  await press(page, 'A+ Text mai mare')
  await sound()
  await expect(click).toHaveAttribute('aria-pressed', 'true')
  expect(await loudest(page, 2200)).toBeGreaterThan(0.2)
  const times = await played()
  expect(times.length).toBeGreaterThan(4)
  for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeCloseTo(1, 1)

  await page.keyboard.press('PageDown')
  await expect(page.getByText('2 / 20')).toBeVisible()
  await expect(beats).toHaveCount(0)
  await expect(click).toHaveAttribute('aria-pressed', 'false')
  // The song before it is still rendered, and must not have kept it
  const stopped = (await played()).length
  await page.waitForTimeout(1500)
  expect((await played()).length).toBe(stopped)
  // Heard before, then switched off while it stood still
  await sound()
  await page.evaluate(() => ((window as unknown as { heard: { peak: number } }).heard.peak = 0))
  await click.click()
  expect(await loudest(page, 1500)).toBe(0)
})

test('a song without a tempo and a moment have no click', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p3&view=live')
  await expect(button(page, /^Click/)).toHaveAttribute('aria-disabled', 'true')
  await button(page, /^Click/).click({ force: true })
  await expect(page.getByTestId('live-beats')).toHaveCount(0)
  await page.goto(LIVE)
  await expect(button(page, 'Click')).toHaveAttribute('aria-disabled', 'false')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Predică')
  await expect(button(page, 'Click: doar la piese')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'Click: doar la piese').click({ force: true })
  await expect(page.getByTestId('live-beats')).toHaveCount(0)
})

test('the sheet scrolls by itself and stops at the end and with the song', async ({ page }) => {
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=live')
  await expect(page.getByText('1 / 20')).toBeVisible()
  await chooseLevel(page, 'Foaie completă')
  const scroll = button(page, 'Derulare automată')
  const top = () => sheet(page).evaluate((el) => el.scrollTop)
  await scroll.click()
  await expect.poll(top).toBeGreaterThan(20)
  await page.keyboard.press('PageDown')
  await expect(page.getByText('2 / 20')).toBeVisible()
  await page.waitForTimeout(300)
  expect(await top()).toBe(0)
  await expect(scroll).toHaveAttribute('aria-pressed', 'false')
  await scroll.click()
  await expect.poll(top).toBeGreaterThan(5)
  await sheet(page).evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(scroll).toHaveAttribute('aria-pressed', 'false')
})

test('another window can move, take out, empty and delete while Live is open', async ({ page }) => {
  await openAs(page, SERVICE, LIVE)
  await expect(title(page)).toHaveText('Oceans')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Har')
  await elsewhere(page, 'programs[0].items.reverse()')
  await expect(page.getByText('2 / 3')).toBeVisible()
  await expect(title(page)).toHaveText('Har')
  await page.keyboard.press('PageDown')
  await expect(title(page)).toHaveText('Predică')
  await elsewhere(page, `programs[0].items = programs[0].items.filter((i) => i.id !== 'b')`)
  await expect(title(page)).toHaveText('Oceans')
  await page.reload()
  await expect(title(page)).toHaveText('Oceans')
  // The board opened in the other window does not change what is seen here, not even after a reload
  await elsewhere(page, `programs[0].lastView = 'tabla'`)
  await page.waitForTimeout(300)
  await expect(title(page)).toHaveText('Oceans')
  await page.reload()
  await expect(title(page)).toHaveText('Oceans')

  await elsewhere(page, 'programs[0].items = []')
  await expect(page.getByText('Programul nu mai are piese')).toBeVisible()
  await page.keyboard.press('PageDown')
  await elsewhere(page, 'programs = []')
  await expect(page.getByText('Programul nu mai există')).toBeVisible()
})

test('opened from Tablă, Live is the one that follows the board', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(page.getByTestId('live-title')).toBeVisible()
  await button(page, 'Ieși din Live').click()
  await page.goto('/acasa')
  await page.getByRole('link', { name: 'Live' }).first().click()
  await expect(page.getByTestId('live-title')).toBeVisible()
  // The thread is chosen again, so its own Live comes back
  await page.goto('/program?id=p1&view=fir')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(stage(page)).toBeVisible()
})

for (const [width, height] of [[390, 844], [844, 390], [1024, 768], [1280, 800]]) {
  test(`nothing leaves the screen at ${width}x${height}, at the largest text`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const wide = 'F#m7(b5)/C#  G#m7  C#7(b9)  F#maj7/A#  Bbsus4  E/G#  A(add9)  B7sus4'
    const data = {
      ...SERVICE,
      ...dataWith({
        s1: {
          title: 'Un titlu foarte lung de cântare care nu încape pe un singur rând',
          notes: 'Intru singur, încet, apoi tobele de la al doilea refren',
          chart: `[Instrumental]\n${wide}\n\n[Verse 1]\n[F#m7(b5)/C#]Neîntrerupta [G#m7]rugăciune`,
        },
      }),
      'setlist-programs-v1': SERVICE['setlist-programs-v1'],
      'setlist-prefs-v1': { state: { liveFontScale: 2 }, version: 0 },
    }
    await openAs(page, data, LIVE)
    await expect(title(page)).toBeVisible()
    const outside = () =>
      page.evaluate(() => {
        const root = document.querySelector('[data-testid=live]')!
        const seen = [...root.querySelectorAll<HTMLElement>('*')].filter(
          (el) => !el.closest('.sr-only') && el.checkVisibility({ visibilityProperty: true })
        )
        const wrong = seen
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1)
          })
          .map((el) => `${el.tagName} ${el.textContent!.slice(0, 30)}`)
        const cut = seen
          .filter((el) => el.matches('[data-sheet]') && el.scrollWidth > el.clientWidth)
          .map(() => 'the sheet scrolls sideways')
        const small = seen
          .filter((el) => el.matches('button'))
          .filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44 || el.getBoundingClientRect().bottom > innerHeight)
          .map((el) => `button ${el.textContent} ${el.offsetWidth}x${el.offsetHeight}`)
        const below = seen
          .filter((el) => el.matches('header, [data-after]'))
          .filter((el) => el.scrollHeight > el.clientHeight + 1 || el.getBoundingClientRect().bottom > innerHeight)
          .map((el) => `cut at the bottom: ${el.textContent!.slice(0, 30)}`)
        return [...wrong, ...cut, ...small, ...below]
      })
    for (const level of ['Acorduri', 'Foaie completă', 'Notițe']) {
      await chooseLevel(page, level)
      expect(await outside(), level).toEqual([])
    }
    await button(page, 'Setări').click()
    expect(await outside(), 'settings').toEqual([])
    await page.keyboard.press('Escape')
    await expect(button(page, 'Luminos')).toHaveCount(0)
    await expect(title(page)).toBeVisible()
    await page.keyboard.press('PageDown')
    await expect(title(page)).toHaveText('Predică')
    expect(await outside(), 'moment').toEqual([])
  })
}
