const quoted = (title: string) => `„${title}”`

export const toolsTexts = {
  title: 'Instrumente',
  hint: 'Un sunet, o gamă sau un tempo, la îndemână când pregătești.',

  piano: 'Pian',
  modes: { note: 'Notă', scale: 'Gamă', chord: 'Acord', find: 'Ce acord e?' },
  modesLabel: 'Ce vrei să auzi',
  roots: 'Nota de bază',
  lower: 'Cu o octavă mai jos',
  higher: 'Cu o octavă mai sus',
  octave: (n: number) => `Octava ${n}`,
  bass: 'Bas',
  sameBass: 'la fel',
  play: 'Ascultă',
  stop: 'Oprește',
  how: 'Cum se aude',
  together: 'Împreună',
  apart: 'Pe rând',
  up: 'Urcă',
  down: 'Coboară',
  upDown: 'Urcă și coboară',
  instrument: 'Sunetul',
  findHint: 'Apasă clapele pe care le auzi și îți spun acordul.',
  unknown: 'Încă nu formează un acord cunoscut',
  clear: 'Golește',

  metronome: 'Metronom',
  tempo: 'Tempo',
  slower: 'Mai încet',
  faster: 'Mai repede',
  tap: 'Bate ritmul',
  tapHint: 'Apasă de câteva ori în ritmul dorit',
  meter: 'Măsură',
  start: 'Pornește',
  sounds: 'Sunete și export',

  toBoard: 'Pune pe o tablă',
  onBoard: (what: string, title: string) => `${what} e pe tabla ${quoted(title)}.`,
  attach: 'Atașează la un program',
  attached: (title: string) => `Metronomul e atașat la ${quoted(title)}. Îl găsești în Fir și pe tablă.`,
  open: 'Deschide',
  noPrograms: 'Nu ai încă niciun program.',
}

export const NAMES: Record<string, string> = {
  C: 'Do', 'C#': 'Do♯', D: 'Re', Eb: 'Mi♭', E: 'Mi', F: 'Fa', 'F#': 'Fa♯', G: 'Sol', Ab: 'La♭', A: 'La', Bb: 'Si♭', B: 'Si',
}

export const SCALES: { group: string; scales: [id: string, label: string][] }[] = [
  {
    group: 'De bază',
    scales: [
      ['major', 'Majoră'],
      ['minor', 'Minoră naturală'],
      ['harmonic minor', 'Minoră armonică'],
      ['melodic minor', 'Minoră melodică'],
    ],
  },
  {
    group: 'Pentatonice și blues',
    scales: [
      ['major pentatonic', 'Pentatonică majoră'],
      ['minor pentatonic', 'Pentatonică minoră'],
      ['blues', 'Blues minor'],
      ['major blues', 'Blues major'],
    ],
  },
  {
    group: 'Moduri',
    scales: [
      ['dorian', 'Dorian'],
      ['phrygian', 'Frigian'],
      ['lydian', 'Lidian'],
      ['mixolydian', 'Mixolidian'],
      ['locrian', 'Locrian'],
    ],
  },
  {
    group: 'Rare',
    scales: [
      ['harmonic major', 'Majoră armonică'],
      ['phrygian dominant', 'Frigian dominant'],
      ['lydian dominant', 'Lidian dominant'],
      ['whole tone', 'În tonuri'],
      ['diminished', 'Micșorată'],
      ['altered', 'Alterată'],
    ],
  },
]

export const CHORDS: { group: string; types: [id: string, label: string][] }[] = [
  { group: 'Simple', types: [['', 'major'], ['m', 'm'], ['5', '5'], ['dim', 'dim'], ['aug', 'aug']] },
  { group: 'Deschise', types: [['sus2', 'sus2'], ['sus4', 'sus4'], ['add9', 'add9'], ['madd9', 'madd9'], ['6', '6'], ['m6', 'm6'], ['69', '6/9']] },
  { group: 'Cu septimă', types: [['7', '7'], ['maj7', 'maj7'], ['m7', 'm7'], ['7sus4', '7sus4'], ['m7b5', 'm7♭5'], ['dim7', 'dim7'], ['mMaj7', 'mMaj7']] },
  { group: 'Bogate', types: [['9', '9'], ['maj9', 'maj9'], ['m9', 'm9'], ['11', '11'], ['m11', 'm11'], ['13', '13'], ['maj13', 'maj13'], ['7b9', '7♭9'], ['7#9', '7♯9'], ['maj7#11', 'maj7♯11']] },
]
