import { expect, test, type Locator, type Page } from '@playwright/test'
import { dataWith, listen, LONG_PROGRAM, newProgram, enter, openAs, PROGRAMS, savedSong } from './support'

const thread = (page: Page) => page.getByRole('list', { name: 'Ordinea programului' })
const row = (page: Page, title: string) =>
  thread(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) })
/** The title that opens the row; its handle and its menu have the title in their names too */
const opener = (page: Page, title: string) => thread(page).getByRole('button', { name: title, exact: true })
const titles = (page: Page) => thread(page).getByRole('heading', { level: 2 }).allTextContents()
const rowMenu = async (page: Page, title: string, item: string) => {
  await page.getByRole('button', { name: `Opțiuni pentru ${title}` }).click()
  await page.getByRole('menuitem', { name: item }).click()
}
const programMenu = async (page: Page, item: string) => {
  await page.getByRole('button', { name: 'Mai multe', exact: true }).click()
  await page.getByRole('menuitem', { name: item }).click()
}
const status = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text })
const undoInMessage = (page: Page) => page.getByRole('button', { name: 'Anulează' })

const programs = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('setlist-programs-v1')!).state.programs)
const savedProgram = async (page: Page, id: string) =>
  (await programs(page)).find((p: { id: string }) => p.id === id)
const withPrograms = (...list: object[]) => ({
  ...PROGRAMS,
  'setlist-programs-v1': { state: { programs: list }, version: 0 },
})

const FIR = '/program?id=p1&view=fir'

test('changing the key here leaves the other program alone', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByRole('button', { name: 'Urcă tonalitatea' }).click()
  await expect(row(page, 'Oceans')).toContainText('Eb')
  await expect(row(page, 'Oceans')).toContainText('original D')
  await opener(page, 'Oceans').click()
  await expect(row(page, 'Oceans')).toContainText('Eb')
  await page.goto('/program?id=p2&view=fir')
  await expect(row(page, 'Oceans')).toContainText('D')
  await expect(row(page, 'Oceans')).not.toContainText('Eb')
  expect((await savedSong(page, 's1')).original_key).toBe('D')
})

test('the list of keys has only the keys the song can be moved to', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByRole('button', { name: 'Tonalitate aici: D' }).click()
  const keys = page.getByRole('dialog').getByRole('group').getByRole('button')
  await expect(keys).toHaveCount(12)
  await keys.filter({ hasText: /^G$/ }).click()
  await expect(page.getByRole('button', { name: 'Tonalitate aici: G' })).toBeVisible()
  expect((await savedProgram(page, 'p1')).items[0].transpose).toBe(5)
})

test('a song without a key asks for it first', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p3&view=fir')
  await opener(page, 'Fără ton').click()
  await expect(page.getByRole('button', { name: 'Urcă tonalitatea' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Alege tonalitatea' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'G', exact: true }).click()
  await expect(row(page, 'Fără ton')).toContainText('original G')
  await expect(page.getByRole('button', { name: 'Urcă tonalitatea' })).toBeVisible()
})

test('two notes, two places', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByLabel('La piesă').fill('Intru pe D')
  await page.getByRole('button', { name: '+ doar duminica asta' }).click()
  await page.getByLabel('Doar duminica asta').fill('Fără tobe')
  await opener(page, 'Oceans').click()
  await expect(row(page, 'Oceans')).toContainText('Fără tobe')
  await page.goto('/program?id=p2&view=fir')
  await expect(row(page, 'Oceans')).toContainText('Intru pe D')
  await expect(page.getByText('Fără tobe')).toHaveCount(0)
})

test('notes are kept to the last letter, on the row they were written in', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByLabel('La piesă').pressSequentially('Prima notiță')
  await opener(page, 'Har').click()
  await expect(page.getByLabel('La piesă')).toHaveValue('')
  await page.getByLabel('La piesă').pressSequentially('A doua')
  await page.reload()
  await expect(row(page, 'Oceans')).toContainText('Prima notiță')
  await expect(row(page, 'Har')).toContainText('A doua')

  // An empty note is only an empty note
  await opener(page, 'Har').click()
  await page.getByLabel('La piesă').fill('')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
})

