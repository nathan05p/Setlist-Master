import { expect, test, type Page } from '@playwright/test'
import { openAs, PROGRAMS } from './support'

const DISABLED = 'Importul din Planning Center merge deocamdată doar din versiunea pornită pe calculatorul tău.'
const SAVED = {
  state: {
    appId: 'id-de-test',
    appSecret: 'secret-de-test',
    serverConnected: true,
    orgName: 'Biserica',
    serviceTypes: [],
    plans: [{ id: 'pl1', serviceTypeId: 'st1', serviceTypeName: 'Duminică', title: 'Serviciu', dates: '3 ianuarie' }],
    currentPlanId: 'pl1',
    currentPlanItems: [],
  },
  version: 0,
}

/** As the published version answers */
const published = (page: Page) =>
  page.route('**/api/pco*', (route) =>
    route.request().url().includes('action=status')
      ? route.fulfill({ json: { configured: false, source: 'disabled' } })
      : route.fulfill({ status: 403, json: { source: 'disabled', error: DISABLED } })
  )

for (const [who, storage] of [
  ['someone new', {}],
  ['someone who had connected', { 'setlist-master-pco-storage': SAVED }],
] as const) {
  test(`the published version says where the import works, for ${who}`, async ({ page }) => {
    await published(page)
    await openAs(page, { ...PROGRAMS, ...storage }, '/acasa')
    await page.getByRole('button', { name: 'Adaugă program' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Din Planning Center' }).click()
    const planning = page.getByRole('dialog', { name: 'Integrare Planning Center Services' })
    await expect(planning.getByRole('status')).toHaveText(DISABLED)
    await expect(planning.getByRole('textbox')).toHaveCount(0)
    await expect(planning.getByRole('button', { name: 'Conectează' })).toHaveCount(0)
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('setlist-master-pco-storage') ?? '{}').state)
    if ('setlist-master-pco-storage' in storage) expect(kept).toEqual(SAVED.state)
  })
}

test('the chord window says the same instead of finding no song', async ({ page }) => {
  await published(page)
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  await page.getByRole('button', { name: 'Editează acordurile' }).click()
  const studio = page.getByRole('dialog', { name: 'Pune acorduri pe versuri' })
  await studio.getByRole('button', { name: 'Extrage din PCO' }).click()
  await expect(studio.getByText(DISABLED)).toBeVisible()
  await expect(studio.getByText('Nicio piesă găsită')).toHaveCount(0)
})
