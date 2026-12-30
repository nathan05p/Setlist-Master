import type { Page } from '@playwright/test'

const ACCOUNT = {
  id: 'local-e2e',
  name: 'Ana Test',
  email: 'ana@example.test',
  role: 'Music Director',
  isVip: false,
  provider: 'local',
  avatarColor: '#354659',
  createdAt: '2026-12-01T08:00:00.000Z',
  lastLoginAt: '2026-12-01T08:00:00.000Z',
}

/**
 * Opens a path as a signed-in user whose browser already holds the given data.
 * A string is stored as it is, an object as JSON. Reloading keeps what the app wrote since.
 */
/** From the entrance of a program to one of its two views */
export const enter = (page: Page, view: 'Fir' | 'Tablă') =>
  page.getByRole('navigation', { name: 'Vederea programului' }).locator(`a[href*="view=${view === 'Fir' ? 'fir' : 'tabla'}"]`).click()

export async function openAs(page: Page, storage: Record<string, unknown>, path: string) {
  const entries = Object.entries({
    'setlist-auth-store-v1': {
      state: { currentAccount: ACCOUNT, savedAccounts: [ACCOUNT] },
      version: 0,
    },
    ...storage,
  }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)])

  await page.addInitScript((seed) => {
    // The script also runs on about:blank, where storage is not available
    if (!location.protocol.startsWith('http') || sessionStorage.getItem('e2e-seeded')) return
    sessionStorage.setItem('e2e-seeded', '1')
    for (const [key, value] of seed) localStorage.setItem(key, value)
  }, entries)
  await page.goto(path)
}

/** `next dev`, not a finished build */
export const isOnDevServer = async (page: Page) =>
  (await (await page.request.get('/acasa')).text()).includes('/_next/static/development/') ||
  (await page.request.get('/_next/static/chunks/main-app.js')).ok()

/** Live that follows the board: the one opened from Tablă */
export async function goToBoardLive(page: Page, id: string) {
  await page.goto(`/program?id=${id}&view=tabla`)
  await page.getByRole('link', { name: 'Live' }).click()
  await page.getByTestId('live-title').waitFor()
}

/** Real titles, invented lyrics. */
const song = (id: string, title: string, key: string, tempo: number, lyrics: string) => ({
  id,
  user_id: 'u1',
  title,
  tempo,
  time_signature: '4/4',
  original_key: key,
  has_track: false,
  theme: 'Închinare',
  lyrics,
  structure: [{ id: `${id}-v1`, name: 'Verse 1', progression: `${key}  A  G`, lyrics: '' }],
  track_url: null,
  created_at: '',
  updated_at: '',
})

const setlist = (id: string, name: string, details: string, songIds: string[]) => ({
  id,
  user_id: 'u1',
  folder_id: 'f1',
  name,
  event_date: null,
  details,
  created_at: '',
  songIds,
})

const row = (id: string, title: string, songKey: string, bpm: number, librarySongId: string) => ({
  id,
  title,
  songKey,
  bpm,
  meter: '4/4',
  librarySongId,
})

/** Browser data as the app wrote it before programs existed: two setlists and one free board. */
export const OLD_USER = {
  'setlist-library-storage-v2': {
    state: {
      songs: [
        song('s1', 'Oceans', 'D', 66, '[Verse 1]\nPașii mei pe mal se duc\nVântul bate lin spre nuc'),
        song('s2', 'Mărețul Har', 'F', 70, '[Verse 1]\nDimineața vine iar\nPeste dealul din hotar'),
        song('s3', 'Cât de Mare Ești', 'A', 72, '[Verse 1]\nStele multe s-au aprins\nPeste câmpul necuprins'),
      ],
      folders: [
        {
          id: 'f1',
          user_id: 'u1',
          name: 'Programe Biserică',
          parent_id: null,
          created_at: '',
          setlists: [
            setlist('sl1', 'Duminică, 3 aug', 'Serviciu de dimineață • 10:00', ['s1', 's2']),
            setlist('sl2', 'Duminică, 10 aug', 'Seară de închinare', ['s3']),
          ],
        },
      ],
      boards: [{ id: 'b1', name: 'Repetiție joi' }],
      customDraggables: {},
    },
    version: 0,
  },
  'setlist-board-order-v1': {
    state: {
      byBoard: {
        b1: {
          items: [row('r1', 'Oceans', 'E', 66, 's1'), row('r2', 'Cât de Mare Ești', 'A', 72, 's3')],
          visible: true,
          collapsed: false,
          locked: false,
          position: { x: 24, y: 84 },
          activeItemId: 'r1',
          sourceLabel: 'Repetiție',
        },
      },
    },
    version: 0,
  },
}