test('only one row is open, and closing it hides its sheet', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await opener(page, 'Har').click()
  await expect(opener(page, 'Oceans')).toHaveAttribute('aria-expanded', 'false')
  await expect(opener(page, 'Har')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByLabel('La piesă')).toHaveCount(1)
  await opener(page, 'Har').click()
  await expect(page.getByLabel('La piesă')).toHaveCount(0)
})

test('the open song shows its chords, then the whole sheet, moved to the key of the row', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  const open = row(page, 'Oceans')
  await expect(open).not.toContainText('Pașii mei')
  await page.getByRole('button', { name: 'Urcă tonalitatea' }).click()
  await page.getByRole('button', { name: 'Urcă tonalitatea' }).click()
  await expect(open).toContainText('C#m')
  await open.getByRole('button', { name: 'Foaia completă' }).click()
  await expect(open).toContainText('Pașii mei')
  // The library side of the sheet has its own page
  await expect(open.getByRole('button', { name: 'Șterge piesa' })).toHaveCount(0)
  await open.getByRole('link', { name: 'Fișa piesei' }).click()
  await expect(page).toHaveURL('/piesa?id=s1')
})

test('writing chords in a moved row says they are written in the original key', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  const open = row(page, 'Oceans')
  const note = page.getByText('Aici scrii în tonalitatea originală, D')
  await open.getByRole('button', { name: 'Scrie', exact: true }).click()
  await expect(note).toHaveCount(0)
  await page.getByRole('button', { name: 'Urcă tonalitatea' }).click()
  await expect(note).toBeVisible()
  await open.getByRole('button', { name: 'Editează acordurile' }).click()
  await expect(page.getByRole('dialog')).toContainText('Aici scrii în tonalitatea originală, D')
})

test('reorder from the menu and by keyboard, then undo', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await rowMenu(page, 'Oceans', 'Mută mai jos')
  await expect.poll(() => titles(page)).toEqual(['Har', 'Oceans', 'Predică'])
  await page.keyboard.press('Control+z')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(() => titles(page)).toEqual(['Har', 'Oceans', 'Predică'])
  await page.keyboard.press('Control+z')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])

  await page.getByRole('button', { name: 'Trage: Oceans' }).focus()
  // Each step is announced, and the next key is only heard after it
  await page.keyboard.press('Space')
  await expect(page.getByText('Ai ridicat „Oceans”, locul 1 din 3.')).toBeAttached()
  await expect(async () => {
    await page.keyboard.press('ArrowDown')
    await expect(page.getByText('„Oceans” este pe locul 2 din 3.')).toBeAttached({ timeout: 500 })
  }).toPass()
  await page.keyboard.press('Space')
  await expect.poll(() => titles(page)).toEqual(['Har', 'Oceans', 'Predică'])
  await page.reload()
  await expect.poll(() => titles(page)).toEqual(['Har', 'Oceans', 'Predică'])
})

test('a row is dragged by its handle', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  const handle = (await page.getByRole('button', { name: 'Trage: Predică' }).boundingBox())!
  const target = (await row(page, 'Oceans').boundingBox())!
  const x = handle.x + handle.width / 2
  await page.mouse.move(x, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, handle.y - 10, { steps: 4 })
  await page.mouse.move(x, target.y + 10, { steps: 12 })
  await page.mouse.up()
  await expect.poll(() => titles(page)).toEqual(['Predică', 'Oceans', 'Har'])
  await undoInMessage(page).click()
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
})

test('a finger scrolls over the rows and moves them only by the handle', async ({ page }, info) => {
  test.skip(info.project.name !== 'telefon', 'needs a touch screen')
  await openAs(page, LONG_PROGRAM, '/program?id=p20&view=fir')
  await expect(row(page, 'Cântecul 20')).toBeAttached()
  const before = await titles(page)
  const cdp = await page.context().newCDPSession(page)
  const swipe = async (from: Locator, dy: number) => {
    const box = (await from.boundingBox())!
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: point.x, y: point.y + (dy * i) / 12 }],
      })
      await page.waitForTimeout(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const scrolled = () => page.locator('main > div').first().evaluate((el) => el.scrollTop)

  await swipe(row(page, 'Cântecul 06').getByRole('heading', { level: 2 }), -250)
  await expect.poll(scrolled).toBeGreaterThan(100)
  expect(await titles(page)).toEqual(before)

  await page.locator('main > div').first().evaluate((el) => el.scrollTo(0, 0))
  await swipe(page.getByRole('button', { name: 'Trage: Cântecul 02' }), 70)
  await expect.poll(async () => (await titles(page)).slice(0, 3)).toEqual(['Cântecul 01', 'Cântecul 03', 'Cântecul 02'])
})

