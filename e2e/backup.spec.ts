import { readFile } from 'fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { LIBRARY, OLD_USER, openAs, PROGRAMS } from './support'

const SETTINGS = '/mai-multe?sectiune=setari'
const PROGRAMS_KEY = 'setlist-programs-v1'
const NOTED = {
  ...PROGRAMS,
  [PROGRAMS_KEY]: {
    state: {
      programs: PROGRAMS[PROGRAMS_KEY].state.programs.map((p) => {
        const program = p as { id: string; items: { id: string }[] }
        return program.id !== 'p1'
          ? program
          : { ...program, items: program.items.map((i) => (i.id === 'p1-1' ? { ...i, note: 'Încet la început' } : i)) }
      }),
    },
    version: 0,
  },
  'setlist-master-pco-storage': { state: { appSecret: 'cheie-de-test' }, version: 0 },
}

const stored = (page: Page) => page.evaluate(() => ({ ...localStorage }))
const restoreButton = (page: Page) => page.getByRole('button', { name: 'Restaurează dintr-un fișier' })
const question = (page: Page) => page.getByRole('dialog')

async function download(page: Page, press: () => Promise<void>) {
  const waiting = page.waitForEvent('download')
  await press()
  const file = await waiting
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') }
}

async function choose(page: Page, text: string, name = 'copie.json') {
  const waiting = page.waitForEvent('filechooser')
  await restoreButton(page).click()
  await (await waiting).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
}

