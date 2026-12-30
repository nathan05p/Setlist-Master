import { counted } from '@/lib/romanian'

const quoted = (title: string) => `„${title}”`

export const mapTexts = {
  title: 'Hartă',
  label: 'Harta programelor',
  hint: 'Trage un fir din punctul unui card până la altă lună, la un grup sau la alt program.',
  newGroup: 'Grup nou',
  groupName: 'Grup nou',
  arrange: 'Aranjează',
  arranged: 'Cardurile sunt din nou la locul lor.',
  zoomIn: 'Mărește',
  zoomOut: 'Micșorează',
  showAll: 'Arată tot',

  thisMonth: 'Luna aceasta',
  undated: 'Fără dată',
  programs: (n: number) => (n ? counted(n, 'program', 'programe') : 'Niciun program'),
  addHere: (hub: string) => `Program nou în ${hub}`,
  newProgram: 'Program nou',

  menu: (title: string) => `Mai multe pentru ${title}`,
  openThread: 'Deschide în Fir',
  openBoard: 'Deschide pe Tablă',
  asThread: 'Arată ca foaie A4',
  asBoard: 'Arată ca tablă',
  rename: 'Redenumește',
  copy: 'Fă o copie',
  linkTo: 'Leagă de…',
  sendSongs: 'Trimite piese în…',
  remove: 'Șterge',
  name: 'Nume',

  linkHere: 'Leagă aici',
  linkHint: 'Același program, văzut din două locuri',
  copyHere: 'Fă o copie aici',
  copyHint: 'Un program separat, cu tabla lui',
  cancel: 'Renunță',
  linked: (title: string, hub: string) => `${quoted(title)} e legat de ${hub}.`,
  already: (title: string, hub: string) => `${quoted(title)} e deja în ${hub}.`,
  unlink: (title: string, hub: string) => `Desfă legătura dintre ${hub} și ${title}`,
  unlinked: 'Legătura a fost desfăcută.',
  undo: 'Anulează',

  linkTitle: (title: string) => `De ce legi ${quoted(title)}?`,
  linkText: 'Programul rămâne unul singur; apare și acolo.',
  byDate: 'după dată',

  songsTitle: (title: string) => `Trimite piese din ${quoted(title)}`,
  songsTo: 'În programul',
  songsNote: 'Se adaugă la sfârșit, cu tonalitatea și tempoul de aici.',
  noSongs: (title: string) => `${quoted(title)} nu are încă piese de trimis.`,
  inThere: 'e deja acolo',
  send: (n: number) => (n ? `Adaugă ${counted(n, 'piesă', 'piese')}` : 'Alege piese'),
  sent: (n: number, title: string) => `Am adăugat ${counted(n, 'piesă', 'piese')} în ${quoted(title)}.`,
  open: 'Deschide',

  removeGroupTitle: (title: string) => `Ștergi grupul ${quoted(title)}?`,
  removeGroupText: 'Se șterg doar grupul și legăturile lui. Programele rămân.',
}