test('Ctrl+Z inside a note edits the note, not the program', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await rowMenu(page, 'Har', 'Scoate din program')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Predică'])
  await opener(page, 'Oceans').click()
  const note = page.getByLabel('La piesă')
  await note.pressSequentially('abc')
  await note.press('Control+z')
  await expect(note).not.toHaveValue('abc')
  expect(await titles(page)).toEqual(['Oceans', 'Predică'])
})

test('a song removed by mistake comes back with its note', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByRole('button', { name: '+ doar duminica asta' }).click()
  await page.getByLabel('Doar duminica asta').fill('Fără tobe')
  await rowMenu(page, 'Oceans', 'Scoate din program')
  await expect.poll(() => titles(page)).toEqual(['Har', 'Predică'])
  await expect(status(page, 'Am scos „Oceans” din program.')).toBeVisible()
  await undoInMessage(page).click()
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
  await expect(row(page, 'Oceans')).toContainText('Fără tobe')
})

test('the message undoes its own change, and goes when it cannot any more', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await rowMenu(page, 'Har', 'Scoate din program')
  await expect(undoInMessage(page)).toBeVisible()
  // Ctrl+Z has done it already
  await page.keyboard.press('Control+z')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
  await expect(undoInMessage(page)).toHaveCount(0)

  // Something else is done before the button is pressed
  await rowMenu(page, 'Oceans', 'Scoate din program')
  await opener(page, 'Har').click()
  await page.getByRole('button', { name: 'Urcă tonalitatea' }).click()
  await undoInMessage(page).click()
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
  expect((await savedProgram(page, 'p1')).items[1].transpose).toBe(1)
})

test('taking out a song that is drawn on the board says the drawing stays', async ({ page }) => {
  const layer = { id: 'l1', song_id: 'p1', type: 'TEXT', content: { text: '01  Oceans', fontSize: 24, fill: '#111111' } }
  const drawn = { ...layer, x: 420, y: 260, rotation: 0, z_index: 1, is_locked: false, songRef: 's1' }
  await openAs(page, dataWith({}, [drawn]), FIR)
  await rowMenu(page, 'Oceans', 'Scoate din program')
  await expect(status(page, 'Ce ai așezat pe tablă rămâne.')).toBeVisible()
  await rowMenu(page, 'Har', 'Scoate din program')
  await expect(status(page, 'Am scos „Har” din program.')).not.toContainText('tablă')
})

test('a migrated key hint is offered once', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p4&view=fir')
  await opener(page, 'Oceans').click()
  await expect(page.getByText('În lista veche scria E. Folosești E?')).toBeVisible()
  await page.getByRole('button', { name: 'Folosește E' }).click()
  await expect(page.getByRole('button', { name: 'Tonalitate aici: E' })).toBeVisible()
  await expect(page.getByText('În lista veche')).toHaveCount(0)
  await page.reload()
  await expect(row(page, 'Oceans')).toContainText('E')
  await expect(page.getByText('În lista veche')).toHaveCount(0)
})

test('a key hint can be refused, and one from a plan names the plan', async ({ page }) => {
  const { state } = PROGRAMS['setlist-programs-v1']
  const p4 = (state.programs as { id: string }[]).find((p) => p.id === 'p4')!
  await openAs(
    page,
    withPrograms({ ...p4, source: { kind: 'planning-center', planId: '1', serviceTypeId: '2' } }),
    '/program?id=p4&view=fir'
  )
  await opener(page, 'Oceans').click()
  await expect(page.getByText('În plan scrie E. Folosești E?')).toBeVisible()
  await page.getByRole('button', { name: 'Nu', exact: true }).click()
  await expect(opener(page, 'Oceans')).toBeFocused()
  await expect(page.getByText('În plan scrie')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tonalitate aici: D' })).toBeVisible()
})

test('the tempo can be other than the one of the song, only here', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  const tempo = page.getByLabel('Tempo')
  await tempo.fill('72')
  await expect(row(page, 'Oceans')).toContainText('piesa: 66')
  expect((await savedProgram(page, 'p1')).items[0].bpm).toBe(72)
  expect((await savedSong(page, 's1')).tempo).toBe(66)
  await tempo.fill('')
  await tempo.blur()
  await expect(tempo).toHaveValue('66')
  expect((await savedProgram(page, 'p1')).items[0].bpm).toBeNull()
})

