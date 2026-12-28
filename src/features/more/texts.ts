import type { MoreSection } from '@/features/shell/routes'

export const moreTexts = {
  title: 'Mai multe',
  sections: {
    partituri: { label: 'Partituri', hint: 'Foi în format ChordPro' },
    audio: { label: 'Audio', hint: 'Stem-uri, negative și demo-uri' },
    documente: { label: 'Documente', hint: 'Notițe pentru repetiții și echipă' },
    click: { label: 'Generator click', hint: 'Metronom și export WAV sau MP4' },
    opendaw: { label: 'OpenDAW', hint: 'Mixer cu mai multe piste, în browser' },
    setari: { label: 'Setări', hint: 'Contul de pe acest dispozitiv' },
  } satisfies Record<MoreSection, { label: string; hint: string }>,
}

export const accountTexts = {
  region: 'Contul tău',
  switchAccount: 'Schimbă contul',
  editProfile: 'Editează profilul',
  signOut: 'Deconectare',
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
