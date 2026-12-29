import { expect, test, type Page } from '@playwright/test'
import { PROGRAMS, SONGS, dataWith, openAs, savedSong } from './support'

const studioOf = (page: Page) => page.getByRole('dialog', { name: 'Pune acorduri pe versuri' })
const editButton = (page: Page) => page.getByRole('button', { name: 'Editează acordurile' })
const word = (page: Page, name: string) => studioOf(page).getByRole('button', { name, exact: true })
const press = (page: Page, name: string) => studioOf(page).getByRole('button', { name, exact: true }).click()
const chartOf = async (page: Page, id = 's1') => (await savedSong(page, id)).chart as string

const CHART = SONGS[0].chart as string
/** Pressing „mei" puts the first chord of the key on it */
const MINE = CHART.replace('mei', '[D]mei')
const OTHER = '[Verse 1]\n[Em]Scris în altă fereastră'
const RESTORED = 'Am păstrat modificările nesalvate de data trecută.'
const CHANGED = /Foaia piesei s-a schimbat între timp/

async function openStudio(page: Page, more: object = {}) {
  await openAs(page, dataWith({ s1: more }), '/piesa?id=s1')
  await editButton(page).click()
  await expect(studioOf(page)).toBeVisible()
}

/** From the board of a program */
async function openFromBoard(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duminică, 3 ianuarie')
  const more = page.getByRole('button', { name: 'Mai multe unelte' })
  if (test.info().project.name === 'telefon') {
    await more.click()
    await page.getByRole('menuitem', { name: /Smart Acorduri/ }).click()
  } else await page.getByRole('button', { name: 'Acorduri', exact: true }).click()
  await expect(studioOf(page)).toBeVisible()
}

async function writeElsewhere(page: Page, chart = OTHER) {
  const other = await page.context().newPage()
  await other.goto('/piesa?id=s1')
  await other.getByRole('button', { name: 'Scrie', exact: true }).click()
  await other.getByLabel('Foaia piesei').fill(chart)
  await other.close()
}

const HAND_WRITTEN =
  '{comment: încet}\n[Strofa 1]\n  G         D/F#\nLampa   arde în fereastră\n\n\nRefren:\n| G | D | x2\n[G]Seara   vine\n'

test('the chord studio leaves a chart as it was written', async ({ page }) => {
  await openAs(page, dataWith({ s1: { chart: HAND_WRITTEN, original_key: 'Db' } }), '/piesa?id=s1')
  const edit = editButton(page)
  const studio = studioOf(page)
  await edit.click()
  await expect(studio).toBeVisible()
  await expect(studio.getByRole('button', { name: /Tabla/ })).toHaveCount(0)
  // Looking at the other views must not rewrite the text either
  await studio.getByRole('button', { name: 'PCO Code' }).click()
  await studio.getByRole('button', { name: 'Versuri', exact: true }).click()
  await expect(studio.getByLabel('Text ChordPro')).toHaveValue(HAND_WRITTEN)
  await studio.getByRole('button', { name: 'Închide' }).click()
  await expect(studio).toHaveCount(0)
  expect((await savedSong(page, 's1')).chart).toBe(HAND_WRITTEN)

  await edit.click()
  await studio.getByRole('button', { name: 'Salvează acordurile' }).click()
  await expect(studio).toHaveCount(0)
  expect((await savedSong(page, 's1')).chart).toBe(HAND_WRITTEN)
})

test('a chord put in the studio changes one line and nothing else of the song', async ({ page }) => {
  await openAs(page, dataWith({ s1: { chart: HAND_WRITTEN } }), '/piesa?id=s1')
  const before = await savedSong(page, 's1')
  const studio = studioOf(page)
  await page.getByRole('button', { name: 'Editează acordurile' }).click()
  await studio.getByRole('button', { name: 'vine', exact: true }).click()
  // Leaving now would lose the chord, so it asks
  await page.keyboard.press('Escape')
  await expect(studio.getByText('Ai modificări nesalvate.')).toBeVisible()
  await studio.getByRole('button', { name: 'Salvează acordurile' }).click()
  await expect(studio).toHaveCount(0)
  const after = await savedSong(page, 's1')
  expect(after.chart).toBe(HAND_WRITTEN.replace('[G]Seara   vine', '[G]Seara [D]vine'))
  expect({ ...after, chart: '', updated_at: '' }).toEqual({ ...before, chart: '', updated_at: '' })
  await expect(page.getByRole('region', { name: 'Acorduri și versuri' })).toContainText(/G\s*D\s*x2\s*G\s*D/)
})

