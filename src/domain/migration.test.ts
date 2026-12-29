import { describe, expect, it } from 'vitest'
import { LEGACY_SAMPLES } from '@/data/legacySamples'
import { chartSections } from './chart'
import { migrateToPrograms, type OldData, type OldLibrary, type OldOrderItem, type OldSong } from './migration'
import type { Program, SongItem } from './model'

const NOW = '2026-12-29T10:00:00Z'

const oldSong = (id: string, title: string, over: Partial<OldSong> = {}): OldSong => ({
  id,
  user_id: 'u',
  title,
  original_key: 'F',
  tempo: null,
  time_signature: null,
  lyrics: null,
  structure: null,
  has_track: false,
  track_url: null,
  created_at: '',
  updated_at: '',
  ...over,
})

const oceans = () =>
  oldSong('s1', 'Oceans', {
    original_key: 'D',
    tempo: 66,
    transpose_steps: 2,
    lyrics: '[Verse 1]\nYou call me out upon the waters',
    structure: [{ id: 'x', name: 'Verse 1', progression: 'Bm  A  D', lyrics: '' }],
  })

const setlist = (id: string, songIds: string[], over = {}) => ({
  id,
  user_id: 'u',
  folder_id: 'f1',
  name: 'Duminică',
  event_date: null as string | null,
  details: '10:00' as string | null,
  created_at: '',
  songIds,
  ...over,
})

const folder = (id: string, name: string, setlists: ReturnType<typeof setlist>[]) => ({
  id,
  user_id: 'u',
  name,
  parent_id: null,
  created_at: '',
  setlists,
})

const library = (over: Partial<OldLibrary> = {}): OldLibrary => ({
  songs: [oceans(), oldSong('s2', 'Har')],
  folders: [folder('f1', 'Biserică', [setlist('sl1', ['s1', 's2'])])],
  boards: [],
  ...over,
})
const withBoards = (boards: OldLibrary['boards']) => library({ boards })
const withFolders = (a: string, b: string) =>
  library({ folders: [folder('f1', a, [setlist('sl1', ['s1', 's2'])]), folder('f2', b, [])] })

const LEGACY_WITH_LYRICS: OldLibrary = {
  ...LEGACY_SAMPLES,
  songs: LEGACY_SAMPLES.songs.map((s) => ({ ...s, lyrics: 'Text salvat de utilizator' })),
}

const item = (id: string, librarySongId?: string, over: Partial<OldOrderItem> = {}): OldOrderItem => ({
  id,
  title: librarySongId === 's2' ? 'Har' : 'Oceans',
  songKey: '',
  bpm: null,
  meter: '4/4',
  librarySongId,
  ...over,
})

const old = (over: Partial<OldData> = {}): OldData => ({
  library: library(),
  order: {},
  drawn: {},
  boardTranspose: 0,
  openProgramId: null,
  ...over,
})

const run = (o: Partial<OldData> = {}) => {
  let n = 0
  return migrateToPrograms(old(o), { now: NOW, newId: () => `n${++n}`, samples: LEGACY_SAMPLES })
}
const rows = (p: Program) => p.items.map((i) => (i.kind === 'song' ? i.songId : i.title))
const songRows = (p: Program) => p.items as SongItem[]

const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === 'object') Object.values(value).forEach(deepFreeze)
  return Object.freeze(value)
}

