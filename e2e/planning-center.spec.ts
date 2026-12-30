import { expect, test, type Page } from '@playwright/test'
import { enter, openAs, PROGRAMS, savedSongs } from './support'

const DISABLED = 'Importul din Planning Center merge deocamdată doar din versiunea pornită pe calculatorul tău.'
const PICKER = 'Alege un plan din Planning Center'
const DASHBOARD = 'Integrare Planning Center Services'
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
    const planning = page.getByRole('dialog', { name: PICKER })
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

const plan = (id: string, title: string, sortDate: string, more: object = {}) => ({
  id,
  serviceTypeId: 'st1',
  serviceTypeName: 'Serviciu de dimineață',
  title,
  dates: '',
  sortDate,
  ...more,
})
const BOTEZ = plan('pl1', 'Botez', '2027-01-16T22:30:00Z')
const item = (id: string, title: string, more: object = {}) => ({
  id,
  title,
  itemType: 'song',
  length: '',
  sequence: 1,
  ...more,
})
const HEADING = item('h1', 'Închinare', { itemType: 'header' })
const IZVOR = item('i1', 'Izvor', {
  songId: '70',
  arrangementId: '700',
  chartKey: 'D',
  songKey: 'E',
  chordChart: '[Verse 1]\n[D]Apa curge [A]lin',
  description: 'Fără tobe',
})
const SERMON = item('i2', 'Predică', { itemType: 'item', lengthSeconds: 2100 })
const HAR = item('i3', 'Har', { songId: '71', arrangementId: '710', chartKey: 'F', songKey: 'F', chordChart: '[F]Har' })
const NEW_SONG = item('i4', 'Lumină', { songId: '72', arrangementId: '720', songKey: 'G' })

/** Planning Center as this test wants it; what is changed here is answered from then on */
async function church(page: Page) {
  const state = {
    status: { configured: true, source: 'server' } as object,
    plans: [BOTEZ] as object[],
    items: [HEADING, IZVOR, SERMON, HAR] as object[],
    /** Answers that fail, by action */
    broken: new Set<string>(),
    /** Held back until it settles */
    wait: Promise.resolve() as Promise<unknown>,
    calls: [] as string[],
  }
  await page.route('**/api/pco*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    const action = params.get('action')!
    state.calls.push(action)
    if (action === 'plan-details') await state.wait
    if (state.broken.has(action)) return route.abort().catch(() => {})
    const chart = { id: `${params.get('songId')}0`, chordChart: '[G]Lumina vine', lyrics: '', chordChartKey: 'G', keys: [] }
    const answers: Record<string, object> = {
      status: state.status,
      plans: { serviceTypes: [], plans: state.plans },
      'plan-details': { items: state.items, teams: [], planNotes: [] },
      'song-lyrics': { arrangements: [chart], best: chart },
    }
    // The page may be gone, or the window closed
    await route.fulfill({ json: answers[action] }).catch(() => {})
  })
  return state
}

const picker = (page: Page) => page.getByRole('dialog', { name: PICKER })
async function openPicker(page: Page) {
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Din Planning Center' }).click()
  await expect(picker(page)).toBeVisible()
}
const savedPrograms = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('setlist-programs-v1')!).state.programs)
const broughtProgram = async (page: Page) =>
  (await savedPrograms(page)).find((p: { source: { planId: string } | null }) => p.source?.planId === 'pl1')
const rows = (page: Page) => page.getByRole('list', { name: 'Ordinea programului' }).locator('[data-open-row]')
const news = (page: Page) => page.getByRole('region', { name: 'Din Planning Center' })

