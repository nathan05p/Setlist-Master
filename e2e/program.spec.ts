import { expect, test, type Page } from '@playwright/test'
import { OLD_USER, openAs } from './support'

const LIBRARY = 'setlist-library-storage-v2'

/** The same user with one more song, in no program. */
const withLooseSong = () => {
  const user = structuredClone(OLD_USER)
  const { songs } = user[LIBRARY].state
  songs.push({ ...songs[0], id: 's4', title: 'Vrednic Ești', original_key: 'E', tempo: 80 })
  return user
}

const keyControl = (page: Page) => page.getByLabel('Tonalitate originală')
const openPanel = (page: Page) =>
  page.getByRole('button', { name: 'Panoul de aranjare și straturi' }).click()

const songKeys = (page: Page) =>
  page.evaluate(
    (key) =>
      Object.fromEntries(
        JSON.parse(localStorage.getItem(key)!).state.songs.map(
          (s: { id: string; original_key: string }) => [s.id, s.original_key]
        )
      ),
    LIBRARY
  )

const layerCount = (page: Page, programId: string) =>
  page.evaluate(
    (id) =>
      (JSON.parse(localStorage.getItem('setlist-canvas-v3') || '{}').state?.layers || []).filter(
        (l: { song_id: string }) => l.song_id === id
      ).length,
    programId
  )

/** The middle of a text drawn on the canvas, in page coordinates. */
const textOnBoard = (page: Page, text: string) =>
  page.evaluate((wanted) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stage = (window as any).Konva.stages[0]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const node = stage.find('Text').find((n: any) => n.text().includes(wanted))
    if (!node) return null
    const box = node.getClientRect()
    const frame = stage.container().getBoundingClientRect()
    return { x: frame.x + box.x + box.width / 2, y: frame.y + box.y + box.height / 2 }
  }, text)

/** Lays both songs of sl1 on its board, one under the other. */
async function placeWholeProgram(page: Page) {
  await page.getByRole('button', { name: /Așază tot programul pe tablă/ }).click()
  await page.getByRole('button', { name: 'Una sub alta' }).click()
  await page.locator('canvas').first().click({ position: { x: 60, y: 420 } })
  await expect.poll(() => layerCount(page, 'sl1')).toBeGreaterThan(2)
}

test('a song in no program stays the current one on its new board', async ({ page }) => {
  await openAs(page, withLooseSong(), '/piese')
  await page.getByRole('button', { name: /Vrednic Ești/ }).click()
  await page.getByRole('button', { name: 'Pe tablă' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vrednic Ești')
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('E')
  await keyControl(page).selectOption('A')
  await expect.poll(() => songKeys(page)).toMatchObject({ s1: 'D', s4: 'A' })
})

test('clicking a song on the board makes it the current one', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=sl1')
  await placeWholeProgram(page)
  // The second song is below the edge at full size
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Micșorează' }).click()
  await expect(page.getByRole('button', { name: '50%' })).toBeVisible()
  const spot = (await textOnBoard(page, 'Mărețul Har'))!
  await page.mouse.click(spot.x, spot.y)
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('F')
  await keyControl(page).selectOption('A')
  await expect.poll(() => songKeys(page)).toMatchObject({ s1: 'D', s2: 'A' })
})

test('choosing a song in the layer list makes it the current one', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=sl1')
  await placeWholeProgram(page)
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('D')
  await page.getByRole('button', { name: /^Straturi/ }).click()
  await page.getByRole('button', { name: /Mărețul Har/ }).click()
  await page.getByRole('button', { name: 'Organize', exact: true }).click()
  await expect(keyControl(page)).toHaveValue('F')
})

test('a row of the song list makes its song the current one, from the keyboard too', async ({
  page,
}) => {
  await openAs(page, OLD_USER, '/program?id=b1')
  const first = page.getByRole('button', { name: 'Oceans', exact: true })
  const second = page.getByRole('button', { name: 'Cât de Mare Ești', exact: true })
  await expect(first).toHaveAttribute('aria-current', 'true')
  await second.focus()
  await page.keyboard.press('Enter')
  await expect(second).toHaveAttribute('aria-current', 'true')
  await expect(first).toHaveAttribute('aria-current', 'false')
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('A')
})

test('a row keeps its own key on the transport bar', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=b1')
  const bar = page.getByRole('combobox', { name: /Tonalitate/ })
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect(bar.first()).toHaveValue('A')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect(bar.first()).toHaveValue('E')
})

test('a row that is not in the library leaves the library alone', async ({ page }) => {
  const user = structuredClone(OLD_USER)
  user['setlist-board-order-v1'].state.byBoard.b1.items.push({
    id: 'r3',
    title: 'Cântec din Planning Center',
    songKey: 'C',
    bpm: 90,
    meter: '4/4',
    librarySongId: '',
  })
  await openAs(page, user, '/program?id=b1')
  const row = page.getByRole('button', { name: 'Cântec din Planning Center', exact: true })
  await row.click()
  await expect(row).toHaveAttribute('aria-current', 'true')
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('C')
  await keyControl(page).selectOption('B')
  await expect(keyControl(page)).toHaveValue('B')
  await page.waitForTimeout(500)
  expect(await songKeys(page)).toEqual({ s1: 'D', s2: 'F', s3: 'A' })
})

for (const way of ['through Acasă', 'straight'])
  test(`an armed placement does not survive to another program, ${way}`, async ({ page }) => {
    await openAs(page, OLD_USER, '/acasa')
    await page.getByRole('button', { name: /Duminică, 3 aug/ }).first().click()
    await page.getByRole('button', { name: /Așază tot programul pe tablă/ }).click()
    await expect(page.getByText('dă click oriunde pe tablă')).toBeVisible()
    if (way === 'straight') {
      // As a Planning Center import does, without leaving the screen
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await page.evaluate(() => (window as any).next.router.push('/program?id=b1&view=tabla'))
    } else {
      await page.goBack()
      await page.getByRole('button', { name: /Repetiție joi/ }).first().click()
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Repetiție joi')
    await expect(page.getByRole('button', { name: 'Oceans', exact: true })).toBeVisible()
    await expect(page.getByText('dă click oriunde pe tablă')).toHaveCount(0)
    await page.locator('canvas').first().click({ position: { x: 60, y: 420 } })
    await page.waitForTimeout(500)
    expect(await layerCount(page, 'b1')).toBe(0)
  })

test('an open window does not survive to another program', async ({ page }, info) => {
  await openAs(page, OLD_USER, '/acasa')
  await page.getByRole('button', { name: /Duminică, 3 aug/ }).first().click()
  if (info.project.name === 'telefon') {
    await page.getByRole('button', { name: 'Mai multe unelte' }).click()
    await page.getByRole('menuitem', { name: 'Audio pe tablă' }).click()
  } else {
    await page.getByRole('button', { name: 'Audio', exact: true }).click()
  }
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: /Repetiție joi/ }).first().click()
  await expect(page.getByRole('button', { name: 'Oceans', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
