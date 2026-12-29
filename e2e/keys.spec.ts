import { expect, test, type Page } from '@playwright/test'
import { OLD_USER, OLD_USER_FULL, goToBoardLive, openAs } from './support'

const read = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, key)
const library = async (page: Page) => (await read(page, 'setlist-library-v3')).songs
const steps = async (page: Page, id: string) =>
  (await read(page, 'setlist-programs-v1')).programs
    .find((p: { id: string }) => p.id === id)
    .items.map((i: { transpose: number }) => i.transpose)

/** Changes what the app has saved, then opens a path with it */
async function change(page: Page, key: string, edit: string, path: string) {
  await page.evaluate(
    ([k, code]) => {
      const saved = JSON.parse(localStorage.getItem(k)!)
      new Function('state', code)(saved.state)
      localStorage.setItem(k, JSON.stringify(saved))
    },
    [key, edit]
  )
  await page.goto(path)
}

/** Everything written on the stage */
const texts = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((window as any).Konva?.stages[0]?.find('Text') ?? []).map((n: any) => n.text())
  )
const chords = async (page: Page) =>
  (await texts(page)).filter((t) => /^[A-G][#b]?(m|\/[A-G][#b]?)?$/.test(t))

/** b1 with Oceans twice, in D and in E, both on its board */
async function openTwoKeys(page: Page) {
  const user = structuredClone(OLD_USER)
  user['setlist-library-storage-v2'].state.songs[0].lyrics = '[Verse 1]\n[D]Pașii mei pe [A]mal se duc'
  await openAs(page, user, '/acasa')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await change(
    page,
    'setlist-programs-v1',
    `const p = state.programs.find((p) => p.id === 'b1')
     p.items = [p.items[0], { ...p.items[0], id: 'again', transpose: 2 }]`,
    '/program?id=b1&view=tabla'
  )
  await page.getByRole('button', { name: 'Așază piesele pe tablă' }).click()
  await page.getByRole('button', { name: 'Una sub alta' }).click()
  await page.locator('canvas').first().click({ position: { x: 60, y: 420 } })
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'E', 'B'])
}

test('the same song in two keys reads each in its own, on the board and in Live', async ({ page }, info) => {
  await openTwoKeys(page)
  expect(await texts(page)).toEqual(
    expect.arrayContaining(['01  Oceans  (D)  •  66 BPM', '02  Oceans  (E)  •  66 BPM'])
  )

  // The panel changes the chosen row and nothing else
  await page.getByRole('button', { name: 'Oceans', exact: true }).nth(1).click()
  await page.getByRole('button', { name: 'Panoul de aranjare și straturi' }).click()
  const key = page.getByLabel('Tonalitatea în program')
  await expect(key).toHaveValue('E')
  await key.selectOption('F')
  await expect.poll(() => steps(page, 'b1')).toEqual([0, 3])
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'F', 'C'])
  expect((await library(page))[0]).toMatchObject({ original_key: 'D' })
  expect(await steps(page, 'sl1')).toEqual([0, 0])

  // Live opens at the chosen row
  await goToBoardLive(page, 'b1')
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'F', 'C'])
  await expect(page.getByText('2/2')).toBeVisible()
  if (info.project.name === 'telefon') return // The transposition buttons need a wider screen
  await page.getByRole('button', { name: 'Urcă cu un semiton' }).click()
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'F#', 'C#'])
  expect(await steps(page, 'b1')).toEqual([0, 4])
})

test('a shared program keeps both keys of a repeated song', async ({ page }, info) => {
  await openTwoKeys(page)
  if (info.project.name === 'telefon') await page.getByRole('button', { name: 'Mai multe unelte' }).click()
  await page.getByRole(info.project.name === 'telefon' ? 'menuitem' : 'button', { name: 'Partajează' }).click()
  const url = await page.getByLabel(/^Link/).inputValue()
  await page.goto('about:blank')
  await page.goto(url)
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'E', 'B'])
  if (info.project.name === 'telefon') return
  await page.getByRole('button', { name: 'Urcă cu un semiton' }).click()
  await expect.poll(() => chords(page)).toEqual(['Eb', 'Bb', 'E', 'B'])
})

