import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Program, SongItem } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { row as songRow } from '@/domain/testData'
import { buildStructuredSetlistLayers } from '@/lib/smartChords'
import {
  BOARD_WIDGET_KEY,
  CANVAS_KEY,
  LIBRARY_KEY,
  OLD_LIBRARY_KEY,
  OLD_ORDER_KEY,
  PREFS_KEY,
  PROGRAMS_KEY,
  WORKSPACE_STORAGE_KEY,
} from '@/lib/storageKeys'
import { failOn, installMemoryStorage, snapshot, writtenKeys } from './memoryStorage'

const NEW_KEYS = [PROGRAMS_KEY, LIBRARY_KEY, BOARD_WIDGET_KEY]

/** What a page load does: every module starts again, storage stays */
async function openPage() {
  vi.resetModules()
  const [boot, programs, prefs, canvas, old] = await Promise.all([
    import('./boot'),
    import('./useProgramStore'),
    import('./usePrefsStore'),
    import('@/store/useCanvasStore'),
    import('./oldData'),
  ])
  return { ...boot, ...programs, ...prefs, ...canvas, ...old }
}

const read = (key: string) => JSON.parse(localStorage.getItem(key)!)
const save = (key: string, state: unknown, version = 0) =>
  localStorage.setItem(key, JSON.stringify({ state, version }))
const programs = (): Program[] => read(PROGRAMS_KEY).state.programs
const songRows = (id: string) => programs().find((p) => p.id === id)!.items as SongItem[]

const song = (id: string, title: string, key: string, lyrics: string) => ({
  id,
  user_id: 'u1',
  title,
  tempo: 70,
  time_signature: '4/4',
  original_key: key,
  has_track: false,
  lyrics,
  structure: null,
  track_url: null,
  created_at: '',
  updated_at: '',
})
const setlist = (id: string, name: string, songIds: string[]) => ({
  id,
  user_id: 'u1',
  folder_id: 'f1',
  name,
  event_date: null,
  details: null,
  created_at: '',
  songIds,
})
const layer = (id: string, board: string, type: string, content: unknown, over = {}) => ({
  id,
  song_id: board,
  type,
  content,
  x: 0,
  y: 0,
  rotation: 0,
  z_index: 1,
  is_locked: false,
  ...over,
})
/** A song as the board places it: its title and one chord */
const placed = (key: string, board: string, title: string, x: number, songRef?: string) => [
  layer(`${key}-title`, board, 'TEXT', { text: `01  ${title}  (D)`, fontSize: 24 }, { x, placementId: key, songRef }),
  layer(`${key}-ch`, board, 'CHORD', { chord: 'D' }, { x, y: 40, placementId: key, songRef }),
]

const LAYERS = [
  // Drawn right to left, so that reading order differs from the order of the layers
  ...placed('p3', 'sl1', 'Doar pe tablă', 3000),
  ...placed('p2', 'sl1', 'Oceans', 1500, 's1'),
  ...placed('p1', 'sl1', 'Har', 0, 's2'),
  layer('n1', 'sl1', 'NOTE', { text: 'liber' }, { x: 5000 }),
  layer('n2', 'b9', 'NOTE', { text: 'altă tablă' }),
]
const tied = (layers: { programItemId?: string }[]) => layers.filter((l) => l.programItemId).length
const savedTies = () => tied(read(CANVAS_KEY).state.layers)

const WIDGET = { visible: true, collapsed: true, locked: false, position: { x: 7, y: 9 }, activeItemId: 'r2' }

