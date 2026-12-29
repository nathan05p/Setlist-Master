import type { LibrarySong, Program } from './model'

/** Letters and digits only, so that "inalta te" finds "Înalță-te"; "#" stays for the names of keys */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}#]+/gu, ' ')
    .trim()

interface SongText {
  title: string
  arrangement: string
  chart: string
}

// An edited song is a new object, so only its text is read again
const texts = new WeakMap<LibrarySong, SongText>()

function textOf(song: LibrarySong): SongText {
  const known = texts.get(song)
  if (known) return known
  const text = {
    title: plain(song.title),
    arrangement: plain(song.arrangement ?? ''),
    chart: plain(song.chart.replace(/\[[^\]\n]*\]/g, '')),
  }
  texts.set(song, text)
  return text
}

const byTitle = new Intl.Collator('ro', { numeric: true })

/** The songs that match, the closest first; every song, by title, when nothing is asked. */
export function findSongs(songs: LibrarySong[], programs: Program[], query: string): LibrarySong[] {
  const sorted = [...songs].sort((a, b) => byTitle.compare(a.title, b.title))
  const wanted = plain(query)
  if (!wanted) return sorted

  const key = query.trim().toLowerCase()
  const inProgram = new Set(
    programs
      .filter((p) => plain(p.title).includes(wanted))
      .flatMap((p) => p.items.map((i) => (i.kind === 'song' ? i.songId : '')))
  )
  const groups: LibrarySong[][] = [[], [], [], [], []]
  for (const song of sorted) {
    const text = textOf(song)
    const place = [
      song.original_key.toLowerCase() === key,
      text.title.includes(wanted),
      text.arrangement.includes(wanted),
      text.chart.includes(wanted),
      inProgram.has(song.id),
    ].indexOf(true)
    if (place !== -1) groups[place].push(song)
  }
  return groups.flat()
}