test('a changed chart is offered on the board, and the update can be taken back', async ({ page }) => {
  await openTwoKeys(page)
  const bar = page.getByText('«Oceans» s-a schimbat.')
  await expect(bar).toHaveCount(0)
  await change(
    page,
    'setlist-library-v3',
    `state.songs[0].chart = '[Verse 1]\\n[G]Vers nou pe [A]mal'`,
    '/program?id=b1&view=tabla'
  )
  // One notice for the song, though it is there twice
  await expect(bar).toHaveCount(1)
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'E', 'B'])

  await page.getByRole('button', { name: 'Actualizează', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Modificările făcute direct pe tablă la această piesă se înlocuiesc.')
  await expect(dialog).toContainText('Desenele și notițele tale rămân.')
  await dialog.getByRole('button', { name: 'Renunță' }).click()
  await expect(bar).toBeVisible()

  await page.getByRole('button', { name: 'Actualizează', exact: true }).click()
  await dialog.getByRole('button', { name: 'Actualizează' }).click()
  await expect.poll(() => chords(page)).toEqual(['G', 'A', 'A', 'B'])
  await expect(bar).toHaveCount(0)
  await page.getByRole('button', { name: 'Anulează', exact: true }).click()
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'E', 'B'])
  await expect(bar).toBeVisible()
  await page.getByRole('button', { name: 'Amână actualizarea piesei Oceans' }).click()
  await expect(bar).toHaveCount(0)
})

