import type { LeftOut } from '@/data/backup'
import type { MoreSection } from '@/features/shell/routes'
import { counted } from '@/lib/romanian'

export const moreTexts = {
  title: 'Mai multe',
  sections: {
    partituri: { label: 'Partituri', hint: 'Foi în format ChordPro' },
    audio: { label: 'Audio', hint: 'Stem-uri, negative și demo-uri' },
    documente: { label: 'Documente', hint: 'Notițe pentru repetiții și echipă' },
    click: { label: 'Generator click', hint: 'Metronom și export WAV sau MP4' },
    opendaw: { label: 'OpenDAW', hint: 'Mixer cu mai multe piste, în browser' },
    setari: { label: 'Setări', hint: 'Contul, notația acordurilor și copia datelor' },
  } satisfies Record<MoreSection, { label: string; hint: string }>,
}

export const accountTexts = {
  region: 'Contul tău',
  switchAccount: 'Schimbă contul',
  editProfile: 'Editează profilul',
  signOut: 'Deconectare',
}

const programs = (n: number) => counted(n, 'program', 'programe')
const thePrograms = (n: number) => (n === 1 ? 'programul' : `cele ${programs(n)}`)

export const settingsTexts = {
  title: 'Setări',

  notation: 'Notația acordurilor',
  notationHint: 'Cum se scriu acordurile în Fir și în fișa piesei. Tabla și Live au alegerea lor.',
  formats: { letters: 'Litere', nashville: 'Nashville', solfege: 'Solfegiu' },
  example: (chords: string) => `Exemplu în D: ${chords}`,

  copy: 'Copia datelor',
  onDevice: (programCount: number, songCount: number) =>
    `Pe acest dispozitiv: ${programs(programCount)} și ${counted(songCount, 'piesă', 'piese')}.`,
  inside:
    'Copia este un fișier cu programele, piesele, tablele, documentele, partiturile, notația acordurilor și clickurile salvate.',
  outside:
    'Înregistrările audio nu intră în copie: pe tablă rămâne doar locul lor. Nu intră nici contul, profilul și cheile Planning Center, nici tema din Live și microfonul, care se aleg pe fiecare dispozitiv.',
  download: 'Descarcă o copie',
}

const SPARE_PARTS: Record<LeftOut, string> = {
  lists: 'așezarea listelor pe table',
  prefs: 'notația acordurilor și afișarea din Live',
  click: 'clickurile salvate',
}

/** Also on the screen shown when the data cannot be opened */
export const restoreTexts = {
  download: 'Descarcă o copie',
  restore: 'Restaurează dintr-un fișier',
  file: 'Fișierul copiei',
  refused: (reason: string) => `${reason} Pe acest dispozitiv nu s-a schimbat nimic.`,
  tooLarge: 'Fișierul este prea mare ca să fie o copie SetlistMaster.',
  cannotOpen: 'Fișierul nu a putut fi deschis.',

  replaceTitle: (here: number | null, inFile: number) => {
    if (!inFile) return 'Înlocuiești datele de pe acest dispozitiv cu o copie fără programe?'
    if (here === null) return `Înlocuiești datele de pe acest dispozitiv cu ${thePrograms(inFile)} din fișier?`
    if (!here) return `Aduci ${thePrograms(inFile)} din fișier?`
    return `Înlocuiești ${thePrograms(here)} de pe acest dispozitiv cu ${inFile === 1 ? 'cel' : `cele ${inFile}`} din fișier?`
  },
  replaceText:
    'Se înlocuiesc și piesele, tablele, documentele, partiturile, notația acordurilor și clickurile salvate. Nu se poate anula, așa că descarcă întâi o copie a datelor de acum. Înregistrările audio de aici rămân.',
  leftOut: (parts: LeftOut[]) =>
    `Din copie nu se pot folosi, fiind deteriorate: ${parts.map((part) => SPARE_PARTS[part]).join(', ')}. Rămân cele de aici.`,
  cancel: 'Renunță',
  replace: 'Înlocuiește',
}

export const documentsTexts = {
  title: 'Documente',
  newTitle: 'Titlu document nou',
  add: 'Adaugă',
  defaultTitle: 'Notițe repetiție',
  defaultCategory: 'Notițe' as const,
  defaultAuthor: 'Director',
  remove: (title: string) => `Șterge documentul ${title}`,
  confirmTitle: (title: string) => `Ștergi „${title}”?`,
  confirmText: 'Documentul nu mai poate fi recuperat.',
  titleLabel: 'Titlul documentului',
  savedHere: 'se salvează automat pe acest dispozitiv',
  contentLabel: 'Conținutul documentului',
  contentHint: 'Scrie notițele pentru echipă…',
  empty: 'Niciun document încă. Scrie un titlu și apasă Adaugă.',
}

export const audioTexts = {
  title: 'Audio',
  kinds: { stem: 'Stem', track: 'Negativ', click: 'Click', demo: 'Demo' },
  upload: 'Importă audio',
  openDaw: 'OpenDAW',
  openInDaw: 'Deschide în OpenDAW',
  sample: 'exemplu',
  instrument: 'Audio',
  stop: (title: string) => `Oprește ${title}`,
  play: (title: string) => `Ascultă ${title}`,
  playTempo: (title: string) => `Ascultă tempo-ul pentru ${title}`,
  remove: (title: string) => `Șterge ${title}`,
  confirmTitle: (title: string) => `Ștergi „${title}”?`,
  confirmText: 'Fișierul dispare din bibliotecă. Originalul de pe calculator rămâne.',
  available: (file: string) => `„${file}” este disponibil până închizi sau reîncarci pagina.`,
  unreadable: (file: string) =>
    `„${file}” nu poate fi redat. Încearcă un fișier MP3, WAV sau M4A.`,
  gone: 'Fișierul nu mai este în memorie după reîncărcare. Importă-l din nou.',
  empty: 'Niciun fișier audio încă.',
}

export const scoresTexts = {
  title: 'Partituri',
  newTitle: 'Titlu partitură',
  add: 'Adaugă',
  defaultTitle: 'Partitură nouă',
  starter: (title: string) =>
    `{title: ${title}}\n{key: G}\n\n[Verse]\n[G]Introduce acordurile [Em7]aici\n[C]Structură curată [D]pentru trupă`,
  remove: (title: string) => `Șterge partitura ${title}`,
  confirmTitle: (title: string) => `Ștergi „${title}”?`,
  confirmText: 'Partitura nu mai poate fi recuperată.',
  contentLabel: 'Partitura în format ChordPro',
  empty: 'Nicio partitură încă. Scrie un titlu și apasă Adaugă.',
}

export const dawTexts = {
  badge: 'Funcție Premium · VIP',
  title: 'OpenDAW',
  description:
    'Mixer multitrack complet în browser: piste audio și MIDI, import de stem-uri, Piano Roll, înregistrare de la microfon, Master Bus și export WAV.',
  activate: 'Activează previzualizarea VIP',
}
