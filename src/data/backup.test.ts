import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_STORAGE_KEY,
  BOARD_WIDGET_KEY,
  CANVAS_KEY,
  CLICK_KEY,
  HUB_KEY,
  LIBRARY_KEY,
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
  PREFS_KEY,
  PROGRAMS_KEY,
} from '@/lib/storageKeys'
import { failOn, installMemoryStorage, snapshot, writtenKeys } from './memoryStorage'

const NOW = new Date(2027, 0, 3, 0, 30)
const PCO_KEY = 'setlist-master-pco-storage'

/** What a page load does: every module starts again, storage stays */
async function openPage() {
  vi.resetModules()
  const [backup, boot, programs, library, hub, click, safe] = await Promise.all([
    import('./backup'),
    import('./boot'),
    import('./useProgramStore'),
    import('@/store/useLibraryStore'),
    import('@/store/useHubStore'),
    import('@/store/useClickStore'),
    import('@/lib/safeStorage'),
  ])
  return { ...backup, ...boot, ...programs, ...library, ...hub, ...click, ...safe }
}

const save = (key: string, state: unknown, version = 0) =>
  localStorage.setItem(key, JSON.stringify({ state, version }))

const program = (id: string, more: object = {}) => ({
  id,
  title: `Program ${id}`,
  date: '2027-01-03',
  details: '',
  items: [
    { id: `${id}-1`, kind: 'song', songId: 's1', transpose: 2, bpm: null, note: 'Încet', transitionAfter: '' },
    { id: `${id}-2`, kind: 'moment', title: 'Predică', durationSec: null, note: '', transitionAfter: '' },
  ],
  source: null,
  lastView: 'fir',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  lastOpenedAt: null,
  ...more,
})
const song = (id: string, more: object = {}) => ({
  id,
  user_id: 'local',
  title: `Piesa ${id}`,
  original_key: 'D',
  tempo: 70,
  time_signature: '4/4',
  chart: '[D]Vers',
  notes: '',
  has_track: false,
  track_url: null,
  created_at: '',
  updated_at: '',
  ...more,
})
const layer = { id: 'l1', song_id: 'p1', type: 'NOTE', content: { text: 'liber' }, x: 0, y: 0, rotation: 0, z_index: 1, is_locked: false }

const OLD_DATA = { songs: [song('v1')], folders: [], boards: [{ id: 'b1', name: 'Joi' }, { id: 'b2', name: 'Vineri' }] }

/** Every key a copy holds, as someone who also used the old version has them */
async function seedAll() {
  save(PROGRAMS_KEY, { programs: [program('p1'), program('p2', { date: null })] })
  // As the migration leaves it
  localStorage.setItem(LIBRARY_KEY, `${JSON.stringify({ state: { songs: [song('s1')], customDraggables: {} }, version: 0 })} \t\n `)
  save(BOARD_WIDGET_KEY, { byBoard: { p1: { visible: true } } })
  save(PREFS_KEY, { format: 'solfege' })
  save(CANVAS_KEY, { layers: [layer] }, 3)
  save(HUB_KEY, { documents: [{ id: 'd1', title: 'Ghid' }] })
  const { DEFAULT_CLICK_CONFIG } = await import('@/lib/click/beatPlan')
  save(CLICK_KEY, { config: DEFAULT_CLICK_CONFIG, presets: [{ id: 'c1', name: 'Rar', config: DEFAULT_CLICK_CONFIG }] })
  save(OLD_LIBRARY_KEY, OLD_DATA)
  save(OLD_ORDER_KEY, { byBoard: {} })
}

const fileWith = (data: unknown, more: object = {}) =>
  JSON.stringify({ app: 'setlistmaster', version: 1, exportedAt: NOW.toISOString(), data, ...more })
const text = (state: unknown, version: unknown = 0) => JSON.stringify({ state, version })
const GOOD = {
  [PROGRAMS_KEY]: text({ programs: [program('p9')] }),
  [LIBRARY_KEY]: text({ songs: [song('s1'), song('s2')], customDraggables: {} }),
}

let page: Awaited<ReturnType<typeof openPage>>
beforeEach(async () => {
  installMemoryStorage()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await seedAll()
  page = await openPage()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The data of a copy as `readBackup` gives it */
function dataOf(file: string): Record<string, unknown> {
  const reading = page.readBackup(file)
  if (!reading.ok) throw new Error(reading.message)
  return reading.data
}

describe('the copy', () => {
  it('is named after the day it is where the user is', () => {
    expect(page.createBackup(NOW).fileName).toBe('setlistmaster-2027-01-03.json')
  })

  it('never contains accounts, Planning Center keys or anything it does not know', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, '"parola"')
    localStorage.setItem(PCO_KEY, '"secret"')
    localStorage.setItem('sb-proiect-auth-token', '"sesiune"')
    localStorage.setItem('setlist-musician-profile-v2', '"poza"')
    const file = await page.createBackup(NOW).blob.text()
    expect(file).not.toMatch(/parola|secret|sesiune|poza/)
    expect(Object.keys(JSON.parse(file).data).sort()).toEqual([...page.BACKUP_KEYS].sort())
  })

  it('can be made from data that cannot be read, but not restored', async () => {
    localStorage.setItem(LIBRARY_KEY, '{rupt')
    const file = await page.createBackup(NOW).blob.text()
    expect(JSON.parse(file).data[LIBRARY_KEY]).toBe('{rupt')
    expect(page.readBackup(file).ok).toBe(false)
  })

  it('has the last changes, also when they did not fit in the browser', async () => {
    page.bootData()
    failOn(PROGRAMS_KEY)
    page.useProgramStore.getState().updateProgram('p1', { title: 'Nume nou' })
    expect(localStorage.getItem(PROGRAMS_KEY)).not.toContain('Nume nou')
    const file = await page.createBackup(NOW).blob.text()
    expect(file).toContain('Nume nou')
    expect(page.readBackup(file)).toMatchObject({ ok: true, programs: 2 })
  })
})

