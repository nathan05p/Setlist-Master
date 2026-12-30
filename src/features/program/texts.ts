const quoted = (title: string) => `„${title}”`

export const programTexts = {
  home: 'Acasă',
  noneTitle: 'Niciun program ales',
  noneHint: 'Alege un program de pe pagina Acasă.',
  missingTitle: 'Programul nu mai există',
  missingHint: 'A fost șters sau a fost creat pe alt dispozitiv.',
}

export const headerTexts = {
  views: 'Vederea programului',
  thread: 'Fir',
  board: 'Tablă',
  live: 'Live',
  liveNeedsSong: 'Adaugă o piesă ca să pornești Live',

  edit: 'Schimbă numele, data și detaliile',
  noDate: 'Adaugă data',
  name: 'Numele programului',
  date: 'Data',
  details: 'Detalii',
  detailsExample: 'ex: Serviciu de dimineață, ora 10',

  more: 'Mai multe',
  pdf: 'PDF',
  share: 'Partajează',
  planningCenter: 'Planning Center',
  duplicate: 'Duplică',
  remove: 'Șterge',
  copyOf: (title: string) => `${title} (copie)`,
  duplicated: (title: string) =>
    `Ai acum ${quoted(title)}, fără dată. Notele „doar duminica asta” au rămas la original.`,
}

export const introTexts = {
  title: 'Cum vrei să lucrezi?',
  hint: 'Același program, văzut în două feluri. Poți trece oricând de la unul la altul.',
  threadHint: 'Ordinea serviciului, de sus în jos',
  boardHint: 'Spațiu liber pentru acorduri, notițe și idei',
  last: 'aici ai rămas',
  order: 'În program',
  keys: 'Tonalitățile, în ordine',
  firstSong: 'Adaugă prima piesă',
  missing: 'De completat',
  noChart: 'fără acorduri',
  noKey: 'fără ton',
  others: (count: number) => `și încă ${count}`,
  nothingMissing: 'Fiecare piesă are acorduri și ton',
  metronome: 'Metronomul programului',
  addMetronome: 'Alege un tempo',
}

export const threadTexts = {
  rows: 'Ordinea programului',
  emptyTitle: 'Programul începe cu o piesă',
  emptyHint: 'Alege una din Piese sau scrie titlul uneia noi. Apoi adaugi momentele dintre ele.',
  addSong: 'Piesă',
  addMoment: 'Moment',

  options: (title: string) => `Opțiuni pentru ${title}`,
  drag: (title: string) => `Trage: ${title}`,
  dragRole: 'mâner de mutat',
  dragHelp:
    'Apasă Spațiu ca să ridici rândul, săgețile sus și jos ca să îl muți, Spațiu din nou ca să îl lași sau Escape ca să renunți.',
  lifted: (title: string, place: number, count: number) => `Ai ridicat ${quoted(title)}, locul ${place} din ${count}.`,
  over: (title: string, place: number, count: number) => `${quoted(title)} este pe locul ${place} din ${count}.`,
  dropped: (title: string, place: number, count: number) => `Ai lăsat ${quoted(title)} pe locul ${place} din ${count}.`,
  dropCancelled: (title: string) => `${quoted(title)} a rămas la locul lui.`,

  up: 'Mută mai sus',
  down: 'Mută mai jos',
  sheet: 'Deschide fișa piesei',
  takeOut: 'Scoate din program',

  undo: 'Anulează',
  takenOut: (title: string, isDrawn: boolean) =>
    `Am scos ${quoted(title)} din program.${isDrawn ? ' Ce ai așezat pe tablă rămâne.' : ''}`,
  moved: (title: string, isDown: boolean) => `Am mutat ${quoted(title)} mai ${isDown ? 'jos' : 'sus'}.`,
  putBack: (title: string) => `Am pus ${quoted(title)} înapoi.`,
  cannotUndo: 'Nu se mai poate anula: rândul sau piesa nu mai există.',

  moments: (minutes: number) => `${minutes} min de momente`,
  programClick: (bpm: number, meter: string) => `Metronomul programului, ${bpm} BPM, ${meter}`,
  removeClick: 'Scoate metronomul din program',
  clickRemoved: 'Metronomul a fost scos din program.',

  note: 'Notiță',
  addTransition: '+ tranziție',
  transition: (title: string) => `Tranziție după ${title}`,
  transitionExample: 'ex: țin ultimul acord, fără pauză',
}

export const songRowTexts = {
  noKey: 'fără tonalitate',
  key: 'Tonalitate aici',
  original: (key: string) => `original ${key}`,
  up: 'Urcă tonalitatea',
  down: 'Coboară tonalitatea',
  unknownKey: (key: string) => `Tonalitatea ${quoted(key)} nu e recunoscută. Corecteaz-o în fișa piesei.`,

  bpm: 'Tempo',
  bpmUnit: 'BPM',
  songBpm: (bpm: number) => `piesa: ${bpm}`,
  click: 'Click',
  clickNeedsBpm: 'Scrie tempoul ca să pornești clickul',

  oldHint: (key: string) => `În lista veche scria ${key}.`,
  planHint: (key: string) => `În plan scrie ${key}.`,
  useAsk: (key: string) => `Folosești ${key}?`,
  use: (key: string) => `Folosește ${key}`,
  no: 'Nu',
  otherMode: (hint: string, key: string) =>
    `Piesa e în ${key}, iar ${hint} nu se obține prin mutare. Verifică tonalitatea în fișa piesei.`,
  noSuchKey: 'Nu recunosc tonalitatea aceasta. Alege-o tu mai jos, dacă trebuie alta.',
  understood: 'Am înțeles',

  fullSheet: 'Fișa piesei',
}

export const momentTexts = {
  title: 'Titlu',
  minutes: 'Durată (minute)',
  minutesWrong: 'Scrie minutele, între 1 și 600.',
  duration: (minutes: number) => `${minutes} min`,
  note: 'Notiță',
  noteExample: 'ex: Rămân la pian, încet',
}

export const addTexts = {
  songTitle: 'Adaugă o piesă',
  search: 'Caută sau scrie un titlu nou',
  results: 'Piese',
  create: (title: string) => `Creează ${quoted(title)}`,
  createHint: 'Piesă nouă, fără acorduri încă',
  already: 'este deja în program',
  noSongs: 'Nu ai încă piese. Scrie titlul primei piese.',

  momentTitle: 'Adaugă un moment',
  kinds: ['Predică', 'Rugăciune', 'Anunțuri'],
  kindsLabel: 'Momente obișnuite',
  name: 'Ce urmează în program',
  nameExample: 'ex: Mărturie',
  needsName: 'Alege un moment sau scrie-i numele.',
  minutes: 'Durată în minute, dacă o știi',
  cancel: 'Renunță',
  add: 'Adaugă',
}
