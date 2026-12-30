import type { Song } from '@/types/database'
import { counted } from '@/lib/romanian'

const quoted = (title: string) => `„${title}”`

export const homeTexts = {
  hello: (name: string) => (name ? `Salutare, ${name}, bine ai revenit` : 'Bine ai revenit'),
  helloFirst: (name: string) => `Salutare, ${name}`,
  add: 'Adaugă program',

  emptyTitle: 'Pregătește primul program',
  emptyHint: 'Adu un plan din Planning Center sau începe unul nou. Totul se salvează pe acest dispozitiv.',
  fromPlanningCenter: 'Din Planning Center',
  fromPlanningCenterHint: 'Aduce piesele și momentele în ordinea din plan, cu tonalitățile lor.',
  newProgram: 'Program nou',
  example: 'Vezi un exemplu',

  next: 'Programul următor',
  lastOpened: 'Ultimul program deschis',
  upcoming: 'Urmează',
  undated: 'Fără dată',
  past: 'Trecute',

  songs: (n: number) => (n ? counted(n, 'piesă', 'piese') : 'Nicio piesă încă'),
  noChart: (n: number) => `${n} fără acorduri`,
  noKey: (n: number) => `${n} fără tonalitate`,
  prepare: 'Continuă pregătirea',
  more: (n: number) => `încă ${n}`,
  hear: (title: string, bpm: number) => `Ascultă tempoul piesei ${title}, ${bpm} BPM`,

  doors: 'Deschide',
  thread: 'Fir',
  threadHint: 'Ordinea programului, de sus în jos',
  board: 'Tablă',
  boardHint: 'Spațiul liber, cu acorduri și notițe',
  songsPlace: 'Piese',
  songsHint: 'Toate piesele tale',
  chords: 'Acorduri',
  chordsHint: 'Puse pe versuri',
  map: 'Hartă',
  mapHint: 'Toate programele',
  tools: 'Instrumente',
  toolsHint: 'Pian, game, metronom',
  morePlace: 'Mai multe',
  moreHint: 'Partituri, audio, setări',
  live: 'Live',
  liveNeedsSong: 'Adaugă o piesă ca să pornești Live',

  addDate: 'Adaugă data',
  dateFor: (title: string) => `Data pentru ${quoted(title)}`,
  saveDate: 'Salvează',
  cancel: 'Renunță',
  dateSaved: (title: string, day: string) => `${quoted(title)}: ${day}.`,
  movedToPast: (title: string, day: string) => `${quoted(title)}: ${day}. Îl găsești la Trecute.`,

  or: 'sau începe unul nou',
  name: 'Numele programului',
  nameExample: 'ex: Duminică dimineața',
  date: 'Data',
  needsNameOrDate: 'Scrie un nume sau alege o dată.',
  create: 'Creează',

  remove: (title: string) => `Șterge ${title}`,
  removeTitle: (title: string) => `Ștergi ${quoted(title)}?`,
  removeText: (onBoard: number, exampleSongs: Song[]) => {
    const names = exampleSongs.map((s) => quoted(s.title)).join(' și ')
    return [
      onBoard === 1 && 'Se șterge și elementul de pe tablă.',
      onBoard > 1 && `Se șterg și cele ${counted(onBoard, 'element', 'elemente')} de pe tablă.`,
      exampleSongs.length === 0 && 'Piesele rămân în pagina Piese.',
      exampleSongs.length === 1 && `Se șterge și piesa exemplului: ${names}.`,
      exampleSongs.length > 1 && `Se șterg și piesele exemplului: ${names}.`,
      'Acțiunea nu poate fi anulată.',
    ]
      .filter(Boolean)
      .join(' ')
  },
  removed: (title: string) => `${quoted(title)} a fost șters.`,
}
