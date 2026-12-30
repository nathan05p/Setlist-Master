import { expect, test, type Page } from '@playwright/test'
import { PROGRAMS, openAs } from './support'

const ENTRANCE = '/program?id=p1&view=intrare'

/** Where the cards of the songs stand, in the order of the program */
const cards = (page: Page) =>
  page.evaluate(() => {
    const read = (key: string) => JSON.parse(localStorage.getItem(key)!).state
    const program = read('setlist-programs-v1').programs.find((p: { id: string }) => p.id === 'p1')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const layers = Object.keys(localStorage).flatMap((k) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (JSON.parse(localStorage.getItem(k)!).state?.layers ?? []) as any[]
      } catch {
        return []
      }
    })
    return program.items
      .filter((i: { kind: string }) => i.kind === 'song')
      .map((i: { id: string }) => {
        const frame = layers.find((l) => l.song_id === 'p1' && l.programItemId === i.id && l.content.isSongCard)
        return frame ? { x: frame.x, y: frame.y } : null
      })
  })

test('from the entrance the songs go on the board in order, and can be turned around', async ({ page }) => {
  await openAs(page, PROGRAMS, ENTRANCE)
  await page.getByRole('radio', { name: 'Vertical' }).check()
  await page.getByRole('button', { name: 'Așază pe tablă' }).click()
  await expect(page).toHaveURL(/view=tabla/)
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect.poll(async () => (await cards(page)).every(Boolean)).toBe(true)
  const down = await cards(page)
  expect(down[1].x).toBe(down[0].x)
  expect(down[1].y).toBeGreaterThan(down[0].y)

  await page.goBack()
  await expect(page.getByRole('radio', { name: 'Vertical' })).toBeChecked()
  await expect(page.getByRole('link', { name: 'Deschide Tabla' })).toBeVisible()
  await page.getByRole('radio', { name: 'Orizontal' }).check()
  await page.getByRole('button', { name: 'Rearanjează' }).click()
  await expect(page).toHaveURL(/view=tabla/)
  await expect.poll(async () => (await cards(page))[1].y).toBe(down[0].y)
  expect((await cards(page))[1].x).toBeGreaterThan(down[0].x)

  await page.getByRole('button', { name: 'Anulează', exact: true }).click()
  await expect.poll(() => cards(page)).toEqual(down)
})

test('Fir offers the board while it has songs that are not there', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('button', { name: /^(Pune pe|Pe) tablă$/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Cum vrei programul pe tablă?' })
  await dialog.getByRole('button', { name: 'Așază pe tablă' }).click()
  await expect(page).toHaveURL(/view=tabla/)
  await expect.poll(async () => (await cards(page)).every(Boolean)).toBe(true)
  await page.getByRole('link', { name: 'Fir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Piesă', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Pune pe|Pe) tablă$/ })).toHaveCount(0)
})

test('a program without songs starts with Fir', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await page.getByRole('button', { name: 'Program nou' }).click()
  await page.getByLabel('Numele programului').fill('Primul')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByRole('heading', { name: 'Începe cu Firul' })).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
})
