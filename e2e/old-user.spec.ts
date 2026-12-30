import { readFile } from 'fs/promises'
import { deflateRawSync } from 'zlib'
import { expect, test, type Page } from '@playwright/test'
import { OLD_USER_FULL, goToBoardLive, enter, openAs } from './support'

/** The texts drawn on the board, left to right and then down. */
const drawnTexts = (page: Page, kind: 'chords' | 'all' = 'all') =>
  page.evaluate((wanted) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stage = (window as any).Konva?.stages[0]
    if (!stage) return []
    const texts: string[] = stage
      .find('Text')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((n: any) => ({ text: n.text() as string, at: n.getAbsolutePosition(stage) }))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .sort((a: any, b: any) => a.at.y - b.at.y || a.at.x - b.at.x)
      .map((t: { text: string }) => t.text)
    return wanted === 'all' ? texts : texts.filter((t) => /^[A-G][#b]?m?(\/[A-G][#b]?)?$/.test(t))
  }, kind)

test('an existing user finds the same order and the same chords', async ({ page }) => {
  await openAs(page, OLD_USER_FULL, '/acasa')
  await expect(page.getByRole('link', { name: 'Duminică, 3 aug' })).toBeVisible()
  await goToBoardLive(page, 'sl1')
  const seen: string[] = []
  for (let i = 0; i < 3; i++) {
    seen.push(await page.getByTestId('live-title').innerText())
    await page.keyboard.press('ArrowRight')
  }
  expect(seen).toEqual(['Har', 'Oceans', 'Doar pe tablă'])
  // As the version before programs drew them
  await expect
    .poll(() => drawnTexts(page, 'chords'))
    .toEqual(['D', 'A', 'G', 'F', 'Bb', 'C', 'Am'])
  const keys = await page.evaluate(() =>
    ['setlist-library-storage-v2', 'setlist-board-order-v1'].map((k) => localStorage.getItem(k))
  )
  expect(keys).toEqual([
    JSON.stringify(OLD_USER_FULL['setlist-library-storage-v2']),
    JSON.stringify(OLD_USER_FULL['setlist-board-order-v1']),
  ])
})

test('the same title with other chords keeps them, and a transposed song stays transposed', async ({
  page,
}) => {
  await openAs(page, OLD_USER_FULL, '/acasa')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await goToBoardLive(page, 'b1')
  await expect(page.getByTestId('live-title')).toHaveText('Oceans')
  await expect.poll(() => drawnTexts(page, 'chords')).toEqual(['Em', 'C', 'B', 'F#/A#'])
  await page.goto('/piese')
  const songs = page.getByRole('link', { name: /^Oceans/ })
  await expect(songs).toHaveCount(2)
  const charts: string[] = []
  for (const song of [songs.first(), songs.last()]) {
    await song.click()
    await page.getByRole('button', { name: 'Scrie', exact: true }).click()
    charts.push(await page.getByLabel('Foaia piesei').inputValue())
    await page.goto('/piese')
  }
  expect(charts.sort()).toEqual([
    expect.stringContaining('[D]Pașii mei pe [A]mal'),
    expect.stringContaining('[Em]Altă cale [C]spre izvor'),
  ])
})

test('a setlist that never had a board keeps its songs and chords in Live', async ({ page }) => {
  await openAs(page, OLD_USER_FULL, '/acasa')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await goToBoardLive(page, 'sl2')
  await expect(page.getByTestId('live-title')).toHaveText('Cât de Mare Ești')
  await expect.poll(() => drawnTexts(page, 'chords')).toEqual(['B', 'F#/A#', 'D', 'A', 'G'])
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('live-title')).toHaveText('Oceans')
})

test('a failed migration says so and changes nothing', async ({ page }) => {
  await openAs(page, { 'setlist-library-storage-v2': '{rupt' }, '/acasa')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Datele tale nu au fost modificate')
  const before = await page.evaluate(() => ({ ...localStorage }))
  await page.reload()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Datele tale nu au fost modificate')
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(before)
  expect(before['setlist-library-storage-v2']).toBe('{rupt')
  expect(before).not.toHaveProperty('setlist-programs-v1')
})