/** How many sounds were asked for until now */
const sounds = (page: Page) =>
  page.evaluate(() => (window as unknown as { clickTimes: number[] }).clickTimes.length)
const expectSilence = async (page: Page) => {
  const before = await sounds(page)
  await page.waitForTimeout(1500)
  expect(await sounds(page)).toBe(before)
}

test('the click plays the tempo of the row, and stops when the row or the view is left', async ({ page }) => {
  await listen(page)
  await openAs(page, PROGRAMS, FIR)
  const click = page.getByRole('button', { name: 'Click', exact: true })
  await opener(page, 'Oceans').click()
  await click.click()
  await expect(click).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('beats')).toBeVisible()
  await expect.poll(() => sounds(page)).toBeGreaterThan(1)

  await opener(page, 'Har').click()
  await expect(click).toHaveAttribute('aria-pressed', 'false')
  await expectSilence(page)

  await click.click()
  await expect(click).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Tablă', exact: true }).click()
  await expect(page.getByTitle('Pornește metronomul direct')).toBeVisible()
  await expectSilence(page)

  // The other way round
  await page.getByTitle('Pornește metronomul direct').click()
  await expect(page.getByTitle('Oprește metronomul')).toBeVisible()
  await page.getByRole('link', { name: 'Fir', exact: true }).click()
  await expect(thread(page)).toBeVisible()
  await expectSilence(page)
})

test('without a tempo the click says what it needs', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p3&view=fir')
  await opener(page, 'Fără ton').click()
  const click = page.getByRole('button', { name: 'Click', exact: true })
  await expect(click).toBeDisabled()
  await expect(click).toHaveAccessibleDescription('Scrie tempoul ca să pornești clickul')
  await page.getByLabel('Tempo').fill('80')
  await expect(click).toBeEnabled()
})

test('a transition belongs to the row above it and moves with it', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByRole('button', { name: '+ tranziție' }).click()
  await page.getByLabel('Tranziție după Oceans').fill('Țin acordul')
  await opener(page, 'Oceans').click()
  const text = page.getByLabel('Tranziție după Oceans')
  await expect(text).toHaveValue('Țin acordul')
  // Emptied under a closed row, it stays while it is being written again
  await text.fill('')
  await text.pressSequentially('Țin acordul')
  await rowMenu(page, 'Oceans', 'Mută mai jos')
  await expect.poll(() => titles(page)).toEqual(['Har', 'Oceans', 'Predică'])
  await expect(row(page, 'Oceans').getByLabel('Tranziție după Oceans')).toHaveValue('Țin acordul')
})

test('a song is found in Piese and added in the key it was last sung in', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=p3&view=fir')
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  const search = page.getByLabel('Caută sau scrie un titlu nou')
  await expect(search).toBeFocused()
  // Nothing is written or chosen yet
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { selected: true })).toHaveCount(0)
  await search.fill('oce')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => titles(page)).toEqual(['Fără ton', 'Oceans'])
  expect((await savedProgram(page, 'p3')).items).toHaveLength(2)
})

test('a song that is not in Piese is made by its title and opens', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  await page.getByLabel('Caută sau scrie un titlu nou').fill('Zori de zi')
  await page.getByRole('option', { name: /Creează „Zori de zi”/ }).dblclick({ force: true })
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică', 'Zori de zi'])
  await expect(opener(page, 'Zori de zi')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: 'Alege tonalitatea' })).toBeInViewport()
})

test('a moment is added with its length and can be changed', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await page.getByRole('button', { name: 'Moment', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Adaugă' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Alege un moment sau scrie-i numele.')
  await dialog.getByRole('button', { name: 'Rugăciune' }).click()
  await dialog.getByLabel('Durată în minute, dacă o știi').fill('5')
  await dialog.getByRole('button', { name: 'Adaugă' }).click()
  await expect(row(page, 'Rugăciune')).toContainText('5 min')

  await opener(page, 'Rugăciune').click()
  await page.getByLabel('Titlu').fill('Rugăciune pentru școală')
  await page.getByLabel('Durată (minute)').fill('8')
  await opener(page, 'Rugăciune pentru școală').click()
  await expect(row(page, 'Rugăciune pentru școală')).toContainText('8 min')
})