test('a plan becomes a program, and brought again it opens the same one and offers what is new', async ({ page }) => {
  const pco = await church(page)
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  await picker(page).getByRole('button', { name: /^Botez/ }).click()

  await expect(page).toHaveURL(/view=intrare/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Botez')
  await enter(page, 'Fir')
  await expect(rows(page)).toHaveText(['Izvor', 'Predică', 'Har'])
  await expect(news(page)).toHaveCount(0)
  const made = await broughtProgram(page)
  // Late in the evening there, already the next day here
  expect(made).toMatchObject({ date: '2027-01-17', lastView: 'fir' })
  expect(made.items).toMatchObject([
    { kind: 'song', transpose: 2, note: 'Fără tobe' },
    { kind: 'moment', durationSec: 2100 },
    // The empty one from the library, now with its chart
    { kind: 'song', songId: 's2', transpose: 0 },
  ])
  const songs = await savedSongs(page)
  expect(songs).toHaveLength(4)
  expect(songs.find((s: { id: string }) => s.id === 's2')).toMatchObject({ chart: '[F]Har', original_key: 'F' })
  expect(songs.at(-1)).toMatchObject({ title: 'Izvor', original_key: 'D' })
  expect(songs.at(-1).chart).not.toContain('Fără tobe')

  // The user's own changes
  await rows(page).first().click()
  await page.getByLabel('Doar duminica asta').fill('Încep singur')
  await rows(page).first().click()
  await page.getByRole('button', { name: 'Opțiuni pentru Har' }).click()
  await page.getByRole('menuitem', { name: 'Mută mai sus' }).click()
  await expect(rows(page)).toHaveText(['Izvor', 'Har', 'Predică'])

  pco.items = [HEADING, { ...IZVOR, songKey: 'A', description: 'Altceva' }, NEW_SONG, SERMON, HAR]
  await page.goto('/acasa')
  const before = (await broughtProgram(page)).items
  await openPicker(page)
  await expect(picker(page).getByRole('button', { name: /^Botez/ })).toContainText('Adus deja')
  await picker(page).getByRole('button', { name: /^Botez/ }).click()
  await expect(news(page)).toContainText('Programul era deja adus. În plan mai este „Lumină”.')
  expect((await broughtProgram(page)).items).toEqual(before)
  expect(await savedPrograms(page)).toHaveLength(5)

  await news(page).getByRole('button', { name: 'Adaugă piesele noi (1)' }).click()
  await expect(rows(page)).toHaveText(['Izvor', 'Lumină', 'Har', 'Predică'])
  await expect(rows(page).nth(1)).toBeFocused()
  // The other key of the plan is told, and nothing is changed for it
  await expect(news(page)).toContainText('Altă tonalitate în plan: „Izvor” în A')
  const after = (await broughtProgram(page)).items
  expect([after[0], after[2], after[3]]).toEqual(before)
  expect(before[0]).toMatchObject({ note: 'Încep singur', transpose: 2 })
})

test('what is not wanted stays out, and nothing new is said to be so', async ({ page }) => {
  await church(page)
  await openAs(page, PROGRAMS, '/acasa')
  for (const round of ['first', 'second', 'third']) {
    await openPicker(page)
    await picker(page).getByRole('button', { name: /^Botez/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Botez')
    if (round === 'second') await expect(page.getByText('Planul nu are piese sau momente noi.')).toBeVisible()
    if (round === 'third') break
    if (round === 'second') {
      await page.getByRole('button', { name: 'Opțiuni pentru Predică' }).click()
      await page.getByRole('menuitem', { name: 'Scoate din program' }).click()
      await expect(rows(page)).toHaveText(['Izvor', 'Har'])
    }
    await expect(news(page)).toHaveCount(0)
    await page.goto('/acasa')
  }
  await expect(news(page).getByRole('button', { name: 'Adaugă momentele noi (1)' })).toBeVisible()
  await news(page).getByRole('button', { name: 'Nu acum' }).click()
  await expect(news(page)).toHaveCount(0)
  await expect(rows(page)).toHaveText(['Izvor', 'Har'])
})

test('two presses make one program, and closing midway makes none', async ({ page }) => {
  const pco = await church(page)
  let release = () => {}
  pco.wait = new Promise<void>((resolve) => (release = resolve))
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  const botez = picker(page).getByRole('button', { name: /^Botez/ })
  await botez.click()
  await expect(picker(page).getByRole('status')).toHaveText('Se aduce planul…')
  await page.keyboard.press('Escape')
  await expect(picker(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Adaugă program' })).toBeFocused()
  release()
  await page.waitForTimeout(500)
  expect(await savedPrograms(page)).toHaveLength(4)
  expect(await savedSongs(page)).toHaveLength(3)
  await expect(page).toHaveURL(/acasa/)

  await openPicker(page)
  await botez.dblclick()
  await expect(page).toHaveURL(/view=intrare/)
  expect(await savedPrograms(page)).toHaveLength(5)
  expect(pco.calls.filter((c) => c === 'plan-details')).toHaveLength(2)
})

test('a plan that cannot be brought leaves everything as it was, and can be tried again', async ({ page }) => {
  const pco = await church(page)
  pco.broken.add('plan-details')
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  const botez = picker(page).getByRole('button', { name: /^Botez/ })
  await botez.click()
  await expect(picker(page).getByRole('alert')).toHaveText(
    'Planul „Botez” nu a fost adus. În programele tale nu s-a schimbat nimic. Nu am putut ajunge la Planning Center. Verifică legătura la internet.'
  )
  expect(await savedPrograms(page)).toHaveLength(4)
  expect(await savedSongs(page)).toHaveLength(3)
  pco.broken.clear()
  await botez.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Botez')
})

test('songs that came without their chords are named, and the chords can be asked for again', async ({ page }) => {
  const pco = await church(page)
  pco.items = [IZVOR, NEW_SONG]
  pco.broken.add('song-lyrics')
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  await picker(page).getByRole('button', { name: /^Botez/ }).click()
  await expect(news(page)).toContainText('Nu am putut aduce acordurile pentru 1 piesă: „Lumină”.')
  await news(page).getByRole('button', { name: 'Încearcă din nou' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Acordurile tot nu au putut fi aduse' })).toBeVisible()
  pco.broken.clear()
  await news(page).getByRole('button', { name: 'Încearcă din nou' }).click()
  await expect(news(page)).toHaveCount(0)
  await expect(page.getByText('Am adus acordurile pentru „Lumină”.')).toBeVisible()
  expect((await savedSongs(page)).at(-1)).toMatchObject({ title: 'Lumină', chart: '[G]Lumina vine', original_key: 'G' })
})

test('the plans ahead come first, with their day in Romanian', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'))
  const pco = await church(page)
  pco.plans = [
    plan('p1', 'Crăciun', '2026-12-25T08:00:00Z', { isPast: true }),
    plan('p2', 'Botez', '2027-01-10T08:00:00Z'),
    plan('p3', 'Serviciu de dimineață', '2027-01-03T08:00:00Z'),
    plan('p4', 'Tabără', ''),
  ]
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  const ahead = picker(page).getByRole('region', { name: 'Urmează' }).getByRole('button')
  await expect(ahead).toHaveText([
    'Serviciu de dimineațăDuminică, 3 ianuarie',
    'BotezDuminică, 10 ianuarie · Serviciu de dimineață',
    'TabărăFără dată · Serviciu de dimineață',
  ])
  await expect(picker(page).getByRole('region', { name: 'Trecute' }).getByRole('button')).toHaveText([
    'CrăciunVineri, 25 decembrie · Serviciu de dimineață',
  ])
  for (const box of await Promise.all((await ahead.all()).map((b) => b.boundingBox()))) {
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }

  // By keyboard alone, from the title on
  await expect(picker(page).getByRole('heading', { name: PICKER })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(ahead.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duminică, 3 ianuarie')
})

test('no plans, and no answer, are told apart', async ({ page }) => {
  const pco = await church(page)
  pco.plans = []
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  await expect(picker(page).getByRole('status')).toContainText('Nu ai planuri în Planning Center.')
  pco.broken.add('plans')
  await picker(page).getByRole('button', { name: 'Caută din nou' }).click()
  await expect(picker(page).getByRole('alert')).toHaveText('Nu am putut ajunge la Planning Center. Verifică legătura la internet.')
  await expect(picker(page).getByText('Nu ai planuri')).toHaveCount(0)
  pco.broken.clear()
  pco.plans = [BOTEZ]
  await picker(page).getByRole('button', { name: 'Încearcă din nou' }).click()
  await expect(picker(page).getByRole('button', { name: /^Botez/ })).toBeVisible()
})

test('the keys are asked for only once the server has said it has none', async ({ page }) => {
  const pco = await church(page)
  pco.broken.add('status')
  await openAs(page, PROGRAMS, '/acasa')
  await openPicker(page)
  await expect(picker(page).getByRole('alert')).toContainText('Nu am putut ajunge la Planning Center.')
  await expect(picker(page).getByRole('textbox')).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.goto('/program?id=p1&view=fir')
  await page.getByRole('button', { name: 'Mai multe', exact: true }).last().click()
  await page.getByRole('menuitem', { name: 'Planning Center' }).click()
  const dashboard = page.getByRole('dialog', { name: DASHBOARD })
  await expect(dashboard.getByRole('status')).toContainText('Nu am putut ajunge la Planning Center.')
  await expect(dashboard.getByRole('textbox')).toHaveCount(0)
  pco.broken.clear()
  pco.status = { configured: false, source: 'none' }
  await dashboard.getByRole('button', { name: 'Încearcă din nou' }).click()
  await expect(dashboard.getByRole('button', { name: 'Conectează' })).toBeVisible()

  await page.goto('/acasa')
  await openPicker(page)
  await picker(page).getByLabel('Application ID').fill('id-de-test')
  await picker(page).getByLabel('Secret').fill('secret-de-test')
  pco.status = { configured: true, source: 'custom' }
  await picker(page).getByRole('button', { name: 'Conectează' }).click()
  await expect(picker(page).getByRole('button', { name: /^Botez/ })).toBeVisible()
})

test('the Planning Center window brings a plan in the same way', async ({ page }) => {
  await church(page)
  await openAs(page, PROGRAMS, '/program?id=p1&view=fir')
  await page.getByRole('button', { name: 'Mai multe', exact: true }).last().click()
  await page.getByRole('menuitem', { name: 'Planning Center' }).click()
  const dashboard = page.getByRole('dialog', { name: DASHBOARD })
  await dashboard.getByRole('button', { name: 'Adu în programele mele' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Botez')
  await enter(page, 'Fir')
  await expect(dashboard).toHaveCount(0)
  await expect(rows(page)).toHaveText(['Izvor', 'Predică', 'Har'])
})