test('after a failed migration the data can be downloaded, without account or keys', async ({
  page,
}) => {
  await openAs(
    page,
    {
      'setlist-library-storage-v2': '{rupt',
      'setlist-canvas-v3': OLD_USER_FULL['setlist-canvas-v3'],
      'setlist-master-pco-storage': { state: { appSecret: 'cheie-de-test' }, version: 0 },
    },
    '/acasa'
  )
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descarcă o copie' }).click()
  const text = await readFile(await (await waiting).path(), 'utf8')
  const saved = JSON.parse(text).data
  expect(saved['setlist-library-storage-v2']).toBe('{rupt')
  expect(JSON.parse(saved['setlist-canvas-v3'])).toEqual(OLD_USER_FULL['setlist-canvas-v3'])
  expect(Object.keys(saved)).not.toContain('setlist-auth-store-v1')
  expect(text).not.toMatch(/cheie-de-test|ana@example/)
})

test('a new user starts empty, and every place works without songs', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await expect(page.getByRole('button', { name: 'Program nou' })).toBeVisible()
  await page.goto('/piese')
  await expect(page.getByText('Nu ai încă nicio piesă')).toBeVisible()
  await page.goto('/acasa')
  await page.getByRole('button', { name: 'Program nou' }).click()
  await page.getByLabel('Numele programului').fill('Primul')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Primul')
  await enter(page, 'Fir')
  await expect(page.getByRole('heading', { name: 'Programul începe cu o piesă' })).toBeVisible()
  await page.getByRole('link', { name: 'Tablă', exact: true }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(page.getByRole('button', { name: 'Ieși din Live' })).toBeVisible()
})

test('a shared link opens even where the data of this browser is damaged', async ({ page }) => {
  const code = deflateRawSync(
    JSON.stringify({
      v: 1,
      t: 'Program primit',
      f: 'letters',
      songs: [{ t: 'Oceans', id: 's1', k: 'D', b: 66, m: '4/4', box: [0, 0, 300, 100] }],
      layers: [{ t: 'CHORD', x: 0, y: 40, p: 0, s: 's1', c: { chord: 'D', fontSize: 18 } }],
    })
  ).toString('base64url')
  const damaged = {
    'setlist-library-storage-v2': '{rupt',
    'setlist-library-v3': '{rupt',
    'setlist-programs-v1': '{rupt',
    'setlist-canvas-v3': '{rupt',
  }
  await openAs(page, damaged, `/s#${code}`)
  await expect(page.getByTestId('live-title')).toHaveText('Oceans')
  await expect.poll(() => drawnTexts(page, 'chords')).toEqual(['D'])
  await page.getByRole('button', { name: 'Înapoi la începutul piesei' }).click()
  await page.waitForTimeout(500)
  await expect(page.getByText('nu s-a salvat')).toHaveCount(0)
  expect(await page.evaluate(() => ({ ...localStorage }))).toMatchObject(damaged)
  // Going on into the app does need the data
  await page.getByRole('button', { name: 'Deschide aplicația' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('nu au fost modificate')
})

test('a change refused because the data is damaged says why', async ({ page }) => {
  await openAs(page, OLD_USER_FULL, '/acasa')
  await expect(page.getByRole('button', { name: 'Adaugă program' })).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem('setlist-programs-v1', '{rupt')
    // As if another window had saved it
    window.dispatchEvent(new StorageEvent('storage', { key: 'setlist-programs-v1' }))
  })
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByLabel('Numele programului').fill('Al doilea')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByText(/datele de pe acest dispozitiv nu pot fi citite/)).toBeVisible()
  await expect(page.getByText(/spațiul browserului este plin/)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('setlist-programs-v1'))).toBe('{rupt')
})
