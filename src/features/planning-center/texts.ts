import { counted } from '@/lib/romanian'

const quoted = (title: string) => `„${title}”`

/** The first three by name, the others as a number */
function named(titles: string[]): string {
  const shown = titles.length > 4 ? titles.slice(0, 3) : titles
  const rest = titles.length - shown.length
  const names = shown.map(quoted)
  if (rest) return `${names.join(', ')} și încă ${rest}`
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} și ${names.at(-1)}` : names.join('')
}

/** The first three facts, the others as a number */
const listed = (facts: string[]) =>
  facts.length > 4 ? `${facts.slice(0, 3).join('; ')} și încă ${facts.length - 3}` : facts.join('; ')

export const planningCenterTexts = {
  disabled:
    'Importul din Planning Center merge deocamdată doar din versiunea pornită pe calculatorul tău.',
  checking: 'Se verifică legătura cu Planning Center…',
  unreachable: 'Nu am putut ajunge la Planning Center. Verifică legătura la internet.',
  refused: 'Planning Center nu a acceptat datele de conectare.',
  retry: 'Încearcă din nou',
  serverKeys: 'Folosește cheile serverului',

  title: 'Alege un plan din Planning Center',
  loading: 'Se aduc planurile…',
  upcoming: 'Urmează',
  past: 'Trecute',
  noDate: 'Fără dată',
  already: 'Adus deja',
  bring: 'Adu în programele mele',
  opening: 'Se aduce planul…',
  empty: 'Nu ai planuri în Planning Center.',
  emptyHint: 'Fă un plan acolo, apoi caută din nou aici.',
  searchAgain: 'Caută din nou',
  notBrought: (title: string) => `Planul ${quoted(title)} nu a fost adus. În programele tale nu s-a schimbat nimic.`,

  connect: 'Leagă aplicația de Planning Center cu un Personal Access Token din Planning Center Developer.',
  appId: 'Application ID',
  secret: 'Secret',
  connectButton: 'Conectează',

  news: 'Din Planning Center',
  alsoInPlan: (titles: string[]) => `Programul era deja adus. În plan mai ${titles.length === 1 ? 'este' : 'sunt'} ${named(titles)}.`,
  addNew: (songs: number, moments: number) => {
    const what = !moments ? 'piesele noi' : !songs ? 'momentele noi' : 'ce e nou'
    return `Adaugă ${what} (${songs + moments})`
  },
  notNow: 'Nu acum',
  added: (titles: string[]) => `Am adăugat ${named(titles)}.`,
  nothingNew: 'Programul era deja adus. Planul nu are piese sau momente noi.',
  addedBack: (titles: string[]) => `Am scos ce adăugasei din plan: ${named(titles)}.`,

  assumedKeys: (songs: { title: string; key: string }[]) =>
    songs.length === 1
      ? `Foaia piesei ${quoted(songs[0].title)} nu spune în ce tonalitate e scrisă. Am socotit-o în ${songs[0].key}.`
      : `Aceste foi nu spun în ce tonalitate sunt scrise. Le-am socotit așa: ${listed(songs.map((s) => `${quoted(s.title)} în ${s.key}`))}.`,
  leftOut: (titles: string[]) =>
    `Nu am pus acordurile din plan la ${named(titles)}: tonalitatea în care sunt scrise nu se potrivește cu cea de aici. Verific-o în fișa piesei.`,
  otherArrangement: (titles: string[]) =>
    `În plan s-a schimbat aranjamentul pentru ${named(titles)}. Aici a rămas cel dinainte.`,
  otherKeys: (songs: { title: string; plan: string; here: string }[]) =>
    `Altă tonalitate în plan: ${listed(songs.map((s) => `${quoted(s.title)} în ${s.plan}, aici în ${s.here}`))}. Aici nu am schimbat nimic.`,

  wrongKey: (title: string, from: string, to: string) =>
    `Planul spune că acordurile piesei ${quoted(title)} sunt scrise în ${to}, dar aici scrie ${from}. Corectez? Programele rămân în tonalitatea lor, se schimbă doar acordurile.`,
  correctKey: (to: string) => `Corectează în ${to}`,
  keepKey: 'Lasă așa',
  keyCorrected: (title: string, to: string) => `Am trecut ${quoted(title)} pe ${to}, ca în plan.`,
  keyPutBack: (title: string, from: string) => `Am trecut ${quoted(title)} înapoi pe ${from}.`,
  noChords: (titles: string[]) =>
    `Nu am putut aduce acordurile pentru ${counted(titles.length, 'piesă', 'piese')}: ${named(titles)}.`,
  bringingChords: 'Se aduc acordurile…',
  chordsBrought: (titles: string[]) => `Am adus acordurile pentru ${named(titles)}.`,
  noChordsThere: 'În Planning Center nu sunt acorduri de adus.',
  stillNoChords: 'Acordurile tot nu au putut fi aduse. Verifică legătura la internet.',
  close: 'Închide',
}
