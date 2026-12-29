import { expect, test, type Page } from '@playwright/test'
import { openAs, PROGRAMS } from './support'

// Text that stays in the code of each library after it is made smaller
const HEAVY = { 'the sound engine': /TONE_SILENCE_LOGGING/, 'the board': /Konva (has|warning|error)/, OpenDAW: /co-inginerul OpenDAW/ }

/** The heavy parts of the app that were downloaded, also ahead of time for the pages linked here */
function watch(page: Page) {
  const bodies: Promise<string>[] = []
  page.on('response', (r) => {
    if (/\.js(\?|$)/.test(r.url())) bodies.push(r.text().catch(() => ''))
  })
  return async () => {
    await page.waitForLoadState('networkidle')
    // What is linked on the page is downloaded only when the browser has nothing better to do
    await page.waitForTimeout(1500)
    const code = await Promise.all(bodies)
    return Object.entries(HEAVY).flatMap(([name, mark]) => (code.some((c) => mark.test(c)) ? [name] : []))
  }
}

// On the dev server nothing is downloaded ahead of time, so there these check less. For the whole
// check: `npm run build`, `npx next start -p 3100`, then `npx playwright test weight`.
test('Acasă, Fir and its Live bring neither the board nor the sound engine', async ({ page }) => {
  const heavy = watch(page)
  await openAs(page, PROGRAMS, '/acasa')
  await expect(page.getByText('Duminică, 3 ianuarie').first()).toBeVisible()
  await page.route('**/api/pco*', (route) => route.fulfill({ json: { configured: false, source: 'disabled' } }))
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByRole('button', { name: 'Din Planning Center' }).click()
  await expect(page.getByRole('dialog', { name: 'Alege un plan din Planning Center' })).toBeVisible()
  expect(await heavy()).toEqual([])

  await page.goto('/program?id=p1&view=fir')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect(page.getByLabel('La piesă')).toBeVisible()
  expect(await heavy()).toEqual([])

  await page.goto('/program?id=p1&view=live')
  await expect(page.getByTestId('live')).toBeVisible()
  await page.keyboard.press('PageDown')
  expect(await heavy()).toEqual([])
})

test('the marks this looks for are really in the code of Tablă', async ({ page }) => {
  const heavy = watch(page)
  await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect.poll(heavy, { timeout: 60_000 }).toEqual(['the sound engine', 'the board'])
})