describe('restoring', () => {
  it('brings back exactly what was saved', async () => {
    const before = snapshot()
    const file = await page.createBackup(NOW).blob.text()
    localStorage.clear()
    localStorage.setItem(PCO_KEY, '"cheia de acum"')
    expect(page.readBackup(file)).toMatchObject({ ok: true, programs: 2, songs: 1 })
    expect(page.restoreBackup(dataOf(file))).toEqual({ ok: true })
    expect(snapshot()).toEqual({ ...before, [PCO_KEY]: '"cheia de acum"' })
    page = await openPage()
    expect(page.bootData()).toEqual({ status: 'ready' })
    expect(page.useProgramStore.getState().programs[0].items[0].note).toBe('Încet')
  })

  it('leaves nothing from before that the copy does not have', () => {
    expect(page.restoreBackup(dataOf(fileWith(GOOD)))).toEqual({ ok: true })
    expect(snapshot()).toEqual(GOOD)
  })

  it('ignores keys it does not know', () => {
    const data = dataOf(fileWith({ ...GOOD, [AUTH_STORAGE_KEY]: '"altcineva"', [PCO_KEY]: 5, altceva: {} }))
    expect(page.restoreBackup({ ...data, [AUTH_STORAGE_KEY]: '"altcineva"' })).toEqual({ ok: true })
    expect(snapshot()).toEqual(GOOD)
    expect(writtenKeys()).not.toContain(AUTH_STORAGE_KEY)
  })

  it('accepts a copy saved before the migration, and says how many programs it will make', async () => {
    const old = { [OLD_LIBRARY_KEY]: text(OLD_DATA), [OLD_ORDER_KEY]: text({ byBoard: {} }) }
    const reading = page.readBackup(fileWith(old))
    expect(reading).toMatchObject({ ok: true, programs: 2, songs: 1 })
    page.restoreBackup(dataOf(fileWith(old)))
    expect(snapshot()).toEqual(old)
    page = await openPage()
    expect(page.bootData()).toEqual({ status: 'ready' })
    expect(page.useProgramStore.getState().programs.map((p) => p.title)).toEqual(['Joi', 'Vineri'])
    expect(localStorage.getItem(OLD_LIBRARY_KEY)).toBe(old[OLD_LIBRARY_KEY])
  })

  it.each([PROGRAMS_KEY, CANVAS_KEY, LIBRARY_KEY, OLD_ORDER_KEY])(
    'puts everything back when the space runs out at %s',
    async (key) => {
      const file = await page.createBackup(NOW).blob.text()
      save(PROGRAMS_KEY, { programs: [program('altul')] })
      save(OLD_ORDER_KEY, { byBoard: { x: {} } })
      page.bootData()
      const before = snapshot()
      const data = dataOf(file)
      failOn(key)
      expect(page.restoreBackup(data)).toMatchObject({ ok: false, message: expect.stringContaining('au rămas la loc') })
      expect(snapshot()).toEqual(before)
    }
  )

  it('goes on saving after a restore that did not work', async () => {
    page.bootData()
    const data = dataOf(await page.createBackup(NOW).blob.text())
    failOn(CANVAS_KEY)
    page.restoreBackup(data)
    page.useProgramStore.getState().updateProgram('p1', { title: 'Scris după' })
    expect(localStorage.getItem(PROGRAMS_KEY)).toContain('Scris după')
  })

  it('uses the room of what shrinks before it writes what grows', () => {
    const room = 40_000
    const setItem = localStorage.setItem.bind(localStorage)
    save(CANVAS_KEY, { layers: [{ ...layer, content: 'x'.repeat(30_000) }] }, 3)
    localStorage.setItem = (key, value) => {
      const others = Object.entries(snapshot()).filter(([k]) => k !== key)
      if (others.reduce((sum, [, v]) => sum + v.length, value.length) > room) throw new Error('plin')
      setItem(key, value)
    }
    const large = { ...GOOD, [LIBRARY_KEY]: text({ songs: [song('s1', { chart: 'x'.repeat(30_000) })] }) }
    expect(page.restoreBackup(dataOf(fileWith(large)))).toEqual({ ok: true })
    expect(snapshot()).toEqual(large)
  })
})