test('an empty program invites the first song and explains why Live is off', async ({ page }) => {
  await openAs(page, withPrograms(newProgram('gol', 'Program gol', null, [])), '/program?id=gol&view=fir')
  await expect(page.getByRole('heading', { name: 'Programul începe cu o piesă' })).toBeVisible()
  const live = page.getByRole('button', { name: 'Live' })
  await expect(live).toBeDisabled()
  await expect(live).toHaveAccessibleDescription('Adaugă o piesă ca să pornești Live')
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  await page.getByRole('option', { name: /Har/ }).click()
  await expect(page.getByRole('link', { name: 'Live' })).toBeVisible()
})

test('the example shows its songs and moments', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await page.getByRole('button', { name: 'Vezi un exemplu' }).click()
  await enter(page, 'Fir')
  await expect(page).toHaveURL(/view=fir/)
  for (const title of ['Amazing Grace', 'Predică', 'O, ce veste minunată'])
    await expect(row(page, title)).toBeVisible()
})

test('the name and the date change from the header', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await page.getByRole('button', { name: 'Duminică, 3 ianuarie' }).click()
  await page.getByLabel('Numele programului').fill('Bobotează')
  await page.getByLabel('Data', { exact: true }).fill('2027-01-06')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bobotează')
  expect(await savedProgram(page, 'p1')).toMatchObject({ title: 'Bobotează', date: '2027-01-06' })

  // A program cannot be left without a name
  await page.getByRole('button', { name: 'Bobotează' }).click()
  await page.getByLabel('Numele programului').fill('')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bobotează')
})

test('the view is remembered, and Live returns to the one it was opened from', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Har').click()
  await page.getByRole('link', { name: 'Live' }).click()
  await page.getByRole('button', { name: 'Ieși din Live' }).click()
  await expect(page).toHaveURL(FIR)
  await expect(opener(page, 'Har')).toHaveAttribute('aria-expanded', 'true')

  await page.getByRole('link', { name: 'Tablă', exact: true }).click()
  await expect(page).toHaveURL('/program?id=p1&view=tabla')
  await page.getByRole('link', { name: 'Live' }).click()
  await page.getByRole('button', { name: 'Ieși din Live' }).click()
  await expect(page).toHaveURL('/program?id=p1&view=tabla')
  await expect.poll(async () => (await savedProgram(page, 'p1')).lastView).toBe('tabla')

  // Started somewhere else, Live has only the last view to return to
  await page.goto('/program?id=p1&view=live')
  await page.getByRole('button', { name: 'Ieși din Live' }).click()
  await expect(page).toHaveURL('/program?id=p1&view=tabla')
  await page.goto('/program?id=p1')
  await expect(page.getByRole('link', { name: 'Tablă', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('PDF and sharing open from here, though the board was never opened', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await programMenu(page, 'PDF')
  await expect(page.getByRole('dialog')).toContainText('Duminică, 3 ianuarie')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await programMenu(page, 'Partajează')
  await expect(page.getByRole('dialog')).toContainText('Duminică, 3 ianuarie')
})

test('a copy has its own rows, without the notes for one Sunday', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await page.getByRole('button', { name: '+ doar duminica asta' }).click()
  await page.getByLabel('Doar duminica asta').fill('Fără tobe')
  await programMenu(page, 'Duplică')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duminică, 3 ianuarie (copie)')
  await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
  await expect(page.getByText('Fără tobe')).toHaveCount(0)
  await rowMenu(page, 'Oceans', 'Scoate din program')
  await expect.poll(async () => (await savedProgram(page, 'p1')).items.length).toBe(3)
})

test('deleting asks first and leads to Acasă', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await programMenu(page, 'Șterge')
  await expect(page.getByRole('dialog')).toContainText('Duminică, 3 ianuarie')
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page).toHaveURL('/acasa')
  expect(await savedProgram(page, 'p1')).toBeUndefined()
})

test('a missing program says so', async ({ page }) => {
  await openAs(page, PROGRAMS, '/program?id=nu-exista')
  await expect(page.getByText('Programul nu mai există')).toBeVisible()
})

