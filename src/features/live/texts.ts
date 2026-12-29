export const liveTexts = {
  leave: 'Ieși din Live',
  place: (order: number, count: number) => `${order} / ${count}`,
  bpm: (bpm: number) => `${bpm} BPM`,
  minutes: (minutes: number) => `${minutes} min`,
  noKey: 'fără tonalitate',
  after: (text: string) => `Apoi: ${text}`,
  emptyTitle: 'Programul nu mai are piese',
  emptyHint: 'Adaugă piese în Fir, apoi deschide Live din nou.',

  /** Said to a screen reader when the step changes */
  songNow: (order: number, count: number, title: string, key: string) =>
    `Piesa ${order} din ${count}: ${title}${key && `, tonalitatea ${key}`}`,
  momentNow: (title: string, minutes: number | null) => (minutes === null ? title : `${title}, ${minutes} min`),

  songNote: 'La piesă',
  dayNote: 'Doar duminica asta',
  momentNote: 'Notiță',
  noNotes: 'Nicio notiță la piesa asta',
  noChart: 'Fără acorduri încă',
  next: 'Urmează',
}

export const controlTexts = {
  controls: 'Comenzi Live',
  back: 'Înapoi',
  forward: 'Înainte',

  level: 'Ce se vede',
  levels: { notite: 'Notițe', acorduri: 'Acorduri', foaie: 'Foaie completă' },

  size: 'Mărimea textului',
  smaller: 'Text mai mic',
  larger: 'Text mai mare',

  click: 'Click',
  clickNeedsBpm: 'Click: piesa nu are tempo',
  clickInMoment: 'Click: doar la piese',

  scroll: 'Derulare',
  scrollLong: 'Derulare automată',
  scrollFits: 'Foaia încape toată pe ecran.',

  settings: 'Setări',
  key: 'Tonalitate',
  up: 'Urcă tonalitatea',
  down: 'Coboară tonalitatea',
  keyNeedsSong: 'La piesa asta nu se poate schimba aici. Alege tonalitatea în Fir.',
  notation: 'Acordurile scrise cu',
  notations: { letters: 'Litere', nashville: 'Nashville', solfege: 'Solfegiu' },
  light: 'Fundal',
  dark: 'Întunecat',
  bright: 'Luminos',
  clickSound: 'Sunet la click',
  speed: 'Viteza derulării',
  times: (speed: number) => `${speed.toLocaleString('ro')}×`,
}