describe('until the page is loaded again', () => {
  const editEverything = () => {
    page.useProgramStore.getState().updateProgram('p1', { title: 'Din memorie' })
    page.useLibraryStore.getState().removeSong('s1')
    page.useHubStore.getState().removeDocument('d1')
    page.useClickStore.getState().updateConfig({ bpm: 99 })
  }

  it('this window saves nothing over the restored data', () => {
    page.bootData()
    page.restoreBackup(dataOf(fileWith(GOOD)))
    editEverything()
    expect(snapshot()).toEqual(GOOD)
  })

  it('no other window does either, and it loads itself again', async () => {
    const reload = vi.fn()
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn(), location: { reload } })
    const restoring = page
    // The same storage, with its own copy of every module: another window
    page = await openPage()
    page.bootData()
    const stop = page.watchOtherWindows()
    restoring.watchOtherWindows()
    restoring.restoreBackup(dataOf(fileWith(GOOD)))
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    editEverything()
    expect(snapshot()).toEqual(GOOD)
    stop()
  })
})

describe('a file that cannot be used', () => {
  const withPrograms = (programs: unknown) => ({ ...GOOD, [PROGRAMS_KEY]: text({ programs }) })
  const withItems = (...items: unknown[]) => withPrograms([program('p1', { items })])

  it.each([
    ['empty', '', 'nu a putut fi citit'],
    ['cut short', fileWith(GOOD).slice(0, -20), 'nu a putut fi citit'],
    ['another application', '{"app":"altceva"}', 'nu este o copie'],
    ['a list', '[]', 'nu este o copie'],
    ['nothing', 'null', 'nu este o copie'],
    ['a newer version', fileWith({ altfel: 1 }, { version: 2 }), 'versiune mai nouă'],
    ['a version that is not one', fileWith(GOOD, { version: 'x' }), 'deteriorată'],
    ['no data', fileWith(undefined), 'deteriorată'],
    ['nothing in the data', fileWith({}), 'deteriorată'],
    ['a value that is not text', fileWith({ ...GOOD, [CANVAS_KEY]: { state: {} } }), 'deteriorată'],
    ['a value cut short', fileWith({ ...GOOD, [CANVAS_KEY]: '{"state":' }), 'deteriorată'],
    ['programs that are not a list', fileWith(withPrograms({})), 'deteriorată'],
    ['a program without rows', fileWith(withPrograms([program('p1', { items: undefined })])), 'deteriorată'],
    ['a program without a title', fileWith(withPrograms([program('p1', { title: undefined })])), 'deteriorată'],
    ['a day that is not one', fileWith(withPrograms([program('p1', { date: 'duminică' })])), 'deteriorată'],
    ['an empty row', fileWith(withItems(null)), 'deteriorată'],
    ['a row of no kind', fileWith(withItems({ id: 'x', note: '', transitionAfter: '' })), 'deteriorată'],
    ['programs without songs', fileWith({ [PROGRAMS_KEY]: GOOD[PROGRAMS_KEY] }), 'deteriorată'],
    ['a song without chords', fileWith({ ...GOOD, [LIBRARY_KEY]: text({ songs: [{ id: 's1', title: 'x' }] }) }), 'deteriorată'],
    ['another version of the programs', fileWith({ ...GOOD, [PROGRAMS_KEY]: text({ programs: [] }, 7) }), 'deteriorată'],
    ['boards of another version', fileWith({ ...GOOD, [CANVAS_KEY]: text({ layers: [] }, 2) }), 'deteriorată'],
    ['documents that are not a list', fileWith({ ...GOOD, [HUB_KEY]: text({ documents: 1 }) }), 'deteriorată'],
    ['a click without beats', fileWith({ ...GOOD, [CLICK_KEY]: text({ config: {}, presets: [] }) }), 'deteriorată'],
    ['old data that cannot be read', fileWith({ [OLD_LIBRARY_KEY]: text({ songs: 'x' }) }), 'deteriorată'],
  ])('is refused with a message: %s', (_, file, message) => {
    const before = snapshot()
    expect(page.readBackup(file)).toEqual({ ok: false, message: expect.stringContaining(message) })
    expect(snapshot()).toEqual(before)
  })

  it('is refused by the restore itself too', () => {
    const before = snapshot()
    expect(page.restoreBackup(withPrograms('x')).ok).toBe(false)
    expect(snapshot()).toEqual(before)
  })
})

it('a dump of everything can also be restored, once it can be read', async () => {
  const { rawCopyKeys } = await import('./rawCopy')
  localStorage.setItem(PCO_KEY, '"secret"')
  localStorage.setItem('setlist-ceva-vechi', 'x')
  const file = await page.createBackup(NOW, rawCopyKeys()).blob.text()
  expect(JSON.parse(file).data).toHaveProperty('setlist-ceva-vechi', 'x')
  expect(file).not.toContain('secret')
  expect(page.readBackup(file).ok).toBe(true)
})