test('nothing is wider than the screen, and what is pressed is large enough for a finger', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await opener(page, 'Oceans').click()
  await expect(page.getByLabel('La piesă')).toBeVisible()
  const problems = await page.evaluate(() => {
    const main = document.querySelector('main')!
    const small = [...document.querySelectorAll('header a, header button, main a, main button, main input')]
      .filter((el) => el.checkVisibility())
      .map((el) => {
        const inside = getComputedStyle(el, '::after')
        const box = (inside.position === 'absolute' ? el.closest('.relative')! : el).getBoundingClientRect()
        return `${el.getAttribute('aria-label') ?? el.textContent}: ${Math.round(box.width)}x${Math.round(box.height)}`
      })
      .filter((text) => text.match(/(\d+)x(\d+)$/)!.slice(1).some((n) => Number(n) < 44))
    return {
      small,
      isWide: main.scrollWidth > main.clientWidth || document.documentElement.scrollWidth > innerWidth,
      headerHeight: document.querySelector('header')!.offsetHeight,
    }
  })
  expect(problems.small).toEqual([])
  expect(problems.isWide).toBe(false)
  expect(problems.headerHeight).toBeLessThan(130)
})

/** The first songs of the long program; an open one is much taller than the others */
const songsUpTo = (count: number) => {
  const data = structuredClone(LONG_PROGRAM)
  const [program] = data['setlist-programs-v1'].state.programs as { items: object[] }[]
  program.items = program.items.slice(0, count)
  return data
}
const LONG = '/program?id=p20&view=fir'
const n = (i: number) => `Cântecul ${String(i).padStart(2, '0')}`
const middleOf = async (target: Locator) => {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Lifts a row, checks that it is under the pointer, and carries it just past the row next to it */
async function dragPast(page: Page, title: string, neighbour: string) {
  const from = await middleOf(page.getByRole('button', { name: `Trage: ${title}` }))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y + 6, { steps: 3 })
  const lifted = page.locator('div.cursor-grabbing')
  await expect(lifted).toBeVisible()
  // Beside a tall open row the others could not find their place
  await expect(thread(page).locator('[aria-expanded=true]')).toHaveCount(0)
  await expect.poll(async () => Math.abs((await middleOf(lifted)).y - from.y - 6)).toBeLessThan(16)
  const to = await middleOf(row(page, neighbour))
  const past = to.y > from.y ? 8 : -8
  await page.mouse.move(from.x, to.y + past, { steps: 10 })
  await page.waitForTimeout(250)
  await page.mouse.up()
}

for (const [where, open, dragged, neighbour, order] of [
  ['above an open row, down past it', 2, 1, 2, [2, 1, 3, 4, 5, 6]],
  ['below an open row, up past it', 2, 3, 2, [1, 3, 2, 4, 5, 6]],
  ['below an open row, away from it', 2, 3, 4, [1, 2, 4, 3, 5, 6]],
  ['above an open row, away from it', 3, 2, 1, [2, 1, 3, 4, 5, 6]],
  ['that is open itself', 2, 2, 3, [1, 3, 2, 4, 5, 6]],
] as const)
  test(`a row is dragged one place: ${where}`, async ({ page }) => {
    await openAs(page, songsUpTo(6), LONG)
    const topOfList = () => thread(page).evaluate((list) => list.getBoundingClientRect().top - list.closest('main')!.getBoundingClientRect().top + list.closest('main > div')!.scrollTop)
    const top = await topOfList()
    await opener(page, n(open)).click()
    await expect(page.getByLabel('La piesă')).toBeVisible()
    await page.getByRole('button', { name: `Trage: ${n(dragged)}` }).scrollIntoViewIfNeeded()
    await dragPast(page, n(dragged), n(neighbour))
    await expect.poll(() => titles(page)).toEqual(order.map(n))
    // Nothing is left of the room made while it was carried
    await expect.poll(async () => Math.abs((await topOfList()) - top)).toBeLessThan(2)
  })

for (const [where, open, dragged, neighbour] of [
  ['in the middle, the open one above', 9, 10, 9],
  ['in the middle, the open one below', 11, 10, 11],
  ['at the end, the open one above', 19, 20, 19],
  ['at the end, the open one below', 20, 19, 20],
] as const)
  test(`a row is dragged one place in a scrolled list: ${where}`, async ({ page }) => {
    await openAs(page, LONG_PROGRAM, LONG)
    await opener(page, n(open)).click()
    await expect(page.getByLabel('La piesă')).toBeVisible()
    await page
      .getByRole('button', { name: `Trage: ${n(dragged)}` })
      .evaluate((el, block) => el.scrollIntoView({ block }), open < dragged ? 'end' as const : 'center' as const)
    await dragPast(page, n(dragged), n(neighbour))
    const [first, second] = [Math.min(open, dragged), Math.max(open, dragged)]
    await expect
      .poll(async () => (await titles(page)).slice(first - 1, second))
      .toEqual([n(second), n(first)])
    await expect(row(page, n(dragged))).toBeInViewport()
  })

