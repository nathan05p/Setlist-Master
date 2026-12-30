import { expect, test, type Page } from '@playwright/test'
import { LONG_PROGRAM, OLD_USER, PROGRAMS, openAs } from './support'

interface Saved {
  id: string
  type: string
  x: number
  y: number
  sheet?: { width: number }
  programItemId?: string
  content: { text?: string }
}

/** What is saved for a board */
const saved = (page: Page, board: string): Promise<Saved[]> =>
  page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem('setlist-canvas-v3') ?? '{"state":{"layers":[]}}').state.layers.filter(
        (l: { song_id: string }) => l.song_id === id
      ),
    board
  )
const isOnPages = async (page: Page, board: string) => {
  const layers = await saved(page, board)
  return layers.length > 0 && layers.every((l) => l.sheet)
}
const view = (page: Page, name: 'Liber' | 'A4') =>
  page.getByRole('group', { name: 'Cum se vede tabla' }).getByRole('button', { name })

const placeOnPages = async (page: Page) => {
  await page.getByRole('radio', { name: 'A4' }).check()
  await page.getByRole('button', { name: 'Așază pe tablă' }).click()
  await expect(view(page, 'A4')).toHaveAttribute('aria-pressed', 'true')
}

test('a board turns into A4 pages and back, and nothing is lost', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=intrare')
  await page.getByRole('radio', { name: 'Orizontal' }).check()
  await page.getByRole('button', { name: 'Așază pe tablă' }).click()
  await expect(view(page, 'Liber')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await saved(page, 'p1')).length).toBeGreaterThan(5)
  const free = await saved(page, 'p1')

  await view(page, 'A4').click()
  await expect.poll(() => isOnPages(page, 'p1')).toBe(true)
  const titles = (await saved(page, 'p1')).filter((l) => /-title$/.test(l.id))
  expect(titles[1].x).toBe(titles[0].x)
  expect(titles[1].y - titles[0].y).toBeGreaterThan(1000)

  await page.reload()
  await expect(view(page, 'A4')).toHaveAttribute('aria-pressed', 'true')
  await view(page, 'Liber').click()
  await expect.poll(() => saved(page, 'p1')).toEqual(free)
  await page.keyboard.press('Control+z')
  await expect(view(page, 'A4')).toHaveAttribute('aria-pressed', 'true')
})

test('a song placed while on pages gets a page of its own', async ({ page }) => {
  const user = structuredClone(OLD_USER)
  user['setlist-board-order-v1'].state.byBoard.b1.position = { x: 24, y: 330 }
  await openAs(page, user, '/program?id=b1&view=tabla')
  await view(page, 'A4').click()
  await expect(page.getByText('Tabla e goală.')).toBeVisible()
  await page.getByRole('button', { name: 'Plasează pe tablă Oceans' }).click()
  await view(page, 'A4').click()
  await expect.poll(() => isOnPages(page, 'b1')).toBe(true)
  await page.getByRole('button', { name: 'Plasează pe tablă Cât de Mare Ești' }).click()
  await expect.poll(async () => (await saved(page, 'b1')).some((l) => /Cât de Mare/.test(l.content.text ?? ''))).toBe(true)
  await expect.poll(() => isOnPages(page, 'b1')).toBe(true)
  const placed = (await saved(page, 'b1')).find((l) => /Cât de Mare/.test(l.content.text ?? ''))!
  expect(placed.y).toBeGreaterThan(1200)
})

test('pages follow the order of Fir', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=intrare')
  await placeOnPages(page)
  await page.getByRole('link', { name: 'Fir', exact: true }).click()
  await page.getByRole('button', { name: 'Opțiuni pentru Har' }).click()
  await page.getByRole('menuitem', { name: 'Mută mai sus' }).click()
  await page.getByRole('link', { name: 'Tablă', exact: true }).click()
  await expect
    .poll(async () => {
      const titles = (await saved(page, 'p1')).filter((l) => /-title$/.test(l.id)).sort((a, b) => a.y - b.y)
      return titles.map((l) => l.content.text!.slice(0, 7))
    })
    .toEqual(['01  Har', '02  Oce'])
})

test('the PDF has the same pages as the board', async ({ page, isMobile }) => {
  test.skip(isMobile || (page.viewportSize()?.width ?? 0) < 640, 'the button is in the menu on a phone')
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=intrare')
  await placeOnPages(page)
  await page.getByRole('button', { name: 'Export PDF' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio', { name: /Foile de pe tablă/ })).toBeChecked()
  await dialog.getByRole('button', { name: 'Creează PDF-ul' }).click()
  await expect(dialog.getByText('40 pagini A4')).toBeVisible({ timeout: 60_000 })
})

test('the pointer of the board is dark on paper and changes with the tool', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
  const pointer = () =>
    page
      .locator('canvas')
      .first()
      .evaluate((canvas) => decodeURIComponent(getComputedStyle(canvas).cursor))
  await expect.poll(pointer).toMatch(/fill="#1F1F1D".*default$/)
  await page.keyboard.press('h')
  await expect.poll(pointer).toMatch(/stroke="#1F1F1D".*grab$/)
})