test('chords left unsaved in the studio can be given up', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const studio = studioOf(page)
  await page.getByRole('button', { name: 'Editează acordurile' }).click()
  await studio.getByRole('button', { name: 'mei', exact: true }).click()
  await studio.getByRole('button', { name: 'Închide' }).click()
  await studio.getByRole('button', { name: 'Ieși fără să salvezi' }).click()
  await expect(studio).toHaveCount(0)
  expect((await savedSong(page, 's1')).chart).toBe(SONGS[0].chart)
})

test('a chart written in another window is not replaced without asking', async ({ page }) => {
  await openStudio(page)
  await press(page, 'mei')
  await writeElsewhere(page)
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page).getByText(CHANGED)).toBeVisible()
  await expect(word(page, 'Continuă editarea')).toBeFocused()
  await studioOf(page).getByText('Vezi foaia nouă').click()
  await expect(studioOf(page).getByText('Scris în altă fereastră')).toBeVisible()
  expect(await chartOf(page)).toBe(OTHER)

  await press(page, 'Continuă editarea')
  await expect(studioOf(page).getByText(CHANGED)).toHaveCount(0)
  await expect(word(page, 'mei')).toBeVisible()
  await press(page, 'Salvează acordurile')
  await press(page, 'Înlocuiește cu a mea')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await chartOf(page)).toBe(MINE)
})

test('the newer chart can be taken instead', async ({ page }) => {
  await openStudio(page)
  await press(page, 'mei')
  await writeElsewhere(page)
  await press(page, 'Salvează acordurile')
  await press(page, 'Ia foaia nouă')
  await expect(word(page, 'fereastră')).toBeVisible()
  await press(page, 'Închide')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await chartOf(page)).toBe(OTHER)
})

test('a studio with nothing changed follows the other window', async ({ page }) => {
  await openStudio(page)
  await writeElsewhere(page)
  await expect(word(page, 'fereastră')).toBeVisible()
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await chartOf(page)).toBe(OTHER)
})

for (const button of ['Salvează în Piesă', 'Trimite în Planning Center', 'Pune pe Tabla Smart']) {
  test(`on a board, „${button}” asks before replacing a newer chart`, async ({ page }) => {
    await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
    await openFromBoard(page)
    await press(page, 'mei')
    await writeElsewhere(page)
    await press(page, button)
    await expect(studioOf(page).getByText(CHANGED)).toBeVisible()
    expect(await chartOf(page)).toBe(OTHER)
    await press(page, 'Înlocuiește cu a mea')
    await expect.poll(() => chartOf(page)).toBe(MINE)
  })
}

test('Back asks about unsaved chords, then closes the studio and not the song', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piese')
  await page.getByRole('link', { name: /Oceans/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Oceans')
  const length = () => page.evaluate(() => history.length)
  const before = await length()

  for (let i = 0; i < 3; i++) {
    await editButton(page).click()
    await expect(studioOf(page)).toBeVisible()
    await page.goBack()
    await expect(studioOf(page)).toHaveCount(0)
    await editButton(page).click()
    await press(page, 'Închide')
    await expect(studioOf(page)).toHaveCount(0)
  }
  await editButton(page).click()
  await press(page, 'mei')
  await page.goBack()
  await expect(studioOf(page).getByText('Ai modificări nesalvate.')).toBeVisible()
  await expect(word(page, 'mei')).toBeVisible()
  await page.goBack()
  await expect(studioOf(page)).toBeVisible()
  await press(page, 'Ieși fără să salvezi')
  await expect(studioOf(page)).toHaveCount(0)
  await expect(page).toHaveURL('/piesa?id=s1')
  expect(await length()).toBeLessThanOrEqual(before + 1)
  expect(await chartOf(page)).toBe(CHART)

  await page.goBack()
  await expect(page).toHaveURL('/piese')
})

test('unsaved chords are still there after a reload', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piese')
  await page.getByRole('link', { name: /Oceans/ }).click()
  await editButton(page).click()
  await press(page, 'mei')
  await page.reload()
  await editButton(page).click()
  await expect(studioOf(page).getByText(RESTORED)).toBeVisible()
  expect(await chartOf(page)).toBe(CHART)
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await chartOf(page)).toBe(MINE)
  // Saved, so nothing is brought back the next time
  await editButton(page).click()
  await expect(word(page, 'mei')).toBeVisible()
  await expect(studioOf(page).getByText(RESTORED)).toHaveCount(0)
  await press(page, 'Închide')
  await expect(studioOf(page)).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL('/piese')
})