for (const [where, open, lifted, keys] of [
  ['above an open row', 2, 1, [['ArrowDown', 2], ['ArrowDown', 3], ['ArrowUp', 2], ['ArrowUp', 1], ['ArrowDown', 2]]],
  ['below an open row', 2, 3, [['ArrowUp', 2], ['ArrowUp', 1], ['ArrowDown', 2], ['ArrowDown', 3], ['ArrowUp', 2]]],
] as const)
  test(`the arrows move a row one place at a time ${where}`, async ({ page }) => {
    await openAs(page, songsUpTo(6), LONG)
    await opener(page, n(open)).click()
    await expect(page.getByLabel('La piesă')).toBeVisible()
    await page.getByRole('button', { name: `Trage: ${n(lifted)}` }).focus()
    await page.keyboard.press('Space')
    await expect(page.getByText(`Ai ridicat „${n(lifted)}”, locul ${lifted} din 6.`)).toBeAttached()
    // The keys are heard a moment after the row is lifted, and each move slides
    await page.waitForTimeout(300)
    for (const [key, place] of keys) {
      await page.keyboard.press(key)
      await expect(page.getByText(`„${n(lifted)}” este pe locul ${place} din 6.`)).toBeAttached()
      await page.waitForTimeout(300)
    }
    await page.keyboard.press('Space')
    await expect.poll(async () => (await titles(page)).indexOf(n(lifted))).toBe(1)
    await expect(page.getByRole('button', { name: `Trage: ${n(lifted)}` })).toBeFocused()
  })

/** Erases a field the way a person does, one letter at a time */
const erase = async (field: Locator) => {
  await field.click()
  await field.press('End')
  for (let i = (await field.inputValue()).length; i > 0; i--) await field.press('Backspace')
  await expect(field).toHaveValue('')
}

const NAME = 'Duminică, 3 ianuarie'
for (const way of ['Escape', 'a click outside', 'Back', 'the other view', 'a reload'])
  test(`a program whose name was erased keeps it after ${way}`, async ({ page }, info) => {
    test.skip(way === 'the other view' && info.project.name === 'telefon', 'the window covers the switch')
    await openAs(page, PROGRAMS, '/acasa')
    await page.goto(FIR)
    await page.getByRole('button', { name: NAME }).click()
    await erase(page.getByLabel('Numele programului'))
    if (way === 'Escape') await page.keyboard.press('Escape')
    if (way === 'a click outside') await page.mouse.click(200, 700)
    if (way === 'Back') await page.goBack()
    if (way === 'the other view') await page.getByRole('link', { name: 'Tablă', exact: true }).click()
    if (way === 'a reload') await page.reload()
    await expect(page.getByLabel('Numele programului')).toHaveCount(0)
    await expect(page.getByText(NAME).first()).toBeVisible()
    expect((await savedProgram(page, 'p1')).title).toBe(NAME)
  })

for (const way of ['closing its row', 'the other view', 'a reload', 'Tab'])
  test(`a moment whose title was erased keeps it after ${way}`, async ({ page }) => {
    await openAs(page, PROGRAMS, FIR)
    await opener(page, 'Predică').click()
    const field = page.getByLabel('Titlu')
    await erase(field)
    if (way === 'closing its row') await thread(page).locator('[aria-expanded=true]').click()
    if (way === 'the other view') await page.getByRole('link', { name: 'Tablă', exact: true }).click()
    if (way === 'a reload') await page.reload()
    if (way === 'Tab') {
      await field.press('Tab')
      await expect(field).toHaveValue('Predică')
    } else await expect(field).toHaveCount(0)
    expect((await savedProgram(page, 'p1')).items[2].title).toBe('Predică')
  })

