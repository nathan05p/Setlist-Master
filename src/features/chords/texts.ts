import { counted } from '@/lib/romanian'

const quoted = (title: string) => `„${title}”`

export const chordsTexts = {
  title: 'Acorduri',
  add: 'Piesă nouă',
  search: 'Caută o piesă',
  searchHint: 'Titlu, vers, tonalitate',
  clear: 'Șterge căutarea',

  filters: 'Ce piese se văd',
  all: 'Toate',
  todo: 'De completat',
  here: 'Pe acest dispozitiv',
  noneHere: 'Nicio piesă de aici nu se potrivește.',
  allDone: 'Toate piesele au acorduri.',
  noSongs: 'Nu ai încă nicio piesă. Caut-o în Planning Center sau adaugă una nouă.',
  noSongsHere: 'Nu ai încă nicio piesă. Adaug-o pe prima.',
  noChords: 'fără acorduri',
  chords: (n: number) => counted(n, 'acord', 'acorduri'),
  noKey: '–',

  planning: 'În Planning Center',
  searching: 'Se caută…',
  noneThere: (query: string) => `Nimic în Planning Center pentru ${quoted(query)}.`,
  typeToSearch: 'Scrie titlul ca să cauți și în Planning Center.',
  bring: 'Adu piesa',
  brought: (title: string) => `${quoted(title)} e acum în piesele tale.`,
  noChartThere: (title: string) => `${quoted(title)} nu are versuri sau acorduri în Planning Center. Am adus doar titlul.`,
  failed: 'Planning Center nu a răspuns. Încearcă din nou.',

  chooseTitle: 'Alege o piesă din listă',
  chooseHint: 'Pui acordurile pe cuvinte, le asculți, le copiezi de la o strofă la alta și le trimiți în Planning Center.',
  back: 'Toate piesele',
}
