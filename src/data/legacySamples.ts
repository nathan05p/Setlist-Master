import type { OldLibrary, OldSong } from '@/domain/migration'

const sample = (
  id: string,
  title: string,
  original_key: string,
  tempo: number,
  time_signature: string,
  theme: string,
  has_track: boolean,
  sections: [id: string, name: string, progression: string][] | null
): OldSong => ({
  id,
  user_id: 'u1',
  title,
  original_key,
  tempo,
  time_signature,
  theme,
  has_track,
  lyrics: null,
  structure: sections?.map(([sid, name, progression]) => ({ id: sid, name, progression, lyrics: '' })) ?? null,
  track_url: null,
  created_at: '',
  updated_at: '',
})

const setlist = (id: string, name: string, details: string, songIds: string[]) => ({
  id,
  user_id: 'u1',
  folder_id: 'f1',
  name,
  event_date: null,
  details,
  created_at: '',
  songIds,
})

/** The examples the app shipped with, without their lyrics */
export const LEGACY_SAMPLES: OldLibrary = {
  songs: [
    sample('1', 'Oceans (Where Feet May Fail)', 'D', 66, '4/4', 'Închinare', false, [
      ['s1', 'Verse 1', 'Bm  A/C#  D  A  G'],
      ['s2', 'Chorus', 'G  D  A  G  A'],
      ['s3', 'Bridge', 'Bm  G  D  A'],
    ]),
    sample('2', 'Doamne Numele-Ți Înalț', 'G', 110, '4/4', 'Laudă', true, [
      ['s4', 'Verse 1', 'G  C  D  C'],
      ['s5', 'Chorus', 'G  C  D  Em  C  D  G'],
    ]),
    sample('3', 'Cât de Mare Ești', 'A', 72, '4/4', 'Adorație', false, [
      ['s6', 'Verse 1', 'A  F#m  D  E'],
      ['s7', 'Chorus', 'A  E/G#  F#m  D  E  A'],
    ]),
    sample('4', 'Mărețul Har', 'F', 70, '3/4', 'Imn', false, null),
  ],
  folders: [
    {
      id: 'f1',
      user_id: 'u1',
      name: 'Programe Biserică',
      parent_id: null,
      created_at: '',
      setlists: [
        setlist('sl1', 'Duminică, 3 aug', 'Serviciu de dimineață • 10:00', ['1', '2']),
        setlist('sl2', 'Duminică, 10 aug', 'Seară de închinare', ['3', '4']),
      ],
    },
  ],
  boards: [],
}