test('a kept draft can be dropped, and leaving on purpose keeps none', async ({ page }) => {
  await openStudio(page)
  await press(page, 'mei')
  await page.reload()
  await editButton(page).click()
  await press(page, 'Renunță la ele')
  await expect(studioOf(page).getByText(RESTORED)).toHaveCount(0)
  await press(page, 'Închide')
  await expect(studioOf(page)).toHaveCount(0)

  await editButton(page).click()
  await press(page, 'mei')
  await press(page, 'Închide')
  await press(page, 'Ieși fără să salvezi')
  await expect(studioOf(page)).toHaveCount(0)
  await page.reload()
  await editButton(page).click()
  await expect(word(page, 'mei')).toBeVisible()
  await expect(studioOf(page).getByText(RESTORED)).toHaveCount(0)
  expect(await chartOf(page)).toBe(CHART)
})

test('text pasted in the studio is kept, and asks when the chart was changed since', async ({ page }) => {
  const pasted = '  G    D\nLampa   arde sus\n\n'
  await openStudio(page)
  await press(page, 'Versuri')
  await studioOf(page).getByLabel('Text ChordPro').fill(pasted)
  await page.goBack()
  await expect(studioOf(page).getByText('Ai modificări nesalvate.')).toBeVisible()
  await page.reload()
  await writeElsewhere(page)
  await editButton(page).click()
  await expect(studioOf(page).getByText(RESTORED)).toBeVisible()
  await expect(studioOf(page).getByLabel('Text ChordPro')).toHaveValue(pasted)
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page).getByText(CHANGED)).toBeVisible()
  expect(await chartOf(page)).toBe(OTHER)
  await press(page, 'Înlocuiește cu a mea')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await chartOf(page)).toBe(pasted)
})

test('Back and reload are as safe on the board of a program', async ({ page }) => {
  await openAs(page, PROGRAMS, '/acasa')
  await page.goto('/program?id=p1&view=tabla')
  await openFromBoard(page)
  await press(page, 'mei')
  await page.goBack()
  await expect(studioOf(page).getByText('Ai modificări nesalvate.')).toBeVisible()
  await page.reload()
  await openFromBoard(page)
  await expect(studioOf(page).getByText(RESTORED)).toBeVisible()
  await press(page, 'Salvează în Piesă')
  await expect.poll(() => chartOf(page)).toBe(MINE)
  await expect(studioOf(page).getByText(RESTORED)).toHaveCount(0)
  await page.goBack()
  await expect(studioOf(page)).toHaveCount(0)
  await expect(page).toHaveURL('/program?id=p1&view=tabla')
  await page.goBack()
  await expect(page).toHaveURL('/acasa')
})

test('going back to editing takes the question away', async ({ page }) => {
  await openStudio(page)
  await press(page, 'mei')
  const question = studioOf(page).getByText('Ai modificări nesalvate.')
  await press(page, 'Închide')
  await press(page, 'Continuă editarea')
  await expect(question).toHaveCount(0)
  await press(page, 'Închide')
  await expect(question).toBeVisible()
  await press(page, 'pe')
  await expect(question).toHaveCount(0)
  await expect(studioOf(page)).toBeVisible()
})

