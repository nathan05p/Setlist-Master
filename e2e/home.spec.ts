import { expect, test, type Page } from '@playwright/test'
import { LONG_PROGRAM, OLD_USER, PROGRAMS, newProgram, openAs } from './support'

const NOW = new Date('2026-12-29T10:00:00')

const stored = (page: Page, key: 'setlist-programs-v1' | 'setlist-library-v3') =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, key)

const songTitles = async (page: Page) =>
  (await stored(page, 'setlist-library-v3')).songs.map((s: { title: string }) => s.title)

/** Changes what the app has saved, then opens Acasă with it */
async function change(page: Page, key: string, edit: string) {
  await page.evaluate(
    ([k, code]) => {
      const saved = JSON.parse(localStorage.getItem(k)!)
      new Function('state', code)(saved.state)
      localStorage.setItem(k, JSON.stringify(saved))
    },
    [key, edit]
  )
  await page.goto('/acasa')
}

const list = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

test('a new user creates a program', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await expect(page.getByRole('main').getByRole('button')).toHaveText(['Din Planning Center', 'Program nou', 'Vezi un exemplu'])
  await page.getByRole('button', { name: 'Program nou' }).click()
  await page.getByLabel('Numele programului').fill('Duminică dimineața')
  await page.getByLabel('Data').fill('2027-01-03')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page).toHaveURL(/\/program\?id=.+&view=fir/)
  expect((await stored(page, 'setlist-programs-v1')).programs).toMatchObject([
    { title: 'Duminică dimineața', date: '2027-01-03', items: [] },
  ])
})

test('a double press creates one program and one step back', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await page.getByRole('button', { name: 'Program nou' }).click()
  await page.getByLabel('Numele programului').fill('Duminică dimineața')
  const before = await page.evaluate(() => history.length)
  await page.getByRole('button', { name: 'Creează' }).dblclick()
  await expect(page).toHaveURL(/view=fir/)
  expect((await stored(page, 'setlist-programs-v1')).programs).toHaveLength(1)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
  await page.goBack()
  await expect(page).toHaveURL('/acasa')

  await page.getByRole('button', { name: 'Adaugă program' }).click()
  const name = page.getByLabel('Numele programului')
  await name.fill('Seara')
  await name.evaluate((input: HTMLInputElement) => {
    input.form!.requestSubmit()
    input.form!.requestSubmit()
  })
  await expect(page).toHaveURL(/view=fir/)
  expect((await stored(page, 'setlist-programs-v1')).programs).toHaveLength(2)
})

test('a double press on the example or on the card counts once', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  const before = await page.evaluate(() => history.length)
  await page.getByRole('button', { name: 'Vezi un exemplu' }).dblclick()
  await expect(page).toHaveURL(/view=fir/)
  expect((await stored(page, 'setlist-programs-v1')).programs).toHaveLength(1)
  expect(await songTitles(page)).toHaveLength(2)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)

  // Once open, it is the last program opened, so it is on the card
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Exemplu: program de duminică')
  await page.goBack()
  await page.getByRole('link', { name: 'Continuă pregătirea' }).dblclick()
  await expect(page).toHaveURL(/view=fir/)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
})

test('the next program, what is missing and Live in one press', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'))
  await openAs(page, PROGRAMS, '/acasa')
  const next = page.getByRole('region', { name: 'Programul următor' })
  await expect(next).toContainText('Duminică, 3 ianuarie'); await expect(next).toContainText('peste 5 zile')
  await expect(next.getByRole('link', { name: '1 fără acorduri' })).toBeVisible()
  await next.getByRole('link', { name: 'Live' }).click()
  await expect(page).toHaveURL(/view=live/)
})

