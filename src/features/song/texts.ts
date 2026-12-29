import { BPM_MAX, BPM_MIN } from '@/domain/tempo'
import { counted } from '@/lib/romanian'

const quoted = (title: string) => `„${title}”`
const listed = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} și ${names[names.length - 1]}`

export const keyTexts = {
  choose: 'Alege tonalitatea',
  major: 'Majore',
  minor: 'Minore',
}

export const chartTexts = {
  start: 'Început',
  noChords: 'fără acorduri',
}

export const songsTexts = {
  title: 'Piese',
  add: 'Piesă',
  search: 'Caută o piesă',
  searchHint: 'Titlu, vers, tonalitate',
  clearSearch: 'Șterge căutarea',
  found: (n: number) => (n === 0 ? 'Nicio piesă găsită' : counted(n, 'piesă găsită', 'piese găsite')),
  noResults: (query: string) => `Nicio piesă pentru ${quoted(query)}.`,
  showAll: 'Arată toate piesele',
  emptyTitle: 'Nu ai încă nicio piesă',
  emptyHint: 'Adaugă prima piesă aici. Cele din Planning Center apar singure când aduci un program.',
  noKey: 'fără tonalitate',
  bpm: (tempo: number) => `${tempo} BPM`,

  addTitle: 'Piesă nouă',
  name: 'Titlul piesei',
  needsTitle: 'Scrie titlul piesei.',
  sameTitle: 'Ai deja o piesă cu acest titlu.',
  cancel: 'Renunță',
  create: 'Adaugă',

  missingTitle: 'Piesa nu mai există',
  missingHint: 'A fost ștearsă sau a fost creată pe alt dispozitiv.',
  back: 'Înapoi la piese',
  all: 'Toate piesele',
}

export const sheetTexts = {
  key: 'Tonalitate originală',
  keyNote: 'Aici corectezi doar numele tonalității: acordurile scrise nu se mută.',
  keyInPrograms: 'Se schimbă și tonalitatea arătată în programele cu piesa asta.',
  bpm: 'Tempo (BPM)',
  bpmWrong: `Scrie un tempo între ${BPM_MIN} și ${BPM_MAX}.`,
  tap: 'Bate ritmul',
  tapHint: 'Apasă de câteva ori în ritmul piesei',
  meter: 'Măsură',
  noMeter: 'Alege',

  myNotes: 'Notițele mele',
  songNotes: 'La piesă',
  notesExample: 'ex: Intru singur, tobele de la refren',
  dayNote: 'Doar duminica asta',
  addDayNote: '+ doar duminica asta',
  dayNoteExample: 'ex: Fără tobe',

  chart: 'Acorduri și versuri',
  views: 'Cum se vede foaia',
  chords: 'Acorduri',
  full: 'Foaia completă',
  write: 'Scrie',
  editChords: 'Editează acordurile',
  noChart: 'Piesa nu are încă acorduri sau versuri. Le poți scrie sau lipi la „Scrie”.',
  onlyWords: 'Foaia are doar versuri. Pune acordurile cu „Editează acordurile”.',
  writtenIn: (key: string) =>
    key ? `Aici scrii în tonalitatea originală, ${key}` : 'Aici scrii acordurile originale, nemutate',
  text: 'Foaia piesei',
  textHint:
    'Lipește sau scrie. Numele secțiunii stă singur pe rând, iar acordurile deasupra versului sau între paranteze drepte: [G]. Se salvează pe măsură ce scrii.',
  textExample: 'Refren\nG          C\nLampa arde în fereastră\n[D]Seara vine [G]iar',
  import: 'Adu dintr-un fișier text',
  replaceTitle: 'Înlocuiești foaia piesei?',
  replaceText: (file: string) => `Textul de acum este înlocuit cu cel din ${quoted(file)}.`,
  replace: 'Înlocuiește',
  imported: (file: string) => `Foaia a fost adusă din ${quoted(file)}.`,
  undo: 'Anulează',
  notText: (file: string) => `${quoted(file)} nu este un fișier text.`,
  emptyFile: (file: string) => `${quoted(file)} este gol.`,

  details: 'Detalii',
  title: 'Titlu',
  arrangement: 'Aranjament',
  arrangementExample: 'ex: Acustic',
  theme: 'Temă',
  themeExample: 'ex: Închinare',
  hasTrack: 'Are negativ / click',
  trackHint: 'Se reține doar numele fișierului, nu și sunetul.',
  chooseTrack: 'Alege fișierul',
  changeTrack: 'Schimbă',

  usedIn: 'Folosită în',
  unused: 'Piesa nu este în niciun program.',
  makeProgram: 'Fă un program cu ea',
  board: 'Tabla piesei',
  boardBack: 'Piesa',

  remove: 'Șterge piesa',
  removeTitle: (title: string) => `Ștergi ${quoted(title)}?`,
  removeText: (programs: string[], hasBoard: boolean, isDrawn: boolean) => {
    const named = programs.slice(0, 5).map(quoted)
    const more = programs.length - named.length
    if (more) named.push(`încă ${counted(more, 'program', 'programe')}`)
    return [
      programs.length > 0 && `Dispare și din ${listed(named)}, cu tot cu ce ai notat acolo pentru ea.`,
      hasBoard && 'Se șterge și tabla ei.',
      isDrawn && 'Ce ai așezat pe tablele programelor rămâne.',
      'Acțiunea nu poate fi anulată.',
    ]
      .filter(Boolean)
      .join(' ')
  },
  removed: (title: string) => `${quoted(title)} a fost ștearsă.`,
}