test('a deleted program comes back from the copy, with its notes', async ({ page }) => {
  await openAs(page, NOTED, SETTINGS)
  await expect(page.getByText('Pe acest dispozitiv: 4 programe și 3 piese.')).toBeVisible()
  const copy = await download(page, () => page.getByRole('button', { name: 'Descarcă o copie' }).click())
  expect(copy.name).toMatch(/^setlistmaster-\d{4}-\d\d-\d\d\.json$/)
  expect(copy.text).not.toMatch(/cheie-de-test|ana@example/)

  await page.goto('/acasa')
  await page.getByRole('button', { name: 'Șterge Duminică, 3 ianuarie' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page.getByRole('heading', { name: 'Duminică, 3 ianuarie' })).toHaveCount(0)

  await page.goto(SETTINGS)
  await choose(page, copy.text)
  await expect(question(page)).toContainText('Înlocuiești cele 3 programe de pe acest dispozitiv cu cele 4 din fișier?')
  const current = await download(page, () =>
    question(page).getByRole('button', { name: 'Descarcă o copie' }).click()
  )
  expect(JSON.parse(JSON.parse(current.text).data[PROGRAMS_KEY]).state.programs).toHaveLength(3)
  await question(page).getByRole('button', { name: 'Înlocuiește' }).click()
  await expect(page.getByText('Datele din copie sunt acum pe acest dispozitiv.')).toBeVisible()
  await expect(page.getByText('Pe acest dispozitiv: 4 programe și 3 piese.')).toBeVisible()

  await page.goto('/program?id=p1&view=fir')
  await expect(page.getByText('Încet la început').first()).toBeVisible()
  expect((await stored(page))['setlist-master-pco-storage']).toContain('cheie-de-test')
})

test('the screen for data that cannot be opened is no dead end', async ({ page }) => {
  await openAs(page, { 'setlist-library-storage-v2': '{rupt' }, '/acasa')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Datele tale nu au fost modificate')
  await choose(page, '{"app":"altceva"}')
  await expect(page.getByText('Fișierul nu este o copie făcută cu SetlistMaster.')).toBeInViewport({ ratio: 1 })
  const data = Object.fromEntries(
    Object.entries(PROGRAMS).map(([key, value]) => [key, JSON.stringify(value)])
  )
  await choose(page, JSON.stringify({ app: 'setlistmaster', version: 1, exportedAt: '', data }))
  await expect(question(page)).toContainText(
    'Înlocuiești datele de pe acest dispozitiv cu cele 4 programe din fișier?'
  )
  const rescued = await download(page, () =>
    question(page).getByRole('button', { name: 'Descarcă o copie' }).click()
  )
  expect(JSON.parse(rescued.text).data['setlist-library-storage-v2']).toBe('{rupt')
  await question(page).getByRole('button', { name: 'Înlocuiește' }).click()
  await expect(page.getByText('Datele din copie sunt acum pe acest dispozitiv.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Duminică, 3 ianuarie' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Duminică, 3 ianuarie' })).toBeVisible()
})

test('old data without room for the migration is refused, and the programs stay', async ({ page }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  await expect(restoreButton(page)).toBeVisible()
  const before = await stored(page)
  const songs = Array.from({ length: 600 }, (_, i) => ({ id: `v${i}`, title: `Veche ${i}`, lyrics: 'x'.repeat(5000) }))
  const old = JSON.stringify({ state: { songs, folders: [], boards: [{ id: 'b1', name: 'Joi' }] }, version: 0 })
  await choose(
    page,
    JSON.stringify({ app: 'setlistmaster', version: 1, exportedAt: '', data: { 'setlist-library-storage-v2': old } })
  )
  await question(page).getByRole('button', { name: 'Înlocuiește' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Datele de dinainte au rămas la loc')
  expect(await stored(page)).toEqual(before)
  await page.goto('/acasa')
  await expect(page.getByRole('heading', { name: 'Duminică, 3 ianuarie' })).toBeVisible()
})

test('a wrong file is refused and nothing changes', async ({ page }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  await expect(restoreButton(page)).toBeVisible()
  const before = await stored(page)
  const alert = page.getByRole('main').getByRole('alert')
  for (const [text, message] of [
    ['{"app":"altceva"}', 'Fișierul nu este o copie făcută cu SetlistMaster.'],
    ['{"app":"setlistmaster","ver', 'Fișierul nu a putut fi citit.'],
    ['{"app":"setlistmaster","version":9,"data":{}}', 'versiune mai nouă'],
    ['{"app":"setlistmaster","version":1,"data":{}}', 'Copia este deteriorată'],
  ]) {
    await choose(page, text)
    await expect(alert).toContainText(message)
    await expect(alert).toContainText('nu s-a schimbat nimic')
    await expect(alert).toBeInViewport({ ratio: 1 })
    await expect(question(page)).toHaveCount(0)
  }
  expect(await stored(page)).toEqual(before)
})

test('giving up changes nothing and leads back to the button', async ({ page }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  const copy = await download(page, () => page.getByRole('button', { name: 'Descarcă o copie' }).click())
  const before = await stored(page)
  await choose(page, copy.text)
  await expect(question(page).getByRole('button', { name: 'Renunță' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(restoreButton(page)).toBeFocused()
  expect(await stored(page)).toEqual(before)
})

test('a copy made before programs existed becomes programs', async ({ page }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  const data = Object.fromEntries(Object.entries(OLD_USER).map(([key, value]) => [key, JSON.stringify(value)]))
  await choose(page, JSON.stringify({ app: 'setlistmaster', version: 1, exportedAt: '', data }))
  await expect(question(page)).toContainText('cu cele 3 din fișier?')
  await question(page).getByRole('button', { name: 'Înlocuiește' }).click()
  await expect(page.getByText('Pe acest dispozitiv: 3 programe')).toBeVisible()
  await page.goto('/acasa')
  await expect(page.getByRole('link', { name: 'Repetiție joi' })).toBeVisible()
})

test('another open window does not save its older data over the restored one', async ({ page, context }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  const other = await context.newPage()
  await other.goto('/program?id=p1&view=fir')
  await expect(other.getByRole('heading', { level: 1 })).toContainText('Duminică, 3 ianuarie')

  const programs = [{ ...(PROGRAMS[PROGRAMS_KEY].state.programs[0] as object), title: 'Din copie' }]
  const data = {
    [PROGRAMS_KEY]: JSON.stringify({ state: { programs }, version: 0 }),
    [LIBRARY]: JSON.stringify(PROGRAMS[LIBRARY]),
  }
  await choose(page, JSON.stringify({ app: 'setlistmaster', version: 1, exportedAt: '', data }))
  const loaded = other.waitForEvent('load')
  await question(page).getByRole('button', { name: 'Înlocuiește' }).click()
  await loaded
  await expect(other.getByRole('heading', { level: 1 })).toContainText('Din copie')
  await expect(page.getByText('Pe acest dispozitiv: 1 program și 3 piese.')).toBeVisible()
  const saved = JSON.parse((await stored(page))[PROGRAMS_KEY]).state.programs
  expect(saved.map((p: { title: string }) => p.title)).toEqual(['Din copie'])
})

test('when the space runs out, the message offers a copy with the last changes', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toBeVisible()
  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('plin', 'QuotaExceededError')
      setItem.call(this, name, value)
    }
  }, PROGRAMS_KEY)
  await page.getByRole('button', { name: 'Moment', exact: true }).click()
  await page.getByLabel('Ce urmează în program').fill('Mărturie nesalvată')
  await page.getByRole('dialog').getByRole('button', { name: 'Adaugă', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'nu s-au salvat' })).toBeVisible()
  const copy = await download(page, () => page.getByRole('button', { name: 'Descarcă o copie' }).click())
  expect(copy.text).toContain('Mărturie nesalvată')
})

test('the chord notation chosen in settings is the one on the song sheet', async ({ page }) => {
  await openAs(page, PROGRAMS, SETTINGS)
  await page.getByRole('button', { name: 'Solfegiu' }).click()
  await expect(page.getByText('Exemplu în D: Re · La/Do# · Sim · Sol')).toBeVisible()
  await page.goto('/piesa?id=s1')
  await expect(page.getByText('Sim', { exact: true }).first()).toBeVisible()
  await page.goto(SETTINGS)
  await expect(page.getByRole('button', { name: 'Solfegiu' })).toHaveAttribute('aria-pressed', 'true')
})