/** A song the way the board holds it: a title, its chords and a line of lyrics. */
const drawing = (
  key: string,
  board: string,
  title: string,
  x: number,
  chords: string[],
  songRef?: string
) => {
  const layer = (id: string, type: string, content: object, dx: number, dy: number) => ({
    id: `${key}-${id}`,
    song_id: board,
    type,
    content,
    x: x + dx,
    y: 460 + dy,
    rotation: 0,
    z_index: 1,
    is_locked: false,
    placementId: key,
    ...(songRef && { songRef }),
  })
  return [
    layer('title', 'TEXT', { text: `01  ${title}`, fontSize: 24, fill: '#1F1F1D' }, 0, 0),
    ...chords.map((chord, i) => layer(`ch${i}`, 'CHORD', { chord, fontSize: 18 }, i * 90, 50)),
    layer('text', 'TEXT', { text: `Vers pentru ${title}`, fontSize: 16, fill: '#1F1F1D' }, 0, 90),
  ]
}

/**
 * Everything the old app could hold: a setlist without a board (sl2), a board with its own order
 * (sl1, against its setlist), a song that is only drawn, the same title with other chords (b1),
 * a row in another key, a transposed song and a song with a board of its own (s3).
 */
export const OLD_USER_FULL = {
  'setlist-library-storage-v2': {
    state: {
      songs: [
        song('s1', 'Oceans', 'D', 66, '[Verse 1]\n[D]Pașii mei pe [A]mal se duc\n[G]Vântul bate lin spre nuc'),
        song('s2', 'Har', 'F', 70, '[Verse 1]\n[F]Dimineața vine [Bb]iar\nPeste dealul din hotar'),
        {
          ...song('s3', 'Cât de Mare Ești', 'A', 72, '[Verse 1]\n[A]Stele multe s-au a[E/G#]prins'),
          transpose_steps: 2,
        },
      ],
      folders: [
        {
          id: 'f1',
          user_id: 'u1',
          name: 'Programe Biserică',
          parent_id: null,
          created_at: '',
          setlists: [
            setlist('sl1', 'Duminică, 3 aug', 'Serviciu de dimineață • 10:00', ['s1', 's2']),
            setlist('sl2', 'Duminică, 10 aug', 'Seară de închinare', ['s3', 's1']),
          ],
        },
      ],
      boards: [{ id: 'b1', name: 'Repetiție joi' }],
      customDraggables: {},
    },
    version: 0,
  },
  'setlist-board-order-v1': {
    state: {
      byBoard: {
        sl1: {
          items: [row('r1', 'Har', 'F', 70, 's2'), row('r2', 'Oceans', 'E', 66, 's1')],
          visible: true,
          collapsed: false,
          locked: false,
          position: { x: 24, y: 84 },
          activeItemId: 'r1',
          sourceLabel: 'Repetiție',
        },
        b1: {
          items: [
            { ...row('r3', 'Oceans', 'G', 72, 's1'), chordChart: '[Verse 1]\n[Em]Altă cale [C]spre izvor' },
            row('r4', 'Cât de Mare Ești', 'A', 72, 's3'),
          ],
          visible: true,
          collapsed: false,
          locked: false,
          position: { x: 24, y: 84 },
          activeItemId: 'r3',
          sourceLabel: 'Repetiție',
        },
      },
    },
    version: 0,
  },
  'setlist-canvas-v3': {
    state: {
      layers: [
        ...drawing('p1', 'sl1', 'Oceans', 60, ['D', 'A', 'G'], 's1'),
        ...drawing('p2', 'sl1', 'Har', 700, ['F', 'Bb'], 's2'),
        ...drawing('p3', 'sl1', 'Doar pe tablă', 1340, ['C', 'Am']),
        ...drawing('p4', 'b1', 'Oceans', 60, ['Em', 'C'], 's1'),
        ...drawing('p5', 'b1', 'Cât de Mare Ești', 700, ['A', 'E/G#'], 's3'),
        ...drawing('p6', 's3', 'Cât de Mare Ești', 60, ['A', 'F#m'], 's3'),
      ],
    },
    version: 3,
  },
}

const SAVED_AT = '2026-12-15T09:00:00.000Z'

