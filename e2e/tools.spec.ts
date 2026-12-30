import { expect, test } from '@playwright/test'
import { openAs, PROGRAMS } from './support'

test('a metronome attached to a program is found in Fir, and can be taken off', async ({ page }) => {
  await openAs(page, PROGRAMS, '/instrumente')
  await page.getByRole('slider', { name: 'Tempo' }).fill('84')
  await page.getByRole('button', { name: '6/8', exact: true }).click()
  await page.getByRole('button', { name: 'Atașează la un program' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /3 ianuarie/ }).click()
  await page.goto('/program?id=p1&view=fir')
  await expect(page.getByRole('button', { name: 'Metronomul programului, 84 BPM, 6/8' })).toBeVisible()
  await page.getByRole('button', { name: 'Scoate metronomul din program' }).click()
  await expect(page.getByRole('button', { name: /^Metronomul programului/ })).toHaveCount(0)
})

test('the piano names what is chosen and what is pressed', async ({ page }) => {
  await openAs(page, PROGRAMS, '/instrumente')
  const piano = page.getByRole('region', { name: 'Pian' })
  await piano.getByRole('button', { name: 'D, Re', exact: true }).click()
  await piano.getByRole('button', { name: 'm7', exact: true }).click()
  await expect(piano.getByText('Dm7', { exact: true })).toBeVisible()
  await piano.getByRole('button', { name: 'Gamă', exact: true }).click()
  await piano.getByRole('button', { name: 'Dorian' }).click()
  await expect(piano.getByText('D dorian')).toBeVisible()
  await piano.getByRole('button', { name: 'Ce acord e?' }).click()
  for (const key of ['C3', 'E3', 'G3']) await piano.getByRole('button', { name: key, exact: true }).press('Enter')
  await expect(piano.getByText('C', { exact: true }).first()).toBeVisible()
})
