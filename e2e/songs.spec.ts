import { expect, test, type Page } from '@playwright/test'
import { PROGRAMS, dataWith, openAs, savedSong, savedSongs } from './support'

const text = (id: string, boardId: string, words: string, more: object = {}) => ({
  id,
  song_id: boardId,
  type: 'TEXT',
  content: { text: words, fontSize: 24, fill: '#1F1F1D' },
  x: 200,
  y: 300,
  rotation: 0,
  z_index: 1,
  is_locked: false,
  ...more,
})

const heading = (page: Page) => page.getByRole('heading', { level: 1 })
const songLinks = (page: Page) => page.getByRole('list', { name: 'Piese' }).getByRole('link')
const chartText = (page: Page) => page.getByLabel('Foaia piesei')
const drawn = (page: Page) =>
  page.evaluate(() =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((window as any).Konva?.stages ?? []).flatMap((s: any) => s.find('Text').map((n: any) => n.text()))
  )

test('notes and chords stay with the song', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  await page.getByLabel('Notițele mele').fill('Intru pe G')
  await page.reload()
  await expect(page.getByLabel('Notițele mele')).toHaveValue('Intru pe G')
})

test('deleting a used song names the programs and removes its rows', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  await page.getByRole('button', { name: 'Șterge piesa' }).click()
  await expect(page.getByRole('dialog')).toContainText('Duminică, 3 ianuarie')
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page).toHaveURL('/piese')
  await expect(songLinks(page)).toHaveCount(2)
  await page.goto('/program?id=p1&view=fir')
  await expect(heading(page)).toHaveText('Duminică, 3 ianuarie')
  await expect(page.getByText('Oceans')).toHaveCount(0)
})

test('an unknown key is shown as unknown', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s3')
  await expect(page.getByRole('button', { name: 'Alege tonalitatea' })).toBeVisible()
})

test('the last characters survive a reload, a change of page and a second window', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const notes = page.getByLabel('Notițele mele')
  await notes.pressSequentially('Încet la final')
  await page.reload()
  await expect(notes).toHaveValue('Încet la final')

  await notes.press('ControlOrMeta+End')
  await notes.pressSequentially('!')
  await page.getByRole('link', { name: 'Acasă' }).click()
  await expect(page).toHaveURL('/acasa')
  expect((await savedSong(page, 's1')).notes).toBe('Încet la final!')

  const other = await page.context().newPage()
  await other.goto('/piesa?id=s1')
  await page.goto('/piesa?id=s1')
  await expect(notes).toHaveValue('Încet la final!')
  await other.getByLabel('Notițele mele').fill('Scris dincolo')
  await expect(notes).toHaveValue('Scris dincolo')
  await page.getByLabel('Tempo (BPM)').fill('71')
  await expect(other.getByLabel('Tempo (BPM)')).toHaveValue('71')
  expect(await savedSong(page, 's1')).toMatchObject({ notes: 'Scris dincolo', tempo: 71 })
})

test('every detail of a song can be written and stays', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s2')
  await page.getByLabel('Titlu').fill('Har nou')
  await expect(heading(page)).toHaveText('Har nou')
  await page.getByLabel('Aranjament').fill('Acustic')
  await page.getByLabel('Temă').fill('Laudă')
  await page.getByLabel('Tempo (BPM)').fill('84')
  await page.getByLabel('Măsură').selectOption('6/8')
  await page.getByLabel('Are negativ / click').check()
  await page.locator('input[type=file][accept*="mp3"]').setInputFiles({
    name: 'har-negativ.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('x'),
  })
  await expect(page.getByText('har-negativ.mp3')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Titlu')).toHaveValue('Har nou')
  await expect(page.getByLabel('Măsură')).toHaveValue('6/8')
  await expect(page.getByText('har-negativ.mp3')).toBeVisible()
  expect(await savedSong(page, 's2')).toMatchObject({
    title: 'Har nou',
    arrangement: 'Acustic',
    theme: 'Laudă',
    tempo: 84,
    time_signature: '6/8',
    has_track: true,
    track_url: 'har-negativ.mp3',
    original_key: 'F',
  })
})

