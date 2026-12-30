import { expect, test, type Locator, type Page } from '@playwright/test'
import { openAs, PROGRAMS } from './support'

const state = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.state, key)

async function pull(page: Page, from: Locator, to: Locator) {
  const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!]
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  // The left part of the card, which is on screen also on a phone
  await page.mouse.move(b.x + Math.min(30, b.width / 2), b.y + 20, { steps: 8 })
  await page.mouse.up()
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00'))
  await openAs(page, PROGRAMS, '/harta')
})

test('a wire pulled to another month links the program there, and can be cut', async ({ page }) => {
  await pull(page, page.locator('[data-port="p4"]'), page.getByRole('region', { name: 'Ianuarie 2027' }))
  await page.getByRole('button', { name: /^Leagă aici/ }).click()
  await expect(page.getByRole('region', { name: 'Ianuarie 2027' })).toContainText('3 programe')
  expect((await state(page, 'setlist-map-v1')).links).toEqual([{ from: 'month:2027-01', to: 'p4' }])
  await page.reload()
  await page.getByRole('button', { name: 'Desfă legătura dintre Ianuarie 2027 și Listă veche' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Ianuarie 2027' })).toContainText('2 programe')
})

test('a copy in another month is a program of its own', async ({ page }) => {
  await pull(page, page.locator('[data-port="p4"]'), page.getByRole('region', { name: 'Ianuarie 2027' }))
  await page.getByRole('button', { name: /^Fă o copie aici/ }).click()
  await page.getByRole('textbox', { name: 'Nume' }).fill('Seara')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'Seara' })).toBeVisible()
  const { programs } = await state(page, 'setlist-programs-v1')
  expect(programs).toHaveLength(5)
  expect(programs.find((p: { id: string }) => p.id === 'p4').title).toBe('Listă veche')
})

test('songs are sent to another program from the menu of a card', async ({ page }) => {
  await page.getByRole('button', { name: 'Mai multe pentru Duminică, 3 ianuarie' }).click()
  await page.getByRole('menuitem', { name: 'Trimite piese în…' }).click()
  await page.getByLabel('În programul').selectOption('p2')
  await page.getByRole('checkbox', { name: /Har/ }).click()
  await page.getByRole('button', { name: 'Adaugă 1 piesă' }).click()
  const { programs } = await state(page, 'setlist-programs-v1')
  expect(programs.find((p: { id: string }) => p.id === 'p2').items).toHaveLength(2)
  expect(programs.find((p: { id: string }) => p.id === 'p1').items).toHaveLength(3)
})

test('a dragged card stays where it was left, and a pressed one opens', async ({ page }) => {
  const card = page.getByRole('article', { name: 'Listă veche' })
  const before = (await card.boundingBox())!
  await page.mouse.move(before.x + 20, before.y + 30)
  await page.mouse.down()
  await page.mouse.move(before.x + 60, before.y + 130, { steps: 6 })
  await page.mouse.up()
  await expect(page).toHaveURL('/harta')
  expect((await state(page, 'setlist-map-v1')).places.p4).toBeTruthy()
  await page.reload()
  expect((await card.boundingBox())!.y).toBeGreaterThan(before.y + 60)
  await card.click({ position: { x: 20, y: 30 } })
  await expect(page).toHaveURL(/id=p4&view=fir/)
})