function seedOldUser() {
  save(OLD_LIBRARY_KEY, {
    songs: [song('s1', 'Oceans', 'D', '[D]Ape'), song('s2', 'Har', 'F', '[F]Har')],
    folders: [
      {
        id: 'f1',
        user_id: 'u1',
        name: 'Programe',
        parent_id: null,
        created_at: '',
        setlists: [setlist('sl1', 'Duminică, 3 aug', ['s1', 's2']), setlist('sl2', 'Duminică, 10 aug', ['s2'])],
      },
    ],
    boards: [],
    customDraggables: { momente: ['Colectă'] },
  })
  save(OLD_ORDER_KEY, {
    byBoard: {
      sl1: {
        ...WIDGET,
        items: [
          { id: 'r1', title: 'Har', songKey: 'F', bpm: 70, meter: '4/4', librarySongId: 's2' },
          { id: 'r2', title: 'Oceans', songKey: 'D', bpm: 70, meter: '4/4', librarySongId: 's1' },
        ],
        sourceLabel: 'Repetiție',
      },
    },
  })
  save(CANVAS_KEY, { layers: LAYERS, backgroundStyle: 'dark', boardKey: 'E' }, 3)
  save(WORKSPACE_STORAGE_KEY, { currentSongId: 's1', currentSetlistId: 'sl2', currentBoardId: null }, 1)
  return snapshot()
}

let consoleError: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  installMemoryStorage()
  // Every failure is also logged for whoever investigates it
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  consoleError.mockRestore()
  vi.unstubAllGlobals()
})