test('a title cannot be left empty, and a tempo that cannot be played is not saved', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  await page.getByLabel('Titlu').fill('')
  await page.getByLabel('Titlu').blur()
  await expect(page.getByLabel('Titlu')).toHaveValue('Oceans')
  await page.getByLabel('Tempo (BPM)').fill('900')
  await page.getByLabel('Tempo (BPM)').blur()
  await expect(page.getByText('Scrie un tempo între 20 și 300.')).toBeVisible()
  expect(await savedSong(page, 's1')).toMatchObject({ title: 'Oceans', tempo: 66 })
  await page.getByLabel('Tempo (BPM)').fill('')
  await expect.poll(async () => (await savedSong(page, 's1')).tempo).toBeNull()
})

test('the original key is corrected without moving chords or programs', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const before = (await savedSong(page, 's1')).chart
  const programs = () => page.evaluate(() => localStorage.getItem('setlist-programs-v1'))
  const rows = await programs()
  await page.getByRole('button', { name: 'Tonalitate originală: D' }).click()
  await expect(page.getByRole('dialog').getByRole('button')).toHaveCount(24)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tonalitate originală: D' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'E', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tonalitate originală: E' })).toBeFocused()
  await expect(page.getByText(/acordurile scrise nu se mută/)).toBeVisible()
  expect(await savedSong(page, 's1')).toMatchObject({ original_key: 'E', chart: before })
  expect(await programs()).toBe(rows)
})

test('the list is searched without diacritics, in titles, charts, keys and programs', async ({ page }) => {
  await openAs(page, dataWith({ s2: { title: 'Ţara de sus', arrangement: 'Pentru coruri' } }), '/piese')
  const search = page.getByRole('searchbox', { name: 'Caută o piesă' })
  await expect(songLinks(page)).toHaveCount(3)
  for (const [query, found] of [
    ['ȚARA', 'Ţara de sus'],
    ['tara', 'Ţara de sus'],
    ['CORURI', 'Ţara de sus'],
    ['pasii mei pe mal', 'Oceans'],
    ['joi', 'Fără ton'],
  ]) {
    await search.fill(query)
    await expect(songLinks(page)).toHaveCount(1)
    await expect(songLinks(page)).toContainText(found)
  }
  await search.fill('D')
  await expect(songLinks(page).first()).toContainText('Oceans')
  await search.fill('nu există așa ceva')
  await expect(page.getByText('Nicio piesă pentru „nu există așa ceva”')).toBeVisible()
  await page.getByRole('button', { name: 'Arată toate piesele' }).click()
  await expect(songLinks(page)).toHaveCount(3)
})

test('the address follows the open song, and the search is still there on the way back', async ({ page }, info) => {
  await openAs(page, PROGRAMS, '/piese')
  await page.getByRole('searchbox').fill('a')
  await songLinks(page).filter({ hasText: 'Oceans' }).click()
  await expect(page).toHaveURL('/piesa?id=s1')
  await expect(heading(page)).toHaveText('Oceans')
  if (info.project.name === 'telefon') {
    await expect(page.getByRole('searchbox')).toBeHidden()
    await page.getByRole('link', { name: 'Toate piesele' }).click()
  } else {
    await expect(songLinks(page).filter({ hasText: 'Oceans' })).toHaveAttribute('aria-current', 'page')
    await songLinks(page).filter({ hasText: 'Har' }).click()
    await expect(page).toHaveURL('/piesa?id=s2')
    await expect(heading(page)).toHaveText('Har')
    await page.goBack()
    await expect(heading(page)).toHaveText('Oceans')
    await page.goBack()
  }
  await expect(page).toHaveURL('/piese')
  await expect(page.getByRole('searchbox')).toHaveValue('a')
})

