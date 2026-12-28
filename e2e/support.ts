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