test('a key chosen in the studio is saved to the song, and only what was changed', async ({ page }) => {
  await openAs(page, dataWith({}), '/piesa?id=s3')
  const before = await savedSong(page, 's3')
  await editButton(page).click()
  const key = studioOf(page).getByLabel('Tonalitate')
  await key.selectOption('G')
  await press(page, 'Închide')
  await expect(studioOf(page).getByText('Ai modificări nesalvate.')).toBeVisible()
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page)).toHaveCount(0)
  expect({ ...(await savedSong(page, 's3')), updated_at: '' }).toEqual({ ...before, original_key: 'G', updated_at: '' })
  await expect(page.getByRole('button', { name: 'Tonalitate originală: G' })).toBeVisible()
})

test('what Planning Center knows fills what is missing and replaces the rest only when asked', async ({ page }) => {
  await page.route('**/api/pco*', (route) => {
    const answers: Record<string, object> = {
      songs: { totalCount: 1, songs: [{ id: '7', title: 'Titlu din catalog' }] },
      'song-lyrics': {
        title: 'Titlu din catalog',
        best: { id: 'a1', chordChart: '[E]Vers adus', chordChartKey: 'E', bpm: 91 },
      },
    }
    return route.fulfill({ json: answers[new URL(route.request().url()).searchParams.get('action')!] ?? {} })
  })
  const bring = async () => {
    await press(page, 'Extrage din PCO')
    await studioOf(page).getByRole('button', { name: /Titlu din catalog/ }).click()
    await expect(word(page, 'adus')).toBeVisible()
  }
  await openAs(page, dataWith({ s1: { tempo: null } }), '/piesa?id=s1')
  await editButton(page).click()
  await bring()
  await expect(studioOf(page).getByLabel('BPM')).toHaveValue('91')
  await expect(studioOf(page).getByText('În Planning Center: „Titlu din catalog”, tonalitatea E.')).toBeVisible()
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await savedSong(page, 's1')).toMatchObject({
    title: 'Oceans',
    original_key: 'D',
    tempo: 91,
    chart: '[E]Vers adus',
  })

  await editButton(page).click()
  await bring()
  await press(page, 'Folosește-le')
  await press(page, 'Salvează acordurile')
  await expect(studioOf(page)).toHaveCount(0)
  expect(await savedSong(page, 's1')).toMatchObject({ title: 'Titlu din catalog', original_key: 'E', tempo: 91 })
})

test('on a board, a changed title, key or tempo is unsaved work too', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p1&view=tabla')
  await openFromBoard(page)
  const studio = studioOf(page)
  const question = studio.getByText('Ai modificări nesalvate.')
  await studio.getByLabel('Titlu piesă').fill('Alt titlu')
  await press(page, 'Închide')
  await expect(question).toBeVisible()
  await studio.getByLabel('Titlu piesă').fill('Oceans')
  await studio.getByLabel('Tonalitate').selectOption('E')
  await press(page, 'Închide')
  await expect(question).toBeVisible()
  await studio.getByLabel('Tonalitate').selectOption('D')
  await studio.getByLabel('BPM').fill('5')
  await press(page, 'Salvează în Piesă')
  await expect(studio.getByText('Scrie un tempo între 20 și 300.')).toBeVisible()
  expect(await savedSong(page, 's1')).toMatchObject({ title: 'Oceans', original_key: 'D', tempo: 66 })
  await studio.getByLabel('BPM').fill('72')
  await press(page, 'Salvează în Piesă')
  await expect.poll(async () => (await savedSong(page, 's1')).tempo).toBe(72)
  await press(page, 'Închide')
  await expect(studio).toHaveCount(0)
  expect(await chartOf(page)).toBe(CHART)
})

test('rows are counted as they are said', async ({ page }) => {
  const rows = (n: number) => Array(n).fill('Lampa arde').join('\n')
  await openStudio(page, { chart: `[Verse 1]\n${rows(1)}\n[Chorus]\n${rows(2)}\n[Bridge]\n${rows(20)}` })
  for (const count of ['1 rând', '2 rânduri', '20 de rânduri']) {
    await expect(studioOf(page).getByText(count, { exact: true })).toBeVisible()
  }
})