test('a new song needs only a title, and a double press makes one', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piese')
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Adaugă' }).click()
  await expect(dialog.getByText('Scrie titlul piesei.')).toBeVisible()
  await dialog.getByLabel('Titlul piesei').fill('  oceans ')
  await expect(dialog.getByText('Ai deja o piesă cu acest titlu.')).toBeVisible()
  await dialog.getByLabel('Titlul piesei').fill(' Drum lin ')
  await dialog.getByRole('button', { name: 'Adaugă' }).evaluate((button: HTMLElement) => {
    button.click()
    button.click()
  })
  await expect(page).toHaveURL(/\/piesa\?id=.+/)
  await expect(heading(page)).toHaveText('Drum lin')
  await expect(page.getByRole('button', { name: 'Alege tonalitatea' })).toBeVisible()
  const songs = await savedSongs(page)
  expect(songs).toHaveLength(4)
  expect(songs[3]).toMatchObject({ title: 'Drum lin', original_key: '', tempo: null, chart: '' })
})

test('the first song can be added when there is none', async ({ page }) => {
  await openAs(page, {}, '/piese')
  await expect(page.getByText('Nu ai încă nicio piesă')).toBeVisible()
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  await page.getByLabel('Titlul piesei').fill('Prima')
  await page.keyboard.press('Enter')
  await expect(heading(page)).toHaveText('Prima')
})

test('chords are read by section, or above their words', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const chart = page.getByRole('region', { name: 'Acorduri și versuri' })
  await expect(chart).toContainText(/Verse 1\s*D\s*A\s*G/)
  await expect(chart).not.toContainText('Pașii')
  await chart.getByRole('button', { name: 'Foaia completă' }).click()
  await expect(chart).toContainText('Vântul')
  await expect(chart.getByRole('button', { name: 'Foaia completă' })).toHaveAttribute('aria-pressed', 'true')
})

test('a chart can be pasted as text and is kept exactly', async ({ page }) => {
  const written = '  G      D/F#\nLampa   arde sus\n\n\nRefren:\n| G | D | x2\n'
  await openAs(page, PROGRAMS, '/piesa?id=s2')
  // Without a chart there is nothing to look at yet, so the place to write is open
  await chartText(page).fill(written)
  await page.reload()
  await page.getByRole('button', { name: 'Scrie', exact: true }).click()
  await expect(chartText(page)).toHaveValue(written)
  expect((await savedSong(page, 's2')).chart).toBe(written)
})

test('a chart comes from a text file, and an existing one is replaced only after asking', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s2')
  const input = page.locator('input[type=file][accept*=".txt"]')
  // "Şi [G]ţara", saved by an older Windows
  await input.setInputFiles({
    name: 'vechi.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from([0xaa, 0x69, 0x20, 0x5b, 0x47, 0x5d, 0xfe, 0x61, 0x72, 0x61]),
  })
  await expect(chartText(page)).toHaveValue('Şi [G]ţara')

  const other = { name: 'nou.cho', mimeType: '', buffer: Buffer.from('[C]Alta\r\nfoaie') }
  await input.setInputFiles(other)
  await page.getByRole('dialog').getByRole('button', { name: 'Renunță' }).click()
  await expect(chartText(page)).toHaveValue('Şi [G]ţara')
  await input.setInputFiles(other)
  await page.getByRole('dialog').getByRole('button', { name: 'Înlocuiește' }).click()
  await expect(chartText(page)).toHaveValue('[C]Alta\nfoaie')
  await page.getByRole('button', { name: 'Anulează' }).click()
  await expect(chartText(page)).toHaveValue('Şi [G]ţara')

  await input.setInputFiles({ name: 'poza.txt', mimeType: '', buffer: Buffer.from([0x50, 0x4b, 0, 0]) })
  await expect(page.getByText('„poza.txt” nu este un fișier text.')).toBeVisible()
  await expect(chartText(page)).toHaveValue('Şi [G]ţara')
})