test('an old drawing is drawn again only when asked, and free text stays', async ({ page }) => {
  const user = structuredClone(OLD_USER_FULL)
  const { layers } = user['setlist-canvas-v3'].state
  layers.push({ ...layers[0], id: 'free', content: { text: 'Notița mea', fontSize: 16, fill: '#1F1F1D' }, y: 620, placementId: undefined } as never)
  await openAs(page, user, '/program?id=sl1&view=tabla')
  await expect.poll(() => texts(page)).toContain('Vers pentru Oceans')
  await expect(page.getByText('s-a schimbat')).toHaveCount(0)
  await page.getByRole('button', { name: 'Opțiuni pentru Oceans' }).click()
  await page.getByRole('menuitem', { name: 'Reașază piesa' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reașază piesa' }).click()
  await expect.poll(() => texts(page)).not.toContain('Vers pentru Oceans')
  expect(await texts(page)).toEqual(expect.arrayContaining(['Notița mea', 'Vers pentru Har', 'Vers pentru Doar pe tablă']))
})

/** Oceans has no key and was last moved by two semitones */
async function openKeyless(page: Page, path: string) {
  await openAs(page, OLD_USER, '/acasa')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await change(page, 'setlist-library-v3', `state.songs[0].original_key = ''`, '/acasa')
  await change(
    page,
    'setlist-programs-v1',
    `for (const p of state.programs) for (const i of p.items) if (i.songId === 's1') i.transpose = 2`,
    path
  )
}

test('a song without a key says so in the bar, instead of the key chosen before', async ({ page }) => {
  await openKeyless(page, '/program?id=b1&view=tabla')
  const bar = page.getByRole('combobox', { name: 'Tonalitatea piesei alese' })
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect(bar).toHaveValue('A')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect(bar).toHaveValue('')
  await expect(page.getByRole('button', { name: /^Ascultă tonalitatea/ })).toBeDisabled()

  await bar.selectOption('G')
  await expect(bar).toHaveValue('G')
  await expect(page.getByTitle(/^Ascultă tonalitatea G/)).toBeVisible()
  // The chords stay where they are: F moved by two is G
  expect((await library(page))[0].original_key).toBe('F')
  expect(await steps(page, 'b1')).toEqual([2, 0])
})

test('a song without a key gets exactly the key chosen when it is added', async ({ page }) => {
  await openKeyless(page, '/program?id=b1&view=tabla')
  await page.getByRole('button', { name: 'Manual' }).click()
  await page.getByLabel('Titlu piesă').fill('Ocea')
  await page.getByRole('button', { name: /Din bibliotecă/ }).click()
  await page.getByLabel('Tonalitate', { exact: true }).selectOption('G')
  await page.getByRole('button', { name: 'Adaugă', exact: true }).click()
  await expect(page.getByTitle(/^Ascultă tonalitatea G/)).toHaveCount(2)
  expect(await steps(page, 'b1')).toEqual([2, 0, 2])
})

test('Live asks for the key of a song that has none before moving it', async ({ page }, info) => {
  test.skip(info.project.name === 'telefon', 'The transposition buttons need a wider screen')
  await openKeyless(page, '/program?id=b1&view=tabla')
  await goToBoardLive(page, 'b1')
  await page.getByRole('button', { name: 'Urcă cu un semiton' }).click()
  await expect(page.getByRole('dialog')).toContainText('În ce tonalitate este „Oceans”?')
  expect(await steps(page, 'b1')).toEqual([2, 0])
  await page.getByRole('button', { name: 'G', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => steps(page, 'b1')).toEqual([3, 0])
  expect((await library(page))[0].original_key).toBe('F')
})

/** Where a chord is on screen; `null` when it is not on the board */
const placeOf = (page: Page, chord: string) =>
  page.evaluate((wanted) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stage = (window as any).Konva.stages[0]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const node = stage.find('Text').findLast((n: any) => n.text() === wanted)
    if (!node) return null
    const box = node.getClientRect()
    const frame = stage.container().getBoundingClientRect()
    return { x: frame.x + box.x + box.width / 2, y: frame.y + box.y + box.height / 2 }
  }, chord)
const panel = (page: Page) => page.getByRole('button', { name: 'Panoul de aranjare și straturi' })

test('a chord pressed or typed is the one that stays on the board', async ({ page }, info) => {
  await openAs(page, OLD_USER, '/program?id=b1&view=tabla')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await panel(page).click()
  await page.getByLabel('Tonalitatea în program').selectOption('A')
  await page.locator('button[draggable]', { hasText: /^A$/ }).first().click()
  await expect.poll(() => chords(page)).toEqual(['A'])
  // The section shows and writes the chords of the key above it
  await page.getByRole('button', { name: /^Verse 1/ }).first().click()
  await expect.poll(() => texts(page)).toContain('[Verse 1]\nA  E  D')
  if (info.project.name === 'telefon') return // The list of songs is under the panel here

  // The layer list says the same, and another chosen song changes nothing
  await page.getByRole('button', { name: /^Straturi/ }).click()
  await expect(page.getByText('Acord A', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Tonalitatea piesei alese' })).toHaveValue('A')
  await page.getByRole('combobox', { name: 'Tonalitatea piesei alese' }).selectOption('C')
  await expect.poll(() => chords(page)).toEqual(['A'])

  // Clear of the list, so that it can be pressed
  await change(page, 'setlist-canvas-v3', `state.layers.forEach((l, i) => { l.x = 700; l.y = 300 + i * 90 })`, '/program?id=b1&view=tabla')
  await expect.poll(() => chords(page)).toEqual(['A'])
  const at = (await placeOf(page, 'A'))!
  await page.mouse.dblclick(at.x, at.y)
  const editor = page.getByLabel('Textul elementului')
  await expect(editor).toHaveValue('A')
  await editor.fill('')
  await editor.pressSequentially('Bbm')
  await expect(editor).toHaveValue('Bbm')
  await editor.press('Enter')
  await expect(editor).toHaveCount(0)
  await expect.poll(() => chords(page)).toEqual(['Bbm'])
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect.poll(() => chords(page)).toEqual(['Bbm'])
})

test('the chord stamp leaves the chord that was chosen', async ({ page }, info) => {
  test.skip(info.project.name === 'telefon', 'The stamp is beyond the edge of the bar')
  await openAs(page, OLD_USER, '/program?id=b1&view=tabla')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await page.getByRole('button', { name: /^Ștampilă Acord/ }).click()
  await page.locator('button:not([draggable])', { hasText: /^F#m$/ }).click()
  await page.locator('canvas').first().click({ position: { x: 800, y: 300 } })
  await expect.poll(() => chords(page)).toEqual(['F#m'])
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect.poll(() => chords(page)).toEqual(['F#m'])
})

test('a song without a key is offered whole keys, also after a minor song', async ({ page }) => {
  await openKeyless(page, '/acasa')
  await change(page, 'setlist-library-v3', `state.songs[2].original_key = 'Am'`, '/program?id=b1&view=tabla')
  const bar = page.getByRole('combobox', { name: 'Tonalitatea piesei alese' })
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect(bar).toHaveValue('Am')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  await expect(bar).toHaveValue('')
  await expect(bar.locator('option')).toHaveCount(25)
  await bar.selectOption({ label: 'G' })
  await expect(bar).toHaveValue('G')
  expect((await library(page))[0].original_key).toBe('F')
})

test('a song placed from the chord studio is told about a changed chart too', async ({ page }, info) => {
  await openAs(page, OLD_USER, '/program?id=b1&view=tabla')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  if (info.project.name === 'telefon') {
    await page.getByRole('button', { name: 'Mai multe unelte' }).click()
    await page.getByRole('menuitem', { name: /Smart Acorduri/ }).click()
  } else await page.getByRole('button', { name: 'Acorduri', exact: true }).click()
  await page.getByRole('button', { name: 'Pune pe Tabla Smart' }).click()
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'G'])
  await expect(page.getByText('«Oceans» s-a schimbat.')).toHaveCount(0)
  await change(page, 'setlist-library-v3', `state.songs[0].chart = '[G]Vers nou'`, '/program?id=b1&view=tabla')
  await expect(page.getByText('«Oceans» s-a schimbat.')).toBeVisible()
})

test('a chord outside any song keeps one key in a shared link', async ({ page }, info) => {
  await openTwoKeys(page)
  await change(
    page,
    'setlist-canvas-v3',
    `state.layers.push({ ...state.layers.find((l) => l.type === 'CHORD'), id: 'loose', content: { chord: 'Gm' },
       x: 1500, y: 100, placementId: undefined, songRef: undefined, programItemId: undefined, groupId: undefined })`,
    '/program?id=b1&view=tabla'
  )
  await expect.poll(() => chords(page)).toHaveLength(5)
  const heard = (await chords(page)).at(-1)
  if (info.project.name === 'telefon') await page.getByRole('button', { name: 'Mai multe unelte' }).click()
  await page.getByRole(info.project.name === 'telefon' ? 'menuitem' : 'button', { name: 'Partajează' }).click()
  const url = await page.getByLabel(/^Link/).inputValue()
  await page.goto('about:blank')
  await page.goto(url)
  await expect.poll(() => chords(page)).toEqual(['D', 'A', 'E', 'B', heard])
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('2/2')).toBeVisible()
  expect(await chords(page)).toEqual(['D', 'A', 'E', 'B', heard])
})

test('a song without a key keeps its flats and sharps on the board, in Live and in a link', async ({ page }, info) => {
  await openTwoKeys(page)
  await change(
    page,
    'setlist-library-v3',
    `state.songs[0].original_key = ''
     state.songs[0].chart = '[Verse 1]\\n[Bb]Pașii mei pe [A#]mal se duc'`,
    '/acasa'
  )
  await change(
    page,
    'setlist-canvas-v3',
    `const written = ['Bb', 'A#', 'Ab', 'Emi7']
     state.layers.filter((l) => l.type === 'CHORD').forEach((l, i) => { l.content.chord = written[i] })
     state.boardKey = 'A'`,
    '/program?id=b1&view=tabla'
  )
  const written = async () => (await texts(page)).filter((t) => /^[A-G][#b]?(mi7)?$/.test(t))
  const wanted = ['Bb', 'A#', 'Bb', 'F#mi7']
  await expect.poll(written).toEqual(wanted)

  await page.getByRole('button', { name: 'Oceans', exact: true }).first().click()
  await page.getByRole('button', { name: 'Panoul de aranjare și straturi' }).click()
  await expect(page.getByRole('button', { name: /^Verse 1/ }).first()).toContainText(/Bb\s+A#/)

  await goToBoardLive(page, 'b1')
  await expect.poll(written).toEqual(wanted)
  await page.goto('/program?id=b1&view=tabla')
  if (info.project.name === 'telefon') await page.getByRole('button', { name: 'Mai multe unelte' }).click()
  await page.getByRole(info.project.name === 'telefon' ? 'menuitem' : 'button', { name: 'Partajează' }).click()
  const url = await page.getByLabel(/^Link/).inputValue()
  await page.goto('about:blank')
  await page.goto(url)
  await expect.poll(written).toEqual(wanted)
})