for (const way of ['Tab', 'the list of songs', 'a reload'])
  test(`a song whose title was erased keeps it after ${way}`, async ({ page }) => {
    await openAs(page, PROGRAMS, '/piesa?id=s1')
    const field = page.getByLabel('Titlu', { exact: true })
    await erase(field)
    if (way === 'Tab') await field.press('Tab')
    if (way === 'the list of songs') await page.goto('/piese')
    if (way === 'a reload') await page.reload()
    if (way !== 'the list of songs') await expect(field).toHaveValue('Oceans')
    expect((await savedSong(page, 's1')).title).toBe('Oceans')
  })

test('a name can be erased and written again', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await page.getByRole('button', { name: NAME }).click()
  const field = page.getByLabel('Numele programului')
  await erase(field)
  await field.pressSequentially('Bobotează')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bobotează')
  await page.keyboard.press('Escape')
  expect((await savedProgram(page, 'p1')).title).toBe('Bobotează')
})

test('after undoing from the message by keyboard, the focus is on the row', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  for (const item of ['Scoate din program', 'Mută mai jos']) {
    await rowMenu(page, 'Oceans', item)
    await undoInMessage(page).focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => titles(page)).toEqual(['Oceans', 'Har', 'Predică'])
    await expect(opener(page, 'Oceans')).toBeFocused()
  }
})

/** The program with the key hint, with another hint or already moved */
const hinted = (more: object, program: object = {}) => {
  const p4 = (PROGRAMS['setlist-programs-v1'].state.programs as { id: string; items: object[] }[]).find((p) => p.id === 'p4')!
  return withPrograms({ ...p4, ...program, items: [{ ...p4.items[0], ...more }] })
}

for (const [keyHint, transpose] of [['E', 2], ['D#', 1]] as const)
  test(`a hint for ${keyHint} is not asked when the row is in that key already`, async ({ page }) => {
    await openAs(page, hinted({ keyHint, transpose }), '/program?id=p4&view=fir')
    await expect(row(page, 'Oceans')).toBeVisible()
    await expect(page.getByText('În lista veche')).toHaveCount(0)
    await opener(page, 'Oceans').click()
    await expect(page.getByLabel('La piesă')).toBeVisible()
    await expect(page.getByText('În lista veche')).toHaveCount(0)
  })

test('the button of a hint names the key that follows', async ({ page }) => {
  await openAs(page, hinted({ keyHint: 'D#' }), '/program?id=p4&view=fir')
  await opener(page, 'Oceans').click()
  await expect(page.getByText('În lista veche scria D#. Folosești Eb?')).toBeVisible()
  await page.getByRole('button', { name: 'Folosește Eb' }).click()
  await expect(page.getByRole('button', { name: 'Tonalitate aici: Eb' })).toBeVisible()
})

for (const keyHint of ['Mi', 'Do'])
  test(`a hint that is no key, ${keyHint}, is said to be none`, async ({ page }) => {
    await openAs(page, hinted({ keyHint }), '/program?id=p4&view=fir')
    await opener(page, 'Oceans').click()
    await expect(page.getByText(`În lista veche scria ${keyHint}. Nu recunosc tonalitatea aceasta.`)).toBeVisible()
    await expect(page.getByText('prin mutare')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Folosește/ })).toHaveCount(0)
  })

test('a copy of a program from Planning Center still says the key was in the plan', async ({ page }) => {
  const source = { kind: 'planning-center', planId: '1', serviceTypeId: '2', lastPulledAt: '' }
  await openAs(page, hinted({}, { source }), '/program?id=p4&view=fir')
  await programMenu(page, 'Duplică')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Listă veche (copie)')
  await expect(row(page, 'Oceans')).toContainText('În plan scrie E.')
  await expect(page.getByText('În lista veche')).toHaveCount(0)
})

test('sharing and PDF say what they leave out', async ({ page }) => {
  await openAs(page, PROGRAMS, FIR)
  await programMenu(page, 'Partajează')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Notițele scrise la piese nu se trimit')
  await expect(dialog).toContainText('fără să poată modifica programul')
  await expect(dialog).toContainText('Linkul conține programul așa cum arată acum')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await programMenu(page, 'PDF')
  await expect(dialog.getByLabel('Notițe, forme și desene de pe tablă')).toBeVisible()
})

test('a program with nothing to share is called a program', async ({ page }) => {
  await openAs(page, withPrograms(newProgram('gol', 'Program gol', null, [])), '/program?id=gol&view=fir')
  await programMenu(page, 'Partajează')
  await expect(page.getByRole('dialog')).toContainText('Programul nu are încă nimic de partajat')
})