test('directives of an imported file are kept but not shown as words', async ({ page }) => {
  const chart = '{title: Lampa}\n{key: G}\n[G]Lampa arde\n{comment: încet}\nG\n{c: tare}\nSeara vine'
  await openAs(page, dataWith({ s1: { chart } }), '/piesa?id=s1')
  const region = page.getByRole('region', { name: 'Acorduri și versuri' })
  await region.getByRole('button', { name: 'Foaia completă' }).click()
  await expect(region).toContainText('Lampa arde')
  await expect(region).toContainText('Seara')
  await expect(region).not.toContainText('{')
  await region.getByRole('button', { name: 'Scrie' }).click()
  await expect(chartText(page)).toHaveValue(chart)
})

test('the key note says that programs change too, when there are any', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const note = page.getByText('Se schimbă și tonalitatea arătată în programele cu piesa asta.')
  await expect(note).toBeVisible()
  await openAs(page, dataWith({}), '/piese')
  await page.getByRole('button', { name: 'Piesă', exact: true }).click()
  await page.getByLabel('Titlul piesei').fill('Fără program')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fără program')
  await expect(note).toHaveCount(0)
})

test('the programs of a song are listed and open from its sheet', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=s1')
  const used = page.getByRole('region', { name: 'Folosită în' })
  await expect(used.getByRole('link')).toHaveCount(3)
  await used.getByRole('link', { name: 'Duminică, 10 ianuarie' }).click()
  await expect(page).toHaveURL('/program?id=p2&view=intrare')
})

test('the own board of a song opens, stays on that song and leads back', async ({ page }) => {
  const layers = [text('own', 's2', 'Doar pentru Har'), text('p', 'p1', 'Pe tabla programului')]
  await openAs(page, dataWith({}, layers), '/piesa?id=s1')
  await expect(heading(page)).toHaveText('Oceans')
  await expect(page.getByRole('link', { name: 'Tabla piesei' })).toHaveCount(0)
  // Coming from Live must not open the board as a stage
  await page.goto('/program?id=p1&view=live')
  await expect(page.getByRole('button', { name: 'Ieși din Live' })).toBeVisible()
  await page.goto('/piesa?id=s2')
  await page.getByRole('link', { name: 'Tabla piesei' }).click()
  await expect(page).toHaveURL('/piesa?id=s2&view=tabla')
  await expect(heading(page)).toHaveText('Har')
  await expect.poll(() => drawn(page)).toContain('Doar pentru Har')
  expect(await drawn(page)).not.toContain('Pe tabla programului')
  await expect(page.getByRole('navigation', { name: 'Meniu principal' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Live' })).toHaveCount(0)
  await page.reload()
  await expect.poll(() => drawn(page)).toContain('Doar pentru Har')
  await page.getByRole('link', { name: 'Piesa', exact: true }).click()
  await expect(page).toHaveURL('/piesa?id=s2')
  await expect(page.getByLabel('Notițele mele')).toBeVisible()
})

test('deleting a song says what happens to its drawings', async ({ page }) => {
  const layers = [
    text('own', 's1', 'Doar pentru Oceans'),
    text('placed', 'p1', 'Oceans', { songRef: 's1', placementId: 'x' }),
  ]
  await openAs(page, dataWith({}, layers), '/piesa?id=s1')
  await page.getByRole('button', { name: 'Șterge piesa' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Se șterge și tabla ei.')
  await expect(dialog).toContainText('Ce ai așezat pe tablele programelor rămâne.')
  await dialog.getByRole('button', { name: 'Renunță' }).click()
  expect(await savedSongs(page)).toHaveLength(3)
  await page.getByRole('button', { name: 'Șterge piesa' }).click()
  await dialog.getByRole('button', { name: 'Șterge' }).click()
  await expect(page.getByText('„Oceans” a fost ștearsă.')).toBeVisible()
  const left = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('setlist-canvas-v3')!).state.layers.map((l: { id: string }) => l.id)
  )
  expect(left).toEqual(['placed'])
})

test('a missing song says so, also at the address of its board', async ({ page }) => {
  await openAs(page, PROGRAMS, '/piesa?id=nu-exista&view=tabla')
  await expect(heading(page)).toHaveText('Piesa nu mai există')
  await page.getByRole('link', { name: 'Înapoi la piese' }).click()
  await expect(page).toHaveURL('/piese')
})
