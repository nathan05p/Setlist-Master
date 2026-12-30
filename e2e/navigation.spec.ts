import { expect, test } from '@playwright/test'
import { OLD_USER, openAs } from './support'

test('every place has an address and Back works', async ({ page }) => {
  await openAs(page, OLD_USER, '/')
  await expect(page).toHaveURL(/\/acasa$/)
  await page.getByRole('link', { name: 'Duminică, 3 aug' }).click()
  await expect(page).toHaveURL('/program?id=sl1&view=intrare')
  await page.getByRole('link', { name: 'Acasă' }).click()
  await page.getByRole('link', { name: 'Piese' }).click()
  await expect(page).toHaveURL(/\/piese$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/acasa$/)
})

for (const [from, to] of [
  ['/setlists', '/acasa'],
  ['/songs', '/piese'],
  ['/settings', '/mai-multe?sectiune=setari'],
])
  test(`${from} goes to ${to}`, async ({ page }) => {
    await openAs(page, OLD_USER, from)
    await expect(page).toHaveURL(to)
  })

test('the menu has its places and no Mesaje', async ({ page, viewport }) => {
  await openAs(page, OLD_USER, '/acasa')
  // On a large screen the cards of Acasă are the menu, and the other screens lead back to them
  const isWide = viewport!.width >= 768
  const menu = page.getByRole('navigation', { name: 'Meniu principal' }).getByRole('link')
  const cards = page.getByRole('navigation', { name: 'Deschide' })
  if (isWide) {
    await expect(menu).toHaveCount(0)
    for (const [name, url] of [['Piese', '/piese'], ['Acorduri', '/acorduri'], ['Hartă', '/harta'], ['Instrumente', '/instrumente'], ['Mai multe', '/mai-multe']]) {
      await cards.getByRole('link', { name: new RegExp(`^${name}`) }).click()
      await expect(page).toHaveURL(url)
      await expect(menu).toHaveText(['Acasă'])
      await menu.click()
      await expect(page).toHaveURL('/acasa')
    }
  } else await expect(menu).toHaveText(['Acasă', 'Piese', 'Acorduri', 'Hartă', 'Mai multe'])
  await page.goto('/mai-multe')
  await page.getByRole('main').getByRole('link', { name: /^Instrumente/ }).click()
  await expect(page).toHaveURL('/instrumente')
  await expect(page.getByText('Mesaje')).toHaveCount(0)
})

test('the click generator opens outside the board', async ({ page }) => {
  await openAs(page, OLD_USER, '/mai-multe?sectiune=click')
  await expect(page.getByRole('dialog', { name: /click/i })).toBeVisible()
  await page.getByRole('button', { name: 'Închide generatorul de click' }).click()
  await expect(page).toHaveURL('/mai-multe')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a visitor without a session gets the landing page', async ({ page }) => {
  await page.goto('/acasa')
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('signing in leads from the landing page to Acasă, signing out leads back', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Creează cont', exact: true }).click()
  await page.getByRole('button', { name: 'Continuă ca invitat' }).click()
  await expect(page).toHaveURL('/acasa')
  await page.getByRole('link', { name: 'Mai multe' }).click()
  await page.getByRole('button', { name: 'Deconectare' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Live opens from its address, survives a reload and returns to the last view', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=sl1&view=live')
  const leave = page.getByRole('button', { name: 'Ieși din Live' })
  await expect(leave).toBeVisible()
  await expect(page.getByText('Oceans').first()).toBeVisible()
  await page.reload()
  await expect(leave).toBeVisible()
  await leave.click()
  await expect(page).toHaveURL('/program?id=sl1&view=fir')
  await expect(page.getByRole('heading', { level: 1, name: 'Duminică, 3 aug' })).toBeVisible()
})

test('after Live, Back goes where the program was opened from', async ({ page }) => {
  await openAs(page, OLD_USER, '/acasa')
  await page.getByRole('link', { name: 'Duminică, 3 aug' }).click()
  await expect(page).toHaveURL('/program?id=sl1&view=intrare')
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(page).toHaveURL('/program?id=sl1&view=live')
  // The address changes a moment before Live is there to hear the key
  await expect(page.getByRole('button', { name: 'Ieși din Live' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: 'Live' })).toBeVisible()
  await expect(page).toHaveURL('/program?id=sl1&view=intrare')
  await page.goBack()
  await expect(page).toHaveURL('/acasa')
})

test('the address decides which program is open, not the last session', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=sl1')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duminică, 3 aug')
  await page.goto('/program?id=b1&view=tabla')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Repetiție joi')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Repetiție joi')
})

for (const [path, message] of [
  ['/program', 'Niciun program ales'],
  ['/program?id=nu-exista', 'Programul nu mai există'],
  ['/program?id=nu-exista&view=live', 'Programul nu mai există'],
])
  test(`${path} says so and leads to Acasă`, async ({ page }) => {
    await openAs(page, OLD_USER, path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(message)
    await page.getByRole('link', { name: 'Acasă' }).click()
    await expect(page).toHaveURL('/acasa')
  })

test('a song has an address, and a missing one says so', async ({ page }) => {
  await openAs(page, OLD_USER, '/piesa?id=s2')
  await expect(page.getByRole('heading', { name: 'Mărețul Har' })).toBeVisible()
  await page.goto('/piesa?id=nu-exista')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Piesa nu mai există')
})

test('the song sheet opens from the row menu on the board', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=b1&view=tabla')
  await page.getByRole('button', { name: 'Opțiuni pentru Cât de Mare Ești' }).click()
  await page.getByRole('menuitem', { name: 'Vezi foaia' }).click()
  await expect(page.getByLabel('Versurile piesei')).toHaveValue(/Stele multe s-au aprins/)
})

test('a new program opens, and Acasă shows it as the last one opened', async ({ page }) => {
  await openAs(page, OLD_USER, '/acasa')
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByLabel('Numele programului').fill('Vineri seara')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page).toHaveURL(/\/program\?id=.+&view=intrare$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vineri seara')
  await page.getByRole('link', { name: 'Acasă' }).click()
  const last = page.getByRole('region', { name: 'Ultimul program deschis' })
  await expect(last).toContainText('Vineri seara')
  await expect(last).toContainText('Nicio piesă încă')
})

test('a song opens the program it belongs to', async ({ page }) => {
  await openAs(page, OLD_USER, '/piese')
  await page.getByRole('link', { name: /Cât de Mare Ești/ }).click()
  await page.getByRole('region', { name: 'Folosită în' }).getByRole('link').first().click()
  await expect(page).toHaveURL('/program?id=sl2&view=intrare')
})

test('a program is entered by choosing Fir or Tablă, and Back returns to the choice', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=sl1&view=intrare')
  const ways = page.getByRole('navigation', { name: 'Vederea programului' })
  await expect(ways.getByRole('link')).toHaveCount(2)
  await ways.getByRole('link', { name: /^Tablă/ }).click()
  await expect(page).toHaveURL('/program?id=sl1&view=tabla')
  await expect(page.locator('canvas').first()).toBeVisible()
  // Between the two views there is no step back, only out of them
  await ways.getByRole('link', { name: 'Fir', exact: true }).click()
  await expect(page).toHaveURL('/program?id=sl1&view=fir')
  await page.goBack()
  await expect(page).toHaveURL('/program?id=sl1&view=intrare')
  await expect(ways.getByRole('link', { name: /^Fir.*aici ai rămas/ })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 700 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