describe('migrateToPrograms', () => {
  it('rule 1: turns every setlist and board into a program with the same id', () => {
    const { programs, songs } = run({ library: withBoards([{ id: 'b1', name: 'Joi', details: 'Repetiție' }]) })
    expect(programs.map((p) => [p.id, p.title, p.details, rows(p)])).toEqual([
      ['sl1', 'Duminică', '10:00', ['s1', 's2']],
      ['b1', 'Joi', 'Repetiție', []],
    ])
    expect(programs[0].items[0]).toMatchObject({ kind: 'song', transpose: 2, bpm: null, note: '', transitionAfter: '' })
    expect(programs[0]).toMatchObject({ source: null, lastView: 'fir', lastOpenedAt: null })
    expect(songs.map((s) => s.id)).toEqual(['s1', 's2'])
  })

  it('rule 2: uses the order shown on the board and keeps its row ids', () => {
    const { programs } = run({ order: { sl1: { items: [item('i2', 's2'), item('i1', 's1')] } } })
    expect(programs[0].items.map((i) => i.id)).toEqual(['i2', 'i1'])
    expect(rows(programs[0])).toEqual(['s2', 's1'])
    expect(rows(run({ order: { sl1: { items: [] } } }).programs[0])).toEqual(['s1', 's2'])
  })

  it('rule 3: adds songs that are only drawn, at the end, in reading order', () => {
    const { programs, songs } = run({
      drawn: { sl1: [{ key: 'a', title: 'Oceans', songId: 's1' }, { key: 'b', title: 'Sfânt' }, { key: 'c', title: 'Har' }, { key: 'd', title: 'Har' }] },
    })
    const made = songs.at(-1)!
    expect(made).toMatchObject({ title: 'Sfânt', original_key: '', chart: '' })
    expect(rows(programs[0])).toEqual(['s1', 's2', made.id, 's2'])
  })

  it('rule 3: a song the library did not have keeps the transposition its board was shown with', () => {
    const { programs, songs } = run({
      boardTranspose: 2,
      order: { sl1: { items: [item('i1', 's1'), item('i2', 's2'), item('i3', undefined, { title: 'Nou', songKey: 'D' })] } },
      drawn: { sl1: [{ key: 'a', title: 'Sfânt' }, { key: 'b', title: 'Har', songId: 's2' }] },
    })
    // s1 has 2 steps of its own; s2 has none, and the board never counted for it
    expect(songRows(programs[0]).map((r) => [songs.find((s) => s.id === r.songId)!.title, r.transpose])).toEqual([
      ['Oceans', 2],
      ['Har', 0],
      ['Nou', 2],
      ['Sfânt', 2],
    ])
    expect(songs.map((s) => s.transpose_steps)).toEqual([2, undefined, 2, 2])
  })

  it('rule 3: on the board of a song, that song decided the transposition, not the board', () => {
    const { programs, songs } = run({
      boardTranspose: 5,
      order: { s1: { items: [item('i1', undefined, { title: 'Nou' })] } },
    })
    expect(songRows(programs.at(-1)!)).toMatchObject([{ songId: songs.at(-1)!.id, transpose: 2 }])
  })

  it('rule 3: damaged board settings leave new songs as written', () => {
    const { songs } = run({ boardTranspose: 'x' as never, drawn: { sl1: [{ key: 'a', title: 'Sfânt' }] } })
    expect(songs.at(-1)).not.toHaveProperty('transpose_steps')
  })

  it('rule 3: pairs a drawing of the original song with a row that got its own arrangement', () => {
    const { programs } = run({
      order: { sl1: { items: [item('i1', 's1', { chordChart: '[E]Alt', title: 'Oceans (acustic)' })] } },
      drawn: { sl1: [{ key: 'a', title: 'Oceans', songId: 's1' }] },
    })
    expect(programs[0].items).toHaveLength(1)
  })

  it('rule 4: matches by id, then by normalized title', () => {
    const { programs, songs } = run({
      library: library({ songs: [oceans(), oldSong('s2', 'Har'), oldSong('s3', 'Ție  Doamne')] }),
      order: { sl1: { items: [item('i1', 's2', { title: 'Alt nume' }), item('i2', 'gone', { title: ' ţie doamne ' })] } },
    })
    expect(rows(programs[0])).toEqual(['s2', 's3'])
    expect(songs).toHaveLength(3)
  })

  it('rule 3: resolves a drawing without an id to its library song before pairing', () => {
    const songs = [oldSong('s', 'Ție Doamne'), oldSong('h', 'Har')]
    for (const [id, title] of [['s', 'Ţie Doamne'], ['h', 'har']]) {
      const { programs, placements } = run({
        library: library({ songs, folders: [folder('f1', 'B', [setlist('sl1', [])])] }),
        order: { sl1: { items: [item('r', id, { title: 'Alt nume' })] } },
        drawn: { sl1: [{ key: 'k', title }] },
      })
      expect(rows(programs[0])).toEqual([id])
      expect(placements).toEqual({ sl1: { k: 'r' } })
    }
  })

  it('tells which row each drawing belongs to', () => {
    const { programs, placements } = run({
      library: withBoards([{ id: 'b1', name: 'Joi' }]),
      order: { sl1: { items: [item('i1', 's1', { chordChart: '[E]Alt' })] } },
      drawn: { sl1: [{ key: 'a', title: 'Oceans', songId: 's1' }, { key: 'b', title: 'Sfânt' }, { key: 'c', title: '' }] },
    })
    const added = programs[0].items[1].id
    expect(placements).toEqual({ sl1: { a: 'i1', b: added } })
  })

  it('rule 4: creates songs missing from the library, once per title', () => {
    const made = item('i1', undefined, { title: 'Nouă', songKey: 'A', pcoSongId: '77', arrangementId: '8' })
    const { programs, songs } = run({ order: { sl1: { items: [made, { ...made, id: 'i2' }] } } })
    expect(songs).toHaveLength(3)
    expect(songs[2]).toMatchObject({ title: 'Nouă', original_key: 'A', pco: { songId: '77', arrangementId: '8' } })
    expect(rows(programs[0])).toEqual([songs[2].id, songs[2].id])
  })

  it('rule 4: keeps different chords as a separate arrangement, once', () => {
    const own = { chordChart: '[Verse 1]\n[E]Alt aranjament', note: 'Acustic', songKey: 'E' }
    const { programs, songs } = run({
      library: withBoards([{ id: 'b1', name: 'Joi' }]),
      order: { sl1: { items: [item('i1', 's1', own)] }, b1: { items: [item('i9', 's1', own)] } },
    })
    const made = songs.filter((s) => s.title === 'Oceans')
    expect(made).toHaveLength(2)
    expect(made[0].chart).toContain('You call me out')
    expect(made[1]).toMatchObject({ arrangement: 'Acustic', original_key: 'E', chart: '[Verse 1]\n[E]Alt aranjament' })
    expect(rows(programs[0])).toEqual([made[1].id])
    expect(rows(programs.find((p) => p.id === 'b1')!)).toEqual([made[1].id])
    expect(songRows(programs[0])[0]).toMatchObject({ transpose: 2, note: '' })
  })

  it('rule 4: treats a copy of the library content as the same song', () => {
    const { lyrics, structure } = oceans()
    const copy = item('i1', 's1', { lyrics: lyrics!, structure })
    const { songs } = run({ order: { sl1: { items: [copy, item('i2', 's1', { structure })] } } })
    expect(songs).toHaveLength(2)
  })

  it('rule 4: gives a song without chords and lyrics the content of the row', () => {
    const { programs, songs } = run({ order: { sl1: { items: [item('i1', 's2', { chordChart: '[G]Har' })] } } })
    expect(songs).toHaveLength(2)
    expect(songs[1].chart).toBe('[G]Har')
    expect(rows(programs[0])).toEqual(['s2'])
  })

  it('rule 4: keeps a different tempo on the row and a different key as a hint', () => {
    const [r] = run({ order: { sl1: { items: [item('i1', 's1', { bpm: 70, songKey: 'E' })] } } }).programs[0].items
    expect(r).toMatchObject({ songId: 's1', bpm: 70, keyHint: 'E', transpose: 2, note: '' })
    const [same] = run({ order: { sl1: { items: [item('i1', 's1', { bpm: 66, songKey: 'D' })] } } }).programs[0].items
    expect(same).toMatchObject({ bpm: null })
    expect(same).not.toHaveProperty('keyHint')
  })

  it('rule 5: starts the row from the transposition of the song', () => {
    const { programs, songs } = run({})
    expect(songRows(programs[0]).map((r) => r.transpose)).toEqual([2, 0])
    expect(songs[0]).toMatchObject({ original_key: 'D', transpose_steps: 2 })
  })

  it('rule 6: composes the chart from lyrics and structure, and keeps a chart that has chords', () => {
    const { songs } = run({})
    expect(chartSections(songs[0].chart)[0].chords).toEqual(['Bm', 'A', 'D'])
    expect(songs[0]).not.toHaveProperty('lyrics')
    expect(songs[0]).not.toHaveProperty('structure')
    const chorded = oldSong('s1', 'Oceans', { lyrics: '[Verse 1]\n[G]Deja', structure: oceans().structure })
    expect(run({ library: library({ songs: [chorded] }) }).songs[0].chart).toBe('[Verse 1]\n[G]Deja')
  })

  const added = (over: Partial<OldOrderItem>, songs = [oceans()]) =>
    run({ library: library({ songs }), order: { sl1: { items: [item('i1', 's1', over)] } } }).songs.at(-1)!.chart

  it('rule 6: an arrangement keeps the structure sections the board shows under its chart', () => {
    const withBridge = { ...oceans(), structure: [...oceans().structure!, { id: 'y', name: 'Bridge', progression: 'Bm G', lyrics: 'Vorbe punte' }] }
    const chart = added({ chordChart: '[Verse 1]\n[D]Mare [A]har' }, [withBridge])
    expect(chartSections(chart).map((s) => [s.name, s.chords])).toEqual([['Verse 1', ['D', 'A']], ['Bridge', ['Bm', 'G']]])
    expect(chart).toContain('Vorbe punte')
  })

  it('rule 6: does not repeat lyrics that the chart of the row already has', () => {
    const chart = '[Verse 1]\n[D]Mare  [A]har,\n[G]Oh\n[Chorus]\n[G]Oh [D]Slavă'
    expect(added({ chordChart: chart, lyrics: '[Verse 1]\nMare har\nOh\n\n[Chorus]\nOh slavă' }, [oldSong('s1', 'Oceans')])).toBe(chart)
    const other = added({ chordChart: chart, lyrics: 'Oh slavă\nMare har' })
    expect(other).toBe(chart)
  })

  it('rule 6: keeps a section whose lines or heading appear only elsewhere in the chart', () => {
    const chart = added({
      chordChart: '[Verse 1]\nMare har ce sfânt\n[Tag]\nHar\nOh\n(x3)',
      lyrics: '[Verse 1]\n[G]Mare har ce sfânt\n[D]Oh',
    })
    expect(chart).toContain('[Tag]\nHar\nOh\n(x3)')
    expect(chart).toContain('[G]Mare har ce sfânt')
  })

  it('rule 6: keeps a progression whose chords appear only in another order or section', () => {
    const chart = added({ chordChart: '[Verse 1]\nG D Em C', lyrics: '[Chorus]\nC G D Em\nSlava Lui' })
    expect(chartSections(chart).map((s) => [s.name, s.chords])).toEqual(
      expect.arrayContaining([['Verse 1', ['G', 'D', 'Em', 'C']], ['Chorus', ['C', 'G', 'D', 'Em']]])
    )
    expect(chart).toContain('Slava Lui')
    const reordered = added({ chordChart: '[Verse 1]\n[G]Unu [D]doi', lyrics: '[Verse 1]\n[D]Unu [G]doi' })
    expect(reordered).toContain('[D]Unu [G]doi')
    expect(reordered).toContain('[G]Unu [D]doi')
  })

  it('rule 6: lyrics lead when only they have chords', () => {
    const chart = added({ chordChart: 'Doar text', lyrics: '[A]Cu acorduri' })
    expect(chart).toContain('[A]Cu acorduri')
    expect(chart).toContain('Doar text')
  })

  it('rule 7: the old row note is the arrangement name, not a note', () => {
    const { programs, songs } = run({
      library: withBoards([{ id: 'b1', name: 'Joi' }]),
      order: { sl1: { items: [item('i1', 's2', { note: 'Acustic' })] }, b1: { items: [item('i2', 's2', { note: 'Trupă' })] } },
    })
    expect(songs[1].arrangement).toBe('Acustic')
    expect(songRows(programs[0])[0].note).toBe('')
    // A second, different name for the same content has nowhere else to go
    expect(songRows(programs[1])[0].note).toBe('Trupă')
  })

  it('places the drawings of two songs with the same title on their own rows', () => {
    const { programs, placements } = run({
      library: library({
        songs: [oldSong('a', 'Har', { transpose_steps: 0 }), oldSong('b', 'Har', { transpose_steps: 3 })],
        folders: [folder('f1', 'B', [setlist('sl1', ['a', 'b'])])],
      }),
      drawn: { sl1: [{ key: 'kb', title: 'Har', songId: 'b' }, { key: 'ka', title: 'Har', songId: 'a' }] },
    })
    const [first, second] = programs[0].items
    expect(placements).toEqual({ sl1: { ka: first.id, kb: second.id } })
  })

  it('keeps a row title or meter that the final song does not have, in the row note', () => {
    const songs = [oldSong('s1', 'Oceans', { time_signature: '6/8' }), oldSong('s2', 'Har')]
    const note = (over: Partial<OldOrderItem>, id = 's1') =>
      songRows(run({ library: library({ songs }), order: { sl1: { items: [item('i1', id, over)] } } }).programs[0])[0].note
    expect(note({ title: ' oceans ', meter: ' 6/8 ' })).toBe('')
    expect(note({ title: 'Oceans (seara)', meter: '3/4' })).toBe('Oceans (seara) • 3/4')
    // The old widget wrote 4/4 when it knew no meter
    expect(note({ title: 'Oceans (seara)', meter: ' 4/4 ' })).toBe('Oceans (seara)')
    // The arrangement already says it
    expect(note({ title: 'Acustic', note: 'Acustic', meter: '6/8' })).toBe('')
    const twice = run({
      library: library({ songs }),
      order: { sl1: { items: [item('i0', 's1', { note: 'A', meter: '6/8' }), item('i1', 's1', { note: 'B', meter: 'B' })] } },
    })
    expect(songRows(twice.programs[0])[1].note).toBe('B')
  })

  it('reads numbers written as text', () => {
    const songs = [oldSong('s1', 'Oceans', { tempo: '66 bpm' as unknown as number, transpose_steps: '-2' as unknown as number })]
    const { songs: made, programs } = run({ library: library({ songs }) })
    expect(made[0]).toMatchObject({ tempo: 66, transpose_steps: -2 })
    expect(songRows(programs[0])[0].transpose).toBe(-2)
  })

  it('rule 8: keeps a real date and never guesses one from the name', () => {
    const dated = (event_date: string | null, name: string) =>
      run({ library: library({ folders: [folder('f1', 'B', [setlist('sl1', [], { event_date, name })])] }) }).programs[0].date
    expect(dated('2026-08-03', 'x')).toBe('2026-08-03')
    expect(dated('2026-08-03T00:00:00Z', 'x')).toBe('2026-08-03')
    expect(dated(null, 'Duminică, 3 aug')).toBeNull()
    expect(dated('2026-02-30', 'x')).toBeNull()
  })

  it('rule 9: adds folder names to details only when there are several folders', () => {
    expect(run({}).programs[0].details).toBe('10:00')
    expect(run({ library: withFolders('Biserică', 'Tineret') }).programs[0].details).toBe('10:00 • Biserică')
  })

  it('rule 10: a song board is not a program; other boards are undated programs', () => {
    const { programs } = run({
      library: withBoards([{ id: 'v1', name: 'Versuri' }]),
      drawn: { s1: [{ key: 'a', title: 'Oceans', songId: 's1' }], v1: [] },
    })
    expect(programs.map((p) => [p.id, p.date])).toEqual([['sl1', null], ['v1', null]])
  })

  it('rule 10: keeps lists and drawings of boards the library does not know', () => {
    const { programs } = run({
      order: { s1: { items: [item('i1', 's2')] } },
      drawn: { default: [{ key: 'a', title: 'Har' }] },
    })
    expect(programs.slice(1).map((p) => [p.id, p.title, rows(p)])).toEqual([
      ['s1', 'Oceans', ['s2']],
      ['default', 'Program recuperat', ['s2']],
    ])
  })

  it('rule 10: keeps a board with only notes under an unknown id', () => {
    const { programs } = run({ drawn: { default: [], s2: [] } })
    expect(programs.map((p) => p.id)).toEqual(['sl1', 'default'])
  })

  it('rule 11: drops untouched samples', () => {
    expect(run({ library: null, openProgramId: 'sl1' })).toEqual({ programs: [], songs: [], placements: {} })
  })

  it('rule 11: keeps samples with something drawn, without lyrics', () => {
    const { programs, songs } = run({ library: null, drawn: { sl2: [{ key: 'a', title: 'Mărețul Har', songId: '4' }] } })
    expect(programs.map((p) => [p.id, rows(p)])).toEqual([['sl2', ['3', '4']]])
    expect(songs.map((s) => s.id)).toEqual(['3', '4'])
    expect(songs[0].chart).toContain('[F#m]')
    // Free drawings on a sample board count too
    expect(run({ library: null, drawn: { sl1: [] } }).programs.map((p) => p.id)).toEqual(['sl1'])
    expect(run({ library: null, drawn: { '1': [] } }).songs.map((s) => s.id)).toEqual(['1'])
  })

  it('rule 11: keeps a sample list the user filled, and leaves saved samples alone', () => {
    const { programs, songs } = run({ library: null, order: { sl1: { items: [item('i1', '2', { title: 'x' })] } } })
    expect(programs.map((p) => p.id)).toEqual(['sl1'])
    expect(songs.map((s) => s.id)).toEqual(['2'])
    const saved = run({ library: LEGACY_WITH_LYRICS })
    expect(saved.songs).toHaveLength(4)
    expect(saved.songs[0].chart).toContain('Text salvat de utilizator')
  })

  it('marks the open program as just opened', () => {
    expect(run({ openProgramId: 'sl1' }).programs[0].lastOpenedAt).toBe(NOW)
  })

  it('accepts empty data', () => {
    expect(run({ library: { songs: [], folders: [], boards: [] } })).toEqual({ programs: [], songs: [], placements: {} })
  })

  it('does not change its input', () => {
    const input = deepFreeze(
      old({ order: { sl1: { items: [item('i1', 's2', { chordChart: '[G]Har', note: 'A', meter: '3/4' })] } }, drawn: { sl1: [{ key: 'a', title: 'Nou' }] } })
    )
    let n = 0
    expect(() => migrateToPrograms(input, { now: NOW, newId: () => `n${++n}`, samples: deepFreeze(LEGACY_SAMPLES) })).not.toThrow()
  })

  it('survives damaged data without losing anything that has a title or content', () => {
    const damaged = {
      library: {
        songs: [null, 7, { id: 's1', title: 'Unu' }, { id: 's1', title: 'Doi', structure: [null, { progression: 'G C' }] }, { lyrics: '[G]Fără titlu', tempo: '80', transpose_steps: {} }, { title: 'Trei', tempo: { toString: 1 } }],
        folders: [null, { setlists: [null, { id: 'p', songIds: ['s1', 'gone', 3, null] }, { id: 'p', name: 'Al doilea', songIds: ['s1'] }] }],
        boards: 'nu',
      },
      order: { p: { items: [null, 'x', { title: 'Doar titlu' }, { note: 'Doar notiță' }, { id: 'i', librarySongId: 'gone' }] }, q: null, r: { items: 5 } },
      drawn: { p: [null, { title: null }], q: 'x' },
      openProgramId: 5,
    } as unknown as OldData
    const { programs, songs } = run(damaged)
    expect(songs.map((s) => s.title)).toEqual(['Unu', 'Doi', 'Piesă fără titlu', 'Trei', 'Doar titlu', 'Piesă fără titlu'])
    expect(new Set(songs.map((s) => s.id)).size).toBe(songs.length)
    expect(songs[1].chart).toContain('[G]   [C]')
    expect(songs[2]).toMatchObject({ tempo: 80, chart: '[G]Fără titlu' })
    expect(songs[5].arrangement).toBe('Doar notiță')
    expect(programs.map((p) => p.title)).toEqual(['Program fără nume', 'Al doilea'])
    expect(programs[0].items).toHaveLength(2)
    expect(new Set(programs.map((p) => p.id)).size).toBe(2)
    expect(rows(programs[1])).toEqual(['s1'])
    expect(() => run({ library: 'x', order: null, drawn: null } as unknown as OldData)).not.toThrow()
  })
})