test('the example is added only on request and can be deleted', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await expect(page.getByRole('button', { name: 'Vezi un exemplu' })).toBeVisible()
  expect((await stored(page, 'setlist-programs-v1')).programs).toEqual([])
  await page.getByRole('button', { name: 'Vezi un exemplu' }).click()
  await expect(page).toHaveURL(/\/program\?id=.+&view=fir/)

  const { programs } = await stored(page, 'setlist-programs-v1')
  const { songs } = await stored(page, 'setlist-library-v3')
  expect(programs).toHaveLength(1)
  expect(programs[0]).toMatchObject({ title: 'Exemplu: program de duminică', date: null })
  expect(
    programs[0].items.map((i: { kind: string; songId: string; title: string; durationSec: number }) =>
      i.kind === 'song' ? songs.find((s: { id: string }) => s.id === i.songId).title : [i.title, i.durationSec]
    )
  ).toEqual(['Amazing Grace', ['Predică', 2100], 'O, ce veste minunată'])

  await page.goto('/acasa')
  await expect(page.getByRole('main')).toContainText('Exemplu: program de duminică')
  await expect(page.getByRole('main')).toContainText('2 piese')
  await page.getByRole('button', { name: /^Șterge/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Se șterg și piesele exemplului')
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page.getByRole('button', { name: 'Vezi un exemplu' })).toBeVisible()
  expect(await songTitles(page)).toEqual([])
})

test('a changed song of the example stays when the example is deleted', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await page.getByRole('button', { name: 'Vezi un exemplu' }).click()
  await expect(page).toHaveURL(/view=fir/)
  await change(page, 'setlist-library-v3', `state.songs[0].notes = 'Intru încet'`)
  await page.getByRole('button', { name: /^Șterge/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page.getByRole('button', { name: 'Vezi un exemplu' })).toBeVisible()
  expect(await songTitles(page)).toEqual(['Amazing Grace'])
})

test('a song of the example with a recording tied to it stays too', async ({ page }) => {
  await openAs(page, {}, '/acasa')
  await page.getByRole('button', { name: 'Vezi un exemplu' }).click()
  await expect(page).toHaveURL(/view=fir/)
  const { songs } = await stored(page, 'setlist-library-v3')
  await page.goto('/acasa')
  // The same database and store as src/lib/audio/audioStorage.ts
  await page.evaluate(
    (songId) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('setlistmaster-audio-db', 1)
        request.onerror = () => reject(request.error)
        request.onupgradeneeded = () => {
          request.result.createObjectStore('clips', { keyPath: 'id' })
          request.result.createObjectStore('recovery')
        }
        request.onsuccess = () => {
          const tx = request.result.transaction('clips', 'readwrite')
          tx.objectStore('clips').put({ id: 'clip-1', name: 'Repetiție', songId, createdAt: '2026-12-29T10:00:00Z' })
          tx.oncomplete = () => {
            request.result.close()
            resolve()
          }
        }
      }),
    songs[1].id
  )
  await page.getByRole('button', { name: /^Șterge/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Se șterge și piesa exemplului: „Amazing Grace”.')
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).click()
  await expect(page.getByRole('button', { name: 'Vezi un exemplu' })).toBeVisible()
  expect(await songTitles(page)).toEqual(['O, ce veste minunată'])
})

test('the other programs are grouped, and the past ones open on request', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, PROGRAMS, '/acasa')
  await expect(list(page, 'Urmează').getByRole('link')).toHaveText(['Duminică, 10 ianuarie'])
  await expect(list(page, 'Urmează')).toContainText('peste 12 zile')
  await expect(list(page, 'Fără dată').getByRole('link')).toHaveText(['Repetiție joi'])
  await expect(page.getByRole('link', { name: 'Listă veche' })).toHaveCount(0)

  const past = page.getByRole('button', { name: 'Trecute' })
  await expect(past).toHaveAttribute('aria-expanded', 'false')
  await past.focus()
  await page.keyboard.press('Enter')
  await expect(past).toHaveAttribute('aria-expanded', 'true')
  await expect(list(page, 'Trecute')).toContainText('Duminică, 20 decembrie')
  await expect(list(page, 'Trecute').getByText('acum 9 zile', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Listă veche' }).click()
  await expect(page).toHaveURL('/program?id=p4&view=fir')
})

