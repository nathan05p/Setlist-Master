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

export const planningCenterTexts = {
  disabled:
    'Importul din Planning Center merge deocamdată doar din versiunea pornită pe calculatorul tău.',
  checking: 'Se verifică legătura cu Planning Center…',
  unreachable: 'Nu am putut ajunge la Planning Center. Verifică legătura la internet.',
  retry: 'Încearcă din nou',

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
  nothingNew: 'Programul era deja adus, iar planul nu are nimic nou.',
  noChords: (titles: string[]) =>
    `Nu am putut aduce acordurile pentru ${counted(titles.length, 'piesă', 'piese')}: ${named(titles)}.`,
  bringingChords: 'Se aduc acordurile…',
  chordsBrought: (titles: string[]) => `Am adus acordurile pentru ${named(titles)}.`,
  noChordsThere: 'În Planning Center nu sunt acorduri de adus.',
  stillNoChords: 'Acordurile tot nu au putut fi aduse. Verifică legătura la internet.',
  close: 'Închide',
}
