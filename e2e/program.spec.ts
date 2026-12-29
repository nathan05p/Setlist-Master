import { expect, test, type Page } from '@playwright/test'
import { OLD_USER, openAs } from './support'

/** Where the seeded data is; the first start copies it to the new key */
const LIBRARY = 'setlist-library-storage-v2'

/** The same user with one more song, in no program. */
const withLooseSong = () => {
  const user = structuredClone(OLD_USER)
  const { songs } = user[LIBRARY].state
  songs.push({ ...songs[0], id: 's4', title: 'Vrednic Ești', original_key: 'E', tempo: 80 })
  return user
}

const keyControl = (page: Page) => page.getByLabel(/^Tonalitatea( în program)?$/)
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
    'setlist-library-v3'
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
  await page.getByRole('link', { name: /Vrednic Ești/ }).click()
  await page.getByRole('button', { name: 'Fă un program cu ea' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vrednic Ești')
  await openPanel(page)
  await expect(keyControl(page)).toHaveValue('E')
  await keyControl(page).selectOption('A')
  // The key belongs to the program; the song keeps its original one
  await expect.poll(() => savedRows(page, 'Vrednic Ești')).toEqual(['Vrednic Ești E 5'])
  expect(await songKeys(page)).toMatchObject({ s1: 'D', s4: 'E' })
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
  await expect.poll(() => savedRows(page, 'Duminică, 3 aug')).toEqual(['Oceans D 0', 'Mărețul Har F 4'])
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

test('the transport bar shows the key of the chosen row', async ({ page }) => {
  const user = structuredClone(OLD_USER)
  const { songs } = user[LIBRARY].state
  songs[2] = { ...songs[2], transpose_steps: 2 } as (typeof songs)[number]
  await openAs(page, user, '/program?id=b1')
  const bar = page.getByRole('combobox', { name: /Tonalitate/ })
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await expect(bar.first()).toHaveValue('B')
  // Pressing it again changes nothing
  await page.getByRole('button', { name: 'Cât de Mare Ești', exact: true }).click()
  await page.waitForTimeout(300)
  await expect(bar.first()).toHaveValue('B')
  await page.getByRole('button', { name: 'Oceans', exact: true }).click()
  // The old row said E, but its chords were always drawn in D
  await expect(bar.first()).toHaveValue('D')
})

test('a transposed board keeps its chords when its songs were in no library, and the bar asks for their key', async ({ page }) => {
  const layer = (id: string, type: string, y: number, content: object) => ({
    id,
    song_id: 'b2',
    type,
    content: { fontSize: 24, fill: '#111111', ...content },
    x: 420,
    y,
    rotation: 0,
    z_index: 1,
    is_locked: false,
    placementId: 'p1',
  })
  const user = structuredClone(OLD_USER) as Record<string, unknown>
  ;(user[LIBRARY] as (typeof OLD_USER)[typeof LIBRARY]).state.boards.push({ id: 'b2', name: 'Tabla veche' })
  user['setlist-canvas-v3'] = {
    state: {
      layers: [
        layer('p1-title', 'TEXT', 260, { text: '01  Doar pe tablă' }),
        layer('p1-c1', 'CHORD', 320, { chord: 'Bb' }),
        layer('p1-c2', 'CHORD', 380, { chord: 'Gm', display_format: 'nashville' }),
      ],
      boardKey: 'Bb',
      boardTranspose: 2,
      boardDisplayFormat: 'letters',
    },
    version: 3,
  }
  await openAs(page, user, '/program?id=b2')
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect.poll(() => textOnBoard(page, 'Doar pe tablă')).not.toBeNull()
  await page.waitForTimeout(300)
  const texts = await page.evaluate(() =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).Konva.stages[0].find('Text').map((n: any) => n.text())
  )
  // The second chord asks for numbers, but without a key it can only be shown in letters
  expect(texts).toEqual(expect.arrayContaining(['C', 'Am']))
  // Nobody knows the key of the song itself, so the bar asks for it
  await expect(page.getByRole('combobox', { name: /Tonalitate/ }).first()).toHaveValue('')
})

test('a row that was in no library gets a song of its own, and the others keep their keys', async ({ page }) => {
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
  await expect.poll(async () => (await savedRows(page, 'Repetiție joi')).at(-1)).toBe('Cântec din Planning Center C -1')
  expect(Object.values(await songKeys(page))).toEqual(['D', 'F', 'A', 'C'])
})

for (const way of ['through Acasă', 'straight'])
  test(`an armed placement does not survive to another program, ${way}`, async ({ page }) => {
    await openAs(page, OLD_USER, '/acasa')
    await page.getByRole('link', { name: 'Duminică, 3 aug' }).click()
    await page.getByRole('button', { name: /Așază tot programul pe tablă/ }).click()
    await expect(page.getByText('dă click oriunde pe tablă')).toBeVisible()
    if (way === 'straight') {
      // As a Planning Center import does, without leaving the screen
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await page.evaluate(() => (window as any).next.router.push('/program?id=b1&view=tabla'))
    } else {
      await page.goBack()
      await page.getByRole('link', { name: 'Repetiție joi' }).click()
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
  await page.getByRole('link', { name: 'Duminică, 3 aug' }).click()
  if (info.project.name === 'telefon') {
    await page.getByRole('button', { name: 'Mai multe unelte' }).click()
    await page.getByRole('menuitem', { name: 'Audio pe tablă' }).click()
  } else {
    await page.getByRole('button', { name: 'Audio', exact: true }).click()
  }
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: 'Repetiție joi' }).click()
  await expect(page.getByRole('button', { name: 'Oceans', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** b1 with its list lower down, so that a placed song stays in the open on a phone too. */
const withRoomOnBoard = () => {
  const user = structuredClone(OLD_USER)
  user['setlist-board-order-v1'].state.byBoard.b1.position = { x: 24, y: 330 }
  return user
}

const row = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true })

const clickText = async (page: Page, text: string) => {
  await expect.poll(() => textOnBoard(page, text)).not.toBeNull()
  const spot = (await textOnBoard(page, text))!
  await page.mouse.click(spot.x, spot.y)
}

test('clicking a song that is still selected makes it the current one again', async ({ page }) => {
  await openAs(page, withRoomOnBoard(), '/program?id=b1')
  await page.getByRole('button', { name: 'Plasează pe tablă Cât de Mare Ești' }).click()
  await clickText(page, 'Stele multe')
  await row(page, 'Oceans').click()
  await expect(row(page, 'Oceans')).toHaveAttribute('aria-current', 'true')
  await clickText(page, 'Stele multe')
  await expect(row(page, 'Cât de Mare Ești')).toHaveAttribute('aria-current', 'true')
  await openPanel(page)
  await keyControl(page).selectOption('B')
  await expect.poll(() => savedRows(page, 'Repetiție joi')).toEqual(['Oceans D 0', 'Cât de Mare Ești A 2'])
})

test('a layer that is still selected in the list makes its song current again', async ({ page }) => {
  await openAs(page, withRoomOnBoard(), '/program?id=b1')
  await page.getByRole('button', { name: 'Plasează pe tablă Cât de Mare Ești' }).click()
  const pickLayer = async () => {
    await openPanel(page)
    await page.getByRole('button', { name: /^Straturi/ }).click()
    await page.getByRole('button', { name: /^Stele multe/ }).click()
    await page.getByRole('button', { name: 'Restrânge panoul din dreapta' }).click()
  }
  await pickLayer()
  await row(page, 'Oceans').click()
  await expect(row(page, 'Oceans')).toHaveAttribute('aria-current', 'true')
  await pickLayer()
  await expect(row(page, 'Cât de Mare Ești')).toHaveAttribute('aria-current', 'true')
})

/** Notes when each click sound is due, to tell what is really playing. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const due: number[] = []
    ;(window as unknown as { clickTimes: number[] }).clickTimes = due
    for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
      const start = proto.start
      proto.start = function (this: AudioScheduledSourceNode, when = 0, ...rest: []) {
        if (!due.length || when - due[due.length - 1] > 0.1) due.push(when)
        return start.call(this, when, ...rest)
      }
    }
  })

/** The tempo of the last two beats. A busy page can delay one, so poll and compare loosely. */
const playedBpm = (page: Page) =>
  page.evaluate(() => {
    const due = (window as unknown as { clickTimes: number[] }).clickTimes
    return due.length < 2 ? 0 : Math.round(60 / (due[due.length - 1] - due[due.length - 2]))
  })

test('a running click keeps its tempo when a layer is selected, not when a row is chosen', async ({
  page,
}) => {
  await listen(page)
  const user = withRoomOnBoard()
  // Far apart, with another meter and without a tempo of its own in the row
  user[LIBRARY].state.songs[2].tempo = 140
  user[LIBRARY].state.songs[2].time_signature = '3/4'
  Object.assign(user['setlist-board-order-v1'].state.byBoard.b1.items[1], { bpm: null, meter: '' })
  await openAs(page, user, '/program?id=b1')
  const tempo = page.getByLabel('Tempo BPM')
  const meter = page.getByLabel('Măsură (Time Signature)')
  await page.getByRole('button', { name: 'Plasează pe tablă Cât de Mare Ești' }).click()
  await row(page, 'Oceans').click()
  await expect(tempo).toHaveValue('66')
  await page.getByTitle('Pornește metronomul direct').click()
  await expect.poll(() => playedBpm(page)).toBeCloseTo(66, -1)

  await clickText(page, 'Stele multe')
  await expect(row(page, 'Cât de Mare Ești')).toHaveAttribute('aria-current', 'true')
  await page.waitForTimeout(2500)
  await expect.poll(() => playedBpm(page)).toBeCloseTo(66, -1)
  await expect(tempo).toHaveValue('66')
  await expect(meter).toHaveValue('4/4')

  await row(page, 'Cât de Mare Ești').click()
  await expect(tempo).toHaveValue('140')
  await expect(meter).toHaveValue('3/4')
  await expect.poll(() => playedBpm(page)).toBeCloseTo(140, -1)

  await row(page, 'Oceans').click()
  await clickText(page, 'Stele multe')
  await expect(tempo).toHaveValue('66')
  await page.getByTitle('Oprește metronomul').click()
  // Stopped, the bar follows the selection
  await expect(tempo).toHaveValue('140')
})

test('stopping the click keeps a tempo set by hand', async ({ page }) => {
  await openAs(page, withRoomOnBoard(), '/program?id=b1')
  const tempo = page.getByLabel('Tempo BPM')
  await expect(tempo).toHaveValue('66')
  await page.getByTitle('+1 BPM').click()
  await page.getByTitle('Pornește metronomul direct').click()
  await page.getByTitle('+1 BPM').click()
  await page.getByTitle('Oprește metronomul').click()
  await page.waitForTimeout(300)
  await expect(tempo).toHaveValue('68')
})

test('moving to a song in Live changes a running click', async ({ page }) => {
  await listen(page)
  const user = structuredClone(OLD_USER)
  user[LIBRARY].state.songs[1].tempo = 140
  await openAs(page, user, '/program?id=sl1&view=tabla')
  await page.getByTitle('Pornește metronomul direct').click()
  await expect.poll(() => playedBpm(page)).toBeCloseTo(66, -1)
  await page.getByRole('link', { name: 'Live' }).click()
  await expect(page.getByRole('button', { name: 'Ieși din Live' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => playedBpm(page)).toBeCloseTo(140, -1)
  await page.keyboard.press('Escape')
  await expect(page.getByTitle('Oprește metronomul')).toBeVisible()
  await expect(page.getByLabel('Tempo BPM')).toHaveValue('140')
  await expect.poll(() => playedBpm(page)).toBeCloseTo(140, -1)
})

/** The songs of a program with their transposition, in order, as they are saved */
const savedRows = (page: Page, title: string) =>
  page.evaluate((wanted) => {
    const read = (key: string) => JSON.parse(localStorage.getItem(key)!).state
    const { songs } = read('setlist-library-v3')
    const program = read('setlist-programs-v1').programs.find(
      (p: { title: string }) => p.title === wanted
    )
    return program?.items.map((i: { songId: string; transpose: number }) => {
      const song = songs.find((s: { id: string }) => s.id === i.songId)
      return [song.title, song.original_key, i.transpose].join(' ').trim()
    })
  }, title)

test('the song list adds, copies, moves and removes songs of the open program', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=b1')
  await page.getByRole('button', { name: 'Manual' }).click()
  await page.getByLabel('Titlu piesă').fill('Cântec nou')
  await page.getByRole('button', { name: 'Adaugă', exact: true }).click()
  // Nobody said its key, so it has none
  await expect
    .poll(() => savedRows(page, 'Repetiție joi'))
    .toEqual(['Oceans D 0', 'Cât de Mare Ești A 0', 'Cântec nou  0'])

  await page.getByRole('button', { name: 'Manual' }).click()
  await page.getByLabel('Titlu piesă').fill('Mărețul')
  await page.getByRole('button', { name: /Din bibliotecă/ }).click()
  await page.getByLabel('Tonalitate', { exact: true }).selectOption('G')
  await page.getByRole('button', { name: 'Adaugă', exact: true }).click()
  await expect.poll(async () => (await savedRows(page, 'Repetiție joi'))[3]).toBe('Mărețul Har F 2')

  await page.getByRole('button', { name: 'Opțiuni pentru Cântec nou' }).click()
  await page.getByRole('menuitem', { name: 'Mută mai sus' }).click()
  await page.getByRole('button', { name: 'Opțiuni pentru Mărețul Har' }).click()
  await page.getByRole('menuitem', { name: 'Elimină piesa' }).click()
  await expect
    .poll(() => savedRows(page, 'Repetiție joi'))
    .toEqual(['Oceans D 0', 'Cântec nou  0', 'Cât de Mare Ești A 0'])

  await page.getByRole('button', { name: 'Programe', exact: true }).click()
  await page.getByRole('button', { name: /Duminică, 3 aug/ }).click()
  await expect.poll(async () => (await savedRows(page, 'Repetiție joi')).length).toBe(5)
  expect(await savedRows(page, 'Duminică, 3 aug')).toEqual(['Oceans D 0', 'Mărețul Har F 0'])
})

test('a program made from a Planning Center plan has its songs in order', async ({ page }) => {
  const plan = {
    id: 'pl1',
    serviceTypeId: 'st1',
    serviceTypeName: 'Duminică',
    title: 'Serviciu',
    dates: '3 ianuarie 2027',
    sortDate: '2027-01-03T10:00:00Z',
  }
  const item = (id: string, title: string, more: object) => ({
    id,
    title,
    itemType: 'song',
    length: '',
    sequence: 1,
    ...more,
  })
  await page.route('**/api/pco*', (route) =>
    route.fulfill({
      json: route.request().url().includes('plan-details')
        ? {
            items: [
              item('i1', 'Cântec din plan', { songId: '7', chordChart: '[C]Primul vers' }),
              item('i2', 'Oceans', { songId: '8', songKey: 'E' }),
            ],
            teams: [],
            planNotes: [],
          }
        : { configured: true, source: 'server', serviceTypes: [], plans: [plan] },
    })
  )
  await openAs(page, OLD_USER, '/acasa')
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Din Planning Center' }).click()
  await page.getByRole('button', { name: /^Importă în SetlistMaster/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3 ianuarie 2027 — Serviciu')
  await expect(row(page, 'Cântec din plan')).toHaveAttribute('aria-current', 'true')
  expect(await savedRows(page, '3 ianuarie 2027 — Serviciu')).toEqual(['Cântec din plan  0', 'Oceans D 2'])
})

test('a song brought from the Planning Center catalog is called new only when it is', async ({ page }) => {
  const plan = { id: 'pl1', serviceTypeId: 'st1', serviceTypeName: 'Duminică', title: 'Serviciu', dates: '3 ianuarie 2027' }
  await page.route('**/api/pco*', (route) => {
    const url = new URL(route.request().url())
    const id = url.searchParams.get('songId')
    const answers: Record<string, object> = {
      status: { configured: true, source: 'server' },
      plans: { serviceTypes: [], plans: [plan] },
      'plan-details': { items: [], teams: [], planNotes: [] },
      songs: { totalCount: 2, songs: [{ id: '7', title: 'Oceans' }, { id: '8', title: 'Cântec din catalog' }] },
      'song-lyrics': { title: id === '7' ? 'Oceans' : 'Cântec din catalog', best: { id: 'a1', chordChart: '[C]Vers' } },
    }
    return route.fulfill({ json: answers[url.searchParams.get('action')!] })
  })
  await openAs(page, OLD_USER, '/program?id=b1')
  await page.getByRole('button', { name: 'Din PCO' }).click()
  await page.getByRole('button', { name: /^Catalog PCO/ }).click()
  const take = page.getByRole('button', { name: 'Extrage în Bibliotecă' })
  await take.nth(0).click()
  await expect(page.getByText('Piesa „Oceans” era deja în SetlistMaster')).toBeVisible()
  await expect(page.getByText('a fost adăugată')).toHaveCount(0)
  await take.nth(1).click()
  await expect(page.getByText(/„Cântec din catalog”.* a fost adăugată/)).toBeVisible()
  expect(Object.keys(await songKeys(page))).toHaveLength(4)
})

test('a minor key asked for a major song stays written on its row', async ({ page }) => {
  await openAs(page, OLD_USER, '/program?id=b1')
  await page.getByRole('button', { name: 'Manual' }).click()
  await page.getByLabel('Titlu piesă').fill('Mărețul')
  await page.getByRole('button', { name: /Din bibliotecă/ }).click()
  await page.getByLabel('Tonalitate', { exact: true }).selectOption('Dm')
  await page.getByRole('button', { name: 'Adaugă', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('setlist-programs-v1')!)
            .state.programs.find((p: { id: string }) => p.id === 'b1')
            .items.at(-1)
      )
    )
    .toMatchObject({ songId: 's2', transpose: 0, keyHint: 'Dm' })
})