test('what is missing leads to the first song that lacks it', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, PROGRAMS, '/acasa')
  await page.getByRole('link', { name: '1 fără acorduri' }).click()
  await expect(page).toHaveURL('/piesa?id=s2')
  await expect(page.getByRole('heading', { name: 'Har' })).toBeVisible()
  // Without a program ahead, the song without a key belongs to the last one opened
  await change(
    page,
    'setlist-programs-v1',
    `state.programs = state.programs.filter((p) => p.id === 'p3'); state.programs[0].lastOpenedAt = '2026-12-28T10:00:00Z'`
  )
  await page.getByRole('link', { name: '1 fără tonalitate' }).click()
  await expect(page).toHaveURL('/piesa?id=s3')
})

for (const [time, label] of [
  ['2027-01-03T23:50:00', 'azi'],
  ['2027-01-02T00:10:00', 'mâine'],
  ['2026-12-14T12:00:00', 'peste 20 de zile'],
])
  test(`at ${time} the program of 3 January is ${label}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(time))
    await openAs(page, { ...PROGRAMS, 'setlist-programs-v1': only('p1') }, '/acasa')
    await expect(list(page, 'Programul următor').getByText(label, { exact: true })).toBeVisible()
  })

test('a page left open over midnight shows the new day', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T23:58:00') })
  await openAs(page, { ...PROGRAMS, 'setlist-programs-v1': only('p1') }, '/acasa')
  const next = list(page, 'Programul următor')
  await expect(next.getByText('mâine', { exact: true })).toBeVisible()
  await page.clock.fastForward('03:00')
  await expect(next.getByText('azi', { exact: true })).toBeVisible()
  await page.clock.fastForward('24:00:00')
  await expect(next).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Trecute' })).toBeVisible()
})

/** One program of PROGRAMS on its own */
const only = (id: string) => {
  const { state, version } = PROGRAMS['setlist-programs-v1']
  return { state: { programs: state.programs.filter((p) => (p as { id: string }).id === id) }, version }
}

test('with nothing ahead, the last program opened comes first', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-01T10:00:00'))
  await openAs(page, PROGRAMS, '/program?id=p3&view=fir')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Repetiție joi')
  await page.goto('/acasa')
  await expect(list(page, 'Ultimul program deschis')).toContainText('Repetiție joi')
  await expect(list(page, 'Programul următor')).toHaveCount(0)
})

test('a program without songs explains why Live is off', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  const programs = { state: { programs: [newProgram('gol', 'Doar anunțuri', '2026-12-30', [])] }, version: 0 }
  await openAs(page, { ...PROGRAMS, 'setlist-programs-v1': programs }, '/acasa')
  await expect(page.getByRole('button', { name: 'Live' })).toBeDisabled()
  await expect(page.getByText('Adaugă o piesă ca să pornești Live')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Live' })).toHaveCount(0)
})

test('a date added on the card moves the program, from the keyboard too', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, PROGRAMS, '/acasa')
  const add = page.getByRole('button', { name: 'Adaugă data' })
  await add.focus()
  await page.keyboard.press('Enter')
  const date = page.getByLabel('Data pentru „Repetiție joi”')
  await expect(date).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()

  await add.click()
  await date.fill('2027-01-07')
  await date.press('Enter')
  await expect(list(page, 'Urmează').getByRole('link')).toHaveText(['Repetiție joi', 'Duminică, 10 ianuarie'])
  await expect(list(page, 'Fără dată')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Repetiție joi' })).toBeFocused()
  const { programs } = await stored(page, 'setlist-programs-v1')
  expect(programs.find((p: { id: string }) => p.id === 'p3').date).toBe('2027-01-07')
})

test('a past date takes the program to Trecute, and focus with it', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, PROGRAMS, '/acasa')
  await page.getByRole('button', { name: 'Adaugă data' }).click()
  const date = page.getByLabel('Data pentru „Repetiție joi”')
  await date.fill('2026-12-24')
  await date.press('Enter')
  await expect(page.getByText('Îl găsești la Trecute.')).toBeVisible()
  const past = page.getByRole('button', { name: 'Trecute' })
  await expect(past).toBeFocused()
  await expect(past).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(list(page, 'Trecute').getByRole('link')).toHaveText(['Repetiție joi', 'Listă veche'])
})

test('a past date on the last program opened leaves it on the card', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-01T10:00:00'))
  await openAs(page, PROGRAMS, '/program?id=p3&view=fir')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Repetiție joi')
  await page.goto('/acasa')
  await page.getByRole('button', { name: 'Adaugă data' }).click()
  const date = page.getByLabel('Data pentru „Repetiție joi”')
  await date.fill('2027-02-25')
  await date.press('Enter')
  await expect(page.getByText('„Repetiție joi”: joi, 25 februarie.', { exact: true })).toBeVisible()
  await expect(list(page, 'Ultimul program deschis')).toContainText('Joi, 25 februarie')
  await expect(page.getByRole('link', { name: 'Continuă pregătirea' })).toBeFocused()
})

test('focus returns to where it was when a window closes, and is not lost after deleting', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, PROGRAMS, '/acasa')
  const add = page.getByRole('button', { name: 'Adaugă program' })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Numele programului')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(add).toBeFocused()

  const remove = page.getByRole('button', { name: 'Șterge Duminică, 10 ianuarie' })
  await remove.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Piesele rămân')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(remove).toBeFocused()

  await page.keyboard.press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(remove).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  expect(await songTitles(page)).toEqual(['Oceans', 'Har', 'Fără ton'])
})

test('a program needs a name or a date', async ({ page }) => {
  await openAs(page, PROGRAMS, '/acasa')
  await page.getByRole('button', { name: 'Adaugă program' }).click()
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Scrie un nume sau alege o dată.')
  await expect(page.getByLabel('Numele programului')).toBeFocused()
  await page.getByLabel('Data').fill('2027-01-24')
  await page.getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duminică, 24 ianuarie')
})

test('Planning Center opens from the empty screen and from the dialog, without board tools', async ({ page }) => {
  const plan = { id: 'pl1', serviceTypeId: 'st1', serviceTypeName: 'Duminică', title: 'Serviciu', dates: '3 ianuarie 2027' }
  await page.route('**/api/pco*', (route) => {
    const answers: Record<string, object> = {
      status: { configured: true, source: 'server' },
      plans: { serviceTypes: [], plans: [plan] },
      'plan-details': {
        items: [{ id: 'i1', title: 'Cântec din plan', itemType: 'song', length: '', sequence: 1, songId: '7' }],
        teams: [],
        planNotes: [],
      },
    }
    return route.fulfill({ json: answers[new URL(route.request().url()).searchParams.get('action')!] ?? {} })
  })
  await openAs(page, {}, '/acasa')
  const planning = page.getByRole('dialog', { name: 'Integrare Planning Center Services' })
  await page.getByRole('button', { name: 'Din Planning Center' }).click()
  await expect(planning.getByText('Cântec din plan')).toBeVisible()
  await expect(planning.getByTitle(/Smart Acorduri/)).toHaveCount(0)
  await planning.getByTitle('Închide').click()
  await expect(planning).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Din Planning Center' })).toBeFocused()

  await page.getByRole('button', { name: 'Vezi un exemplu' }).click()
  await expect(page).toHaveURL(/view=fir/)
  await page.goto('/acasa')
  const add = page.getByRole('button', { name: 'Adaugă program' })
  await add.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Din Planning Center' }).click()
  await expect(planning.getByText('Cântec din plan')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await planning.getByTitle('Închide').click()
  await expect(planning).toHaveCount(0)
  await expect(add).toBeFocused()
})

test('old programs named after a day stay without a date', async ({ page }) => {
  await openAs(page, OLD_USER, '/acasa')
  await expect(list(page, 'Fără dată').getByRole('link')).toHaveCount(3)
  await expect(list(page, 'Programul următor')).toHaveCount(0)
})

test('twenty songs are counted in correct Romanian', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await openAs(page, LONG_PROGRAM, '/acasa')
  await expect(list(page, 'Programul următor')).toContainText('20 de piese')
})