describe('first start of an existing user', () => {
  it('migrates once and never writes the old keys', async () => {
    const old = seedOldUser()
    const page = await openPage()
    expect(page.bootData()).toEqual({ status: 'ready' })
    expect(programs().map((p) => p.id)).toEqual(['sl1', 'sl2', 'b9'])
    page.useProgramStore.getState().removeProgram('sl1')
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    expect(programs().map((p) => p.id)).toEqual(['sl2', 'b9'])
    for (const key of [OLD_LIBRARY_KEY, OLD_ORDER_KEY, WORKSPACE_STORAGE_KEY]) {
      expect(localStorage.getItem(key)).toBe(old[key])
    }
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('keeps the order of the board, then the songs that are only drawn', async () => {
    seedOldUser()
    const page = await openPage()
    page.bootData()
    const { songs } = read(LIBRARY_KEY).state
    const titleOf = (row: SongItem) => songs.find((s: { id: string }) => s.id === row.songId).title
    expect(songRows('sl1').map(titleOf)).toEqual(['Har', 'Oceans', 'Doar pe tablă'])
    expect(page.useProgramStore.getState().programs).toEqual(programs())
    expect(programs().filter((p) => p.lastOpenedAt).map((p) => p.id)).toEqual(['sl2'])
  })

  it('saves each key the way its store reads it, the programs last', async () => {
    seedOldUser()
    const page = await openPage()
    const before = writtenKeys().length
    page.bootData()
    expect(writtenKeys().slice(before)).toEqual([LIBRARY_KEY, BOARD_WIDGET_KEY, CANVAS_KEY, PROGRAMS_KEY])
    expect(read(LIBRARY_KEY)).toEqual({
      state: { songs: expect.any(Array), customDraggables: { momente: ['Colectă'] } },
      version: 0,
    })
    expect(read(BOARD_WIDGET_KEY)).toEqual({
      state: { byBoard: { sl1: { ...WIDGET, sourceLabel: 'Repetiție' } } },
      version: 0,
    })
    expect(read(PROGRAMS_KEY)).toEqual({ state: { programs: expect.any(Array) }, version: 0 })
  })

  it('ties each drawing to its row and changes nothing else on the boards', async () => {
    seedOldUser()
    const before = read(CANVAS_KEY)
    const page = await openPage()
    page.bootData()
    const drawnOnly = songRows('sl1')[2].id
    const rowOf: Record<string, string> = { p1: 'r1', p2: 'r2', p3: drawnOnly }
    expect(read(CANVAS_KEY)).toEqual({
      ...before,
      state: {
        ...before.state,
        layers: LAYERS.map((l) => {
          const key = (l as { placementId?: string }).placementId
          return key ? { ...JSON.parse(JSON.stringify(l)), programItemId: rowOf[key] } : l
        }),
      },
    })
  })

  it('ties two drawings of one song, as the app really places them, to a row each', async () => {
    seedOldUser()
    const item = (id: string) => ({ id, title: 'Oceans', songKey: 'D', meter: '4/4', librarySongId: 's1' })
    save(OLD_ORDER_KEY, { byBoard: { sl2: { items: [item('r1'), item('r2')] } } })
    const { layers } = buildStructuredSetlistLayers({
      boardId: 'sl2',
      startX: 0,
      startY: 0,
      direction: 'horizontal',
      startZ: 1,
      songs: [1, 2].map((order) => ({ ...item(`r${order}`), order, bpm: null, chordChart: '[D]Ape' })),
    })
    save(CANVAS_KEY, { layers }, 3)
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    expect(songRows('sl2').map((r) => r.id)).toEqual(['r1', 'r2'])
    const titles = read(CANVAS_KEY).state.layers.filter((l: { id: string }) => l.id.endsWith('-title'))
    expect(titles.map((l: { programItemId?: string }) => l.programItemId)).toEqual(['r1', 'r2'])
  })

  it('shows the tied drawings on an open board and does not lose them at the next save', async () => {
    seedOldUser()
    const page = await openPage()
    expect(page.useCanvasStore.persist.hasHydrated()).toBe(true)
    page.bootData()
    expect(tied(page.useCanvasStore.getState().layers)).toBe(6)
    page.useCanvasStore.getState().updateLayer('n1', { x: 1 })
    expect(savedTies()).toBe(6)
  })

  it('keeps the ties when another window migrated after this one had read the boards', async () => {
    seedOldUser()
    const here = await openPage()
    const there = await openPage()
    expect(there.bootData()).toEqual({ status: 'ready' })
    expect(here.bootData()).toEqual({ status: 'ready' })
    expect(tied(here.useCanvasStore.getState().layers)).toBe(6)
    here.useCanvasStore.getState().updateLayer('n1', { x: 1 })
    expect(savedTies()).toBe(6)
  })

  // Read with the code from before the rows had their own keys
  const READ_BEFORE = {
    letters: ['p3-ch: E', 'p2-ch: F', 'p1-ch: D', 'p4-ch: E', 'loose1: G#m/B', 'p5-ch: E', 'loose2: C', 'loose3: b5', 'p6-ch: D', 'loose4: G'],
    nashville: ['p3-ch: b7', 'p2-ch: 1', 'p1-ch: D', 'p4-ch: b7', 'loose1: 2m/4', 'p5-ch: b7', 'loose2: b5', 'loose3: b5', 'p6-ch: D', 'loose4: G'],
    solfege: ['p3-ch: Mi', 'p2-ch: Fa', 'p1-ch: D', 'p4-ch: Mi', 'loose1: Sol#m/Si', 'p5-ch: Mi', 'loose2: Do', 'loose3: b5', 'p6-ch: D', 'loose4: G'],
  }
  // The one difference: songs without a key were numbered from the last key of the board, and now
  // read in letters
  const KEYLESS_IN_NUMBERS: Record<string, string> = { 'p3-ch': 'E', 'p5-ch': 'E', loose2: 'C', loose3: 'C' }

  it.each(['letters', 'nashville', 'solfege'] as const)('shows every chord as before, in %s', async (boardDisplayFormat) => {
    seedOldUser()
    const library = read(OLD_LIBRARY_KEY).state
    library.songs[0].transpose_steps = 3
    library.songs[1].display_format = 'letters'
    library.boards = [{ id: 'b9', name: 'Repetiție' }]
    save(OLD_LIBRARY_KEY, library)
    const order = read(OLD_ORDER_KEY).state
    order.byBoard.sl1.items.push({ id: 'r3', title: 'Din plan', songKey: 'E', bpm: null, meter: '4/4' })
    save(OLD_ORDER_KEY, order)
    const chord = (id: string, board: string, text: string, content = {}) =>
      layer(id, board, 'CHORD', { chord: text, ...content }, { x: 9000, y: -500 })
    const layers = [
      ...LAYERS,
      ...placed('p4', 'sl1', 'Din plan', 4500),
      chord('loose1', 'sl1', 'F#m/A'),
      ...placed('p5', 'b9', 'Fără bibliotecă', 0),
      chord('loose2', 'b9', 'Bb'),
      chord('loose3', 'b9', 'Bb', { display_format: 'nashville' }),
      ...placed('p6', 'sl2', 'Har', 0, 's2'),
      chord('loose4', 'sl2', 'G'),
    ]
    const board = { boardKey: 'E', boardTranspose: 2, boardDisplayFormat }
    save(CANVAS_KEY, { layers, ...board }, 3)

    const page = await openPage()
    const [{ createChordLabeler, keyRowsOf }, { openProgram }, { useWorkspaceStore }, { useLibraryStore }] = await Promise.all([
      import('@/lib/boardSongs'),
      import('@/features/program/programSession'),
      import('@/store/useWorkspaceStore'),
      import('@/store/useLibraryStore'),
    ])
    expect(page.bootData()).toEqual({ status: 'ready' })
    const canvas = page.useCanvasStore.getState()
    const songs = useLibraryStore.getState().songs
    const labels = ['sl1', 'b9', 'sl2'].flatMap((id) => {
      openProgram(id)
      const program = programs().find((p) => p.id === id)!
      const onBoard = canvas.layers.filter((l) => l.song_id === id)
      const label = createChordLabeler(onBoard, {
        songs,
        rows: keyRowsOf(songsForProgram(program, songs)),
        // The row that was chosen on the first board
        activeSongId: id === 'sl1' ? songRows('sl1')[2].songId : useWorkspaceStore.getState().currentSongId,
        board: canvas,
      })
      return onBoard.filter((l) => l.type === 'CHORD').map((l) => `${l.id}: ${label(l)}`)
    })
    const expected = READ_BEFORE[boardDisplayFormat].map((read) => {
      const [id] = read.split(': ')
      const isInNumbers = boardDisplayFormat === 'nashville' || id === 'loose3'
      return isInNumbers && KEYLESS_IN_NUMBERS[id] ? `${id}: ${KEYLESS_IN_NUMBERS[id]}` : read
    })
    expect(labels).toEqual(expected)
  })

  it('does not rewrite boards that have no songs on them', async () => {
    seedOldUser()
    save(CANVAS_KEY, { layers: LAYERS.filter((l) => l.type === 'NOTE') }, 3)
    const before = localStorage.getItem(CANVAS_KEY)
    const page = await openPage()
    expect(page.bootData().status).toBe('ready')
    expect(localStorage.getItem(CANVAS_KEY)).toBe(before)
    expect(writtenKeys().filter((k) => k === CANVAS_KEY)).toHaveLength(2) // both by the test
  })

  it('keeps a used example without a saved library, and lists boards that only hold notes', async () => {
    save(CANVAS_KEY, { layers: [layer('n', 'sl1', 'NOTE', { text: 'x' })] }, 3)
    const { bootData, readOldData } = await openPage()
    expect(readOldData()).toEqual({ library: null, order: {}, drawn: { sl1: [] }, boardTranspose: 0, openProgramId: null })
    expect(bootData().status).toBe('ready')
    expect(programs().map((p) => p.id)).toEqual(['sl1'])
  })
})

describe('when something goes wrong', () => {
  it.each([PROGRAMS_KEY, LIBRARY_KEY, BOARD_WIDGET_KEY, CANVAS_KEY])(
    'changes nothing when saving %s fails',
    async (key) => {
      const before = seedOldUser()
      const page = await openPage()
      failOn(key)
      const result = page.bootData()
      expect(result).toEqual({ status: 'failed', message: expect.stringContaining('nu au fost modificate') })
      expect(snapshot()).toEqual(before)
      expect(page.useProgramStore.getState().programs).toEqual([])
      expect(page.useCanvasStore.getState().layers.some((l) => l.programItemId)).toBe(false)
    }
  )

  it('leaves no way to save an empty app after a failure', async () => {
    const before = seedOldUser()
    const page = await openPage()
    failOn(LIBRARY_KEY)
    page.bootData()
    page.useProgramStore.getState().createProgram({ title: 'x' })
    expect(snapshot()).toEqual(before)
  })

  it.each([
    ['library', OLD_LIBRARY_KEY],
    ['order', OLD_ORDER_KEY],
    ['boards', CANVAS_KEY],
  ])('reports an unreadable old %s instead of starting empty', async (_, key) => {
    for (const damaged of ['{rupt', '', 'null', '[]', '{"state":null}', '{"version":0}']) {
      seedOldUser()
      localStorage.setItem(key, damaged)
      const before = snapshot()
      expect((await openPage()).bootData()).toMatchObject({ status: 'failed' })
      expect(snapshot()).toEqual(before)
    }
  })

  it.each([
    [OLD_LIBRARY_KEY, { songs: {} }],
    [OLD_LIBRARY_KEY, { songs: [], folders: 'x' }],
    [OLD_ORDER_KEY, { byBoard: [] }],
    [OLD_ORDER_KEY, { byBoard: { sl1: { items: 'x' } } }],
    [CANVAS_KEY, { layers: {} }],
    [CANVAS_KEY, { layers: LAYERS }], // saved under version 0
  ])('reports content of the wrong kind in %s', async (key, state) => {
    seedOldUser()
    save(key, state)
    expect((await openPage()).bootData()).toMatchObject({ status: 'failed' })
    expect(NEW_KEYS.map((k) => localStorage.getItem(k))).toEqual([null, null, null])
  })

  it('does not stop for damage that holds no content', async () => {
    seedOldUser()
    localStorage.setItem(WORKSPACE_STORAGE_KEY, '{rupt')
    localStorage.setItem(PREFS_KEY, '{rupt')
    const page = await openPage()
    expect(page.bootData()).toEqual({ status: 'ready' })
    expect(page.usePrefsStore.getState().liveLevel).toBe('acorduri')
  })

  it('reports blocked storage', async () => {
    const page = await openPage()
    vi.stubGlobal('localStorage', undefined)
    expect(page.bootData().status).toBe('failed')
  })
})

describe('when taking back a failed migration also fails', () => {
  it('still takes back what it can, and the next start migrates everything', async () => {
    const old = seedOldUser()
    const page = await openPage()
    const { setItem, removeItem } = localStorage
    failOn(PROGRAMS_KEY)
    localStorage.setItem = (key, value) => {
      setItem(key, value)
      // The boards can be saved once, then never put back
      if (key === CANVAS_KEY) failOn(CANVAS_KEY)
    }
    localStorage.removeItem = (key) => {
      if (key === LIBRARY_KEY) throw new Error('blocat')
      removeItem(key)
    }
    expect(page.bootData()).toMatchObject({ status: 'failed' })
    expect([PROGRAMS_KEY, BOARD_WIDGET_KEY].map((k) => localStorage.getItem(k))).toEqual([null, null])
    expect(localStorage.getItem(LIBRARY_KEY)).not.toBeNull()
    expect([OLD_LIBRARY_KEY, OLD_ORDER_KEY].map((k) => localStorage.getItem(k))).toEqual([
      old[OLD_LIBRARY_KEY],
      old[OLD_ORDER_KEY],
    ])
    // Nothing on the boards differs except the ties
    const untied = read(CANVAS_KEY).state.layers.map((l: object) => ({ ...l, programItemId: undefined }))
    expect(untied).toEqual(JSON.parse(old[CANVAS_KEY]).state.layers)

    const left = snapshot()
    installMemoryStorage()
    for (const [key, value] of Object.entries(left)) localStorage.setItem(key, value)
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    expect(read(LIBRARY_KEY).state.songs).toHaveLength(3)
    const ties = read(CANVAS_KEY).state.layers.flatMap((l: { programItemId?: string }) => l.programItemId ?? [])
    expect(new Set(ties)).toEqual(new Set(songRows('sl1').map((r) => r.id)))
  })
})

describe('two windows migrating at the same instant', () => {
  /** Runs once, right after this window saves the key */
  const afterSaving = (key: string, run: () => void) => {
    const { setItem } = localStorage
    localStorage.setItem = (k, value) => {
      setItem(k, value)
      if (k !== key) return
      localStorage.setItem = setItem
      run()
    }
  }

  it('gives way to a window that finished while this one was still reading', async () => {
    seedOldUser()
    const [here, there] = [await openPage(), await openPage()]
    const { getItem } = localStorage
    localStorage.getItem = (key) => {
      if (key === WORKSPACE_STORAGE_KEY) {
        localStorage.getItem = getItem
        there.bootData()
        finished = snapshot()
      }
      return getItem(key)
    }
    let finished = {}
    expect(here.bootData()).toEqual({ status: 'ready' })
    expect(finished).toHaveProperty([PROGRAMS_KEY])
    expect(snapshot()).toEqual(finished)
    expect(here.useProgramStore.getState().programs).toEqual(programs())
  })

  it.each([LIBRARY_KEY, BOARD_WIDGET_KEY, CANVAS_KEY])(
    'gives way to a window that finished right after this one saved %s',
    async (key) => {
      seedOldUser()
      const [here, there] = [await openPage(), await openPage()]
      let finished = {}
      afterSaving(key, () => {
        there.bootData()
        finished = snapshot()
      })
      expect(here.bootData()).toEqual({ status: 'ready' })
      expect(finished).toHaveProperty([PROGRAMS_KEY])
      expect(snapshot()).toEqual(finished)
    }
  )

  it('puts back the library of the window that finished, if it had written over it', async () => {
    seedOldUser()
    const [here, there] = [await openPage(), await openPage()]
    there.bootData()
    const finished = snapshot()
    // The other window has saved everything but the programs when this one starts
    localStorage.removeItem(PROGRAMS_KEY)
    afterSaving(LIBRARY_KEY, () => {
      expect(localStorage.getItem(LIBRARY_KEY)).not.toBe(finished[LIBRARY_KEY])
      localStorage.setItem(PROGRAMS_KEY, finished[PROGRAMS_KEY])
    })
    expect(here.bootData()).toEqual({ status: 'ready' })
    expect(snapshot()).toEqual(finished)
  })

  it('leaves its own library in place when the other window saved one that it could not see', async () => {
    seedOldUser()
    const [here, there] = [await openPage(), await openPage()]
    const { setItem } = localStorage
    // The other window does everything between this one's look at the key and its write
    localStorage.setItem = (key, value) => {
      localStorage.setItem = setItem
      there.bootData()
      setItem(key, value)
    }
    expect(here.bootData()).toEqual({ status: 'ready' })
    expect(read(LIBRARY_KEY).state.songs.map((s: { title: string }) => s.title)).toContain('Oceans')
    expect(here.useProgramStore.getState().programs).toEqual(programs())
  })

  it('takes back only its own values after a failure', async () => {
    const old = seedOldUser()
    const page = await openPage()
    failOn(PROGRAMS_KEY)
    const theirs = '{"state":{"songs":[],"customDraggables":{}},"version":0}'
    afterSaving(LIBRARY_KEY, () => localStorage.setItem(LIBRARY_KEY, theirs))
    expect(page.bootData()).toMatchObject({ status: 'failed' })
    expect(snapshot()).toEqual({ ...old, [LIBRARY_KEY]: theirs })
  })
})

describe('after an interrupted migration', () => {
  it('runs again from the old keys, with fresh ties', async () => {
    seedOldUser()
    ;(await openPage()).bootData()
    // As if the page had closed just before the last write
    localStorage.removeItem(PROGRAMS_KEY)
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    const rowIds = songRows('sl1').map((r) => r.id)
    const ties = read(CANVAS_KEY).state.layers.flatMap((l: { programItemId?: string }) => l.programItemId ?? [])
    expect(new Set(ties)).toEqual(new Set(rowIds))
    expect(read(LIBRARY_KEY).state.songs).toHaveLength(3)
  })

  it('does not double the songs it had made, when there is no old library', async () => {
    save(CANVAS_KEY, { layers: placed('p', 'sl1', 'Cântec nou', 0) }, 3)
    ;(await openPage()).bootData()
    const first = read(LIBRARY_KEY)
    localStorage.removeItem(PROGRAMS_KEY)
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    expect(read(LIBRARY_KEY)).toEqual(first)
    const made = first.state.songs.find((s: { title: string }) => s.title === 'Cântec nou')
    expect(songRows('sl1').map((r) => r.songId)).toContain(made.id)
  })

  it('never empties a library when there is no old data to run again from', async () => {
    save(LIBRARY_KEY, { songs: [{ id: 's1', title: 'A mea' }], customDraggables: {} })
    const before = localStorage.getItem(LIBRARY_KEY)
    const page = await openPage()
    failOn(PROGRAMS_KEY)
    expect(page.bootData().status).toBe('failed')
    expect(localStorage.getItem(LIBRARY_KEY)).toBe(before)
  })

  it('adds to a library that has no old one behind it, even with drawings on a board', async () => {
    save(LIBRARY_KEY, { songs: [{ id: 'nou', title: 'A mea' }], customDraggables: { momente: ['x'] } })
    save(CANVAS_KEY, { layers: placed('p', 'sl1', 'Mărețul Har', 0, '4') }, 3)
    expect((await openPage()).bootData()).toEqual({ status: 'ready' })
    const { songs, customDraggables } = read(LIBRARY_KEY).state
    expect(songs.map((s: { id: string }) => s.id)).toEqual(['nou', '1', '2', '4'])
    expect(customDraggables).toEqual({ momente: ['x'] })
  })
})

describe('later starts', () => {
  it('starts a new user empty, and marks it so that later songs are safe', async () => {
    const page = await openPage()
    expect(page.bootData()).toEqual({ status: 'ready' })
    expect(programs()).toEqual([])
    expect(read(LIBRARY_KEY).state).toEqual({ songs: [], customDraggables: {} })
    save(LIBRARY_KEY, { songs: [{ id: 's1' }], customDraggables: {} })
    expect((await openPage()).bootData().status).toBe('ready')
    expect(read(LIBRARY_KEY).state.songs).toHaveLength(1)
  })

  it('saves the boards of someone who has none yet', async () => {
    const { useCanvasStore } = await openPage()
    useCanvasStore.getState().setGridSnap(true)
    expect(read(CANVAS_KEY)).toMatchObject({ state: { layers: [], gridSnap: true }, version: 3 })
  })

  it('reads the programs back', async () => {
    const first = await openPage()
    first.bootData()
    const id = first.useProgramStore.getState().createProgram({ title: 'Joi', items: [songRow('r', 's')] })
    const second = await openPage()
    expect(second.bootData()).toEqual({ status: 'ready' })
    expect(second.useProgramStore.getState().programs).toMatchObject([{ id, title: 'Joi', items: [{ id: 'r' }] }])
  })

  it.each([
    [PROGRAMS_KEY, '{rupt'],
    [PROGRAMS_KEY, ''],
    [PROGRAMS_KEY, '{"state":{},"version":0}'],
    [PROGRAMS_KEY, '{"state":{"programs":{}},"version":0}'],
    [PROGRAMS_KEY, '{"state":{"programs":[null]},"version":0}'],
    [PROGRAMS_KEY, '{"state":{"programs":[{"id":"a"}]},"version":0}'],
    [PROGRAMS_KEY, '{"state":{"programs":[]},"version":7}'],
    [LIBRARY_KEY, '{rupt'],
    [LIBRARY_KEY, '{"state":{"songs":7},"version":0}'],
    [LIBRARY_KEY, '{"state":{"songs":[]},"version":7}'],
    [LIBRARY_KEY, null],
    [CANVAS_KEY, '{rupt'],
    [CANVAS_KEY, ''],
    [CANVAS_KEY, 'null'],
    [CANVAS_KEY, '{"state":{},"version":3}'],
    [CANVAS_KEY, '{"state":{"layers":{}},"version":3}'],
    [CANVAS_KEY, '{"state":{"layers":[null]},"version":3}'],
    [CANVAS_KEY, '{"state":{"layers":[]},"version":9}'],
  ])('reports damage in %s (%s) and never writes over it', async (key, damaged) => {
    seedOldUser()
    ;(await openPage()).bootData()
    if (damaged === null) localStorage.removeItem(key)
    else localStorage.setItem(key, damaged)
    const before = snapshot()
    const page = await openPage()
    if (key === CANVAS_KEY) {
      // The shared view uses this store too, and never waits for bootData
      page.useCanvasStore.getState().setGridSnap(true)
      page.useCanvasStore.getState().setStageConfig({ position: { x: 1, y: 1 } })
      expect(snapshot()).toEqual(before)
    }
    expect(page.bootData()).toEqual({ status: 'failed', message: expect.stringContaining('nu au fost modificate') })
    page.useProgramStore.getState().createProgram({ title: 'x' })
    expect(snapshot()).toEqual(before)
  })

  it('keeps the preferences', async () => {
    const first = await openPage()
    first.bootData()
    expect(first.usePrefsStore.getState()).toMatchObject({
      format: 'letters',
      liveLevel: 'acorduri',
      liveFontScale: 1,
      clickSound: false,
    })
    first.usePrefsStore.getState().set({ format: 'solfege', clickSound: true })
    expect(read(PREFS_KEY).state).toEqual({
      format: 'solfege',
      liveLevel: 'acorduri',
      liveFontScale: 1,
      clickSound: true,
    })
    const second = await openPage()
    second.bootData()
    expect(second.usePrefsStore.getState()).toMatchObject({ format: 'solfege', clickSound: true })
  })
})

describe('two windows', () => {
  const changedElsewhere = (key: string | null) =>
    window.dispatchEvent(Object.assign(new Event('storage'), { key }))

  it('reads again what the other window saved, until told to stop', async () => {
    vi.stubGlobal('window', new EventTarget())
    const here = await openPage()
    here.bootData()
    const stop = here.watchOtherWindows()
    const there = await openPage()
    there.bootData()

    const id = there.useProgramStore.getState().createProgram({ title: 'Din cealaltă' })
    changedElsewhere('altceva')
    changedElsewhere(null)
    expect(here.useProgramStore.getState().programs).toEqual([])
    changedElsewhere(PROGRAMS_KEY)
    expect(here.useProgramStore.getState().programs.map((p) => p.id)).toEqual([id])

    there.usePrefsStore.getState().set({ liveFontScale: 2 })
    changedElsewhere(PREFS_KEY)
    expect(here.usePrefsStore.getState().liveFontScale).toBe(2)

    localStorage.setItem(PROGRAMS_KEY, '{"state":{"programs":null},"version":0}')
    changedElsewhere(PROGRAMS_KEY)
    expect(here.useProgramStore.getState().programs.map((p) => p.id)).toEqual([id])

    stop()
    there.useProgramStore.getState().removeProgram(id)
    changedElsewhere(PROGRAMS_KEY)
    expect(here.useProgramStore.getState().programs).toHaveLength(1)
  })

  it('shows the boards as the other window left them, with the work here still in hand', async () => {
    vi.stubGlobal('window', new EventTarget())
    seedOldUser()
    const here = await openPage()
    here.bootData()
    here.watchOtherWindows()
    const there = await openPage()
    there.bootData()

    const mine = here.useCanvasStore.getState
    mine().updateLayer('n1', { x: 1 })
    mine().updateLayer('n2', { x: 2 })
    changedElsewhere(null)
    there.useCanvasStore.persist.rehydrate()
    mine().setCurrentTool('pencil')
    mine().setStageConfig({ scale: 2, position: { x: 30, y: 40 } })
    mine().selectLayers(['n1', 'n2'])
    there.useCanvasStore.getState().removeLayer('n1')

    const before = writtenKeys().length
    changedElsewhere(CANVAS_KEY)
    expect(mine().layers).toEqual(read(CANVAS_KEY).state.layers)
    expect(mine()).toMatchObject({
      currentTool: 'pencil',
      stageScale: 2,
      stagePosition: { x: 30, y: 40 },
      selectedLayerIds: ['n2'],
    })
    // Undo would put this window's old copy of the board over the other window's work
    expect(Object.keys(mine().history)).toEqual(['b9'])

    const selected = mine().selectedLayerIds
    changedElsewhere(CANVAS_KEY)
    expect(mine().selectedLayerIds).toBe(selected)
    mine().setStageConfig({ position: { x: 31, y: 40 } })
    expect(writtenKeys()).toHaveLength(before)
    mine().updateLayer('n2', { x: 3 })
    expect(writtenKeys().slice(before)).toEqual([CANVAS_KEY])
    expect(savedTies()).toBe(6)
  })
})