/** The same data the way the app keeps it since programs exist. */
const newSong = (id: string, title: string, key: string, tempo: number | null, chart: string) => ({
  id,
  user_id: 'local',
  title,
  original_key: key,
  tempo,
  time_signature: '4/4',
  chart,
  notes: '',
  has_track: false,
  track_url: null,
  created_at: SAVED_AT,
  updated_at: SAVED_AT,
})

const songRow = (id: string, songId: string, more: { keyHint?: string } = {}) => ({
  id,
  kind: 'song',
  songId,
  transpose: 0,
  bpm: null,
  note: '',
  transitionAfter: '',
  ...more,
})

const moment = (id: string, title: string, durationSec: number) => ({
  id,
  kind: 'moment',
  title,
  durationSec,
  note: '',
  transitionAfter: '',
})

export const newProgram = (id: string, title: string, date: string | null, items: object[]) => ({
  id,
  title,
  date,
  details: '',
  items,
  source: null,
  lastView: 'fir',
  createdAt: SAVED_AT,
  updatedAt: SAVED_AT,
  lastOpenedAt: null,
})

const saved = (songs: object[], programs: object[]) => ({
  'setlist-library-v3': { state: { songs, customDraggables: {} }, version: 0 },
  'setlist-programs-v1': { state: { programs }, version: 0 },
})

/** Seen on 29 December 2026: two programs ahead, one without a date and one in the past. */
export const PROGRAMS = saved(
  [
    newSong(
      's1',
      'Oceans',
      'D',
      66,
      '[Verse 1]\n[D]Pașii mei pe [A]mal se duc\n[G]Vântul bate lin spre nuc\n\n[Chorus]\n[Bm]Valul [G]vine, valul [D]trece'
    ),
    newSong('s2', 'Har', 'F', 70, ''),
    newSong('s3', 'Fără ton', '', null, '[Verse 1]\n[G]Lampa arde [C]în fereastră\nNoaptea-i lungă și albastră'),
  ],
  [
    newProgram('p1', 'Duminică, 3 ianuarie', '2027-01-03', [
      songRow('p1-1', 's1'),
      songRow('p1-2', 's2'),
      moment('p1-3', 'Predică', 2100),
    ]),
    newProgram('p2', 'Duminică, 10 ianuarie', '2027-01-10', [songRow('p2-1', 's1')]),
    newProgram('p3', 'Repetiție joi', null, [songRow('p3-1', 's3')]),
    newProgram('p4', 'Listă veche', '2026-12-20', [songRow('p4-1', 's1', { keyHint: 'E' })]),
  ]
)

const LONG_CHART = ['Verse 1', 'Chorus', 'Verse 2', 'Chorus', 'Bridge', 'Chorus']
  .map(
    (name) =>
      `[${name}]\n[G]Drumul trece [C]peste deal\n[D]Apa curge [G]lângă mal\n[Em]Norii pleacă [C]către zări\n[D]Vântul cântă [G]prin cărări`
  )
  .join('\n\n')

/** A long service: 20 songs of 6 sections each. */
export const LONG_PROGRAM = saved(
  Array.from({ length: 20 }, (_, i) =>
    newSong(`long${i + 1}`, `Cântecul ${String(i + 1).padStart(2, '0')}`, 'G', 60 + i * 4, LONG_CHART)
  ),
  [
    newProgram(
      'p20',
      'Seară de cântări',
      '2027-01-03',
      Array.from({ length: 20 }, (_, i) => songRow(`p20-${i + 1}`, `long${i + 1}`))
    ),
  ]
)

export const LIBRARY = 'setlist-library-v3'
export const SONGS = PROGRAMS[LIBRARY].state.songs as Record<string, unknown>[]

/** The usual data, with other fields for some songs and with some layers drawn */
export const dataWith = (songs: Record<string, object>, layers: object[] = []) => ({
  ...PROGRAMS,
  [LIBRARY]: {
    state: { songs: SONGS.map((s) => ({ ...s, ...songs[s.id as string] })), customDraggables: {} },
    version: 0,
  },
  'setlist-canvas-v3': { state: { layers }, version: 3 },
})

export const savedSongs = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state.songs, LIBRARY)
export const savedSong = async (page: Page, id: string) =>
  (await savedSongs(page)).find((s: { id: string }) => s.id === id)

/** Notes when each click sound is due, to tell what is really playing. */
export const listen = (page: Page) =>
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
export const playedBpm = (page: Page) =>
  page.evaluate(() => {
    const due = (window as unknown as { clickTimes: number[] }).clickTimes
    return due.length < 2 ? 0 : Math.round(60 / (due[due.length - 1] - due[due.length - 2]))
  })
