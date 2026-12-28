import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'
import { Song, Folder, Board } from '@/types/database'

const generateId = () => Math.random().toString(36).substring(2, 15)

export interface LibraryState {
  songs: Song[]
  folders: Folder[]

  addSong: (song: Omit<Song, 'id'>, targetSetlistId?: string) => string
  updateSong: (id: string, attrs: Partial<Song>) => void
  removeSong: (id: string) => void

  addFolder: (name: string) => void
  addSetlistToFolder: (folderId: string, name: string) => string
  removeSetlist: (setlistId: string) => void
  addSongToSetlist: (setlistId: string, songId: string) => void
  removeSongFromSetlist: (setlistId: string, songId: string) => void

  boards: Board[]
  addBoard: (name: string) => string
  removeBoard: (id: string) => void
  updateBoardDetails: (id: string, details: string) => void
  updateSetlistDetails: (id: string, details: string) => void

  customDraggables: Record<string, string[]>
  addCustomDraggable: (category: string, item: string) => void
}

const mockSongs: Song[] = [
  {
    id: '1',
    user_id: 'u1',
    title: 'Oceans (Where Feet May Fail)',
    tempo: 66,
    time_signature: '4/4',
    original_key: 'D',
    has_track: false,
    theme: 'Închinare',
    lyrics:
      "[Verse 1]\nYou call me out upon the waters\nThe great unknown, where feet may fail\nAnd there I find You in the mystery\nIn oceans deep, my faith will stand\n\n[Chorus]\nAnd I will call upon Your name\nAnd keep my eyes above the waves\nWhen oceans rise\nMy soul will rest in Your embrace\nFor I am Yours and You are mine\n\n[Bridge]\nSpirit lead me where my trust is without borders\nLet me walk upon the waters\nWherever You would call me",
    structure: [
      { id: 's1', name: 'Verse 1', progression: 'Bm  A/C#  D  A  G', lyrics: '' },
      { id: 's2', name: 'Chorus', progression: 'G  D  A  G  A', lyrics: '' },
      { id: 's3', name: 'Bridge', progression: 'Bm  G  D  A', lyrics: '' },
    ],
    track_url: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: '2',
    user_id: 'u1',
    title: 'Doamne Numele-Ți Înalț',
    tempo: 110,
    time_signature: '4/4',
    original_key: 'G',
    has_track: true,
    theme: 'Laudă',
    lyrics:
      "[Verse 1]\nDoamne, Numele-Ți înalț\nDoamne, laudă-Ți cânt Ție\nFericit sunt că Te am\nFericit de-a Ta iertare\n\n[Chorus]\nTu ai venit de sus să ne arăți calea\nDe pe pământ pe cruce să plătești vina\nDe pe cruce în mormânt\nDin mormânt la cer înălțat\nDoamne, Numele-Ți înalț",
    structure: [
      { id: 's4', name: 'Verse 1', progression: 'G  C  D  C', lyrics: '' },
      { id: 's5', name: 'Chorus', progression: 'G  C  D  Em  C  D  G', lyrics: '' },
    ],
    track_url: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: '3',
    user_id: 'u1',
    title: 'Cât de Mare Ești',
    tempo: 72,
    time_signature: '4/4',
    original_key: 'A',
    has_track: false,
    theme: 'Adorație',
    lyrics:
      "[Verse 1]\nSplendoare de Împărat, în slavă îmbrăcat\nPământul va cânta, pământul va cânta\nLumină-I haina Sa, și noaptea nu va sta\nFugind din fața Sa, fugind din fața Sa\n\n[Chorus]\nCât de mare ești Tu\nVoi cânta cât de mare ești Tu\nToți vor vedea cât de mare ești Dumnezeu",
    structure: [
      { id: 's6', name: 'Verse 1', progression: 'A  F#m  D  E', lyrics: '' },
      { id: 's7', name: 'Chorus', progression: 'A  E/G#  F#m  D  E  A', lyrics: '' },
    ],
    track_url: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: '4',
    user_id: 'u1',
    title: 'Mărețul Har',
    tempo: 70,
    time_signature: '3/4',
    original_key: 'F',
    has_track: false,
    theme: 'Imn',
    lyrics:
      "[Verse 1]\nMărețul har m-a mântuit\nPe mine din păcat\nPierdut eram, dar m-a găsit\nDe moarte m-a scăpat",
    structure: null,
    track_url: null,
    created_at: '',
    updated_at: '',
  },
]

const mockFolders: Folder[] = [
  {
    id: 'f1',
    user_id: 'u1',
    name: 'Programe Biserică',
    parent_id: null,
    created_at: '',
    setlists: [
      {
        id: 'sl1',
        user_id: 'u1',
        folder_id: 'f1',
        name: 'Duminică, 3 aug',
        event_date: null,
        details: 'Serviciu de dimineață • 10:00',
        created_at: '',
        songIds: ['1', '2'],
      },
      {
        id: 'sl2',
        user_id: 'u1',
        folder_id: 'f1',
        name: 'Duminică, 10 aug',
        event_date: null,
        details: 'Seară de închinare',
        created_at: '',
        songIds: ['3', '4'],
      },
    ],
  },
]

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set) => ({
      songs: mockSongs,
      folders: mockFolders,
      boards: [],
      customDraggables: {},

      addSong: (songData, targetSetlistId) => {
        const newSong: Song = { ...songData, id: generateId() }
        set((state) => {
          let newFolders = state.folders
          let actualTargetSetlistId = targetSetlistId

          if (!actualTargetSetlistId && state.folders.length > 0 && (state.folders[0].setlists || []).length > 0) {
            actualTargetSetlistId = (state.folders[0].setlists || [])[0].id
          }

          if (actualTargetSetlistId) {
            newFolders = state.folders.map((folder) => ({
              ...folder,
              setlists: (folder.setlists || []).map((sl) =>
                sl.id === actualTargetSetlistId
                  ? { ...sl, songIds: [...(sl.songIds || []), newSong.id] }
                  : sl
              ),
            }))
          }

          return {
            songs: [...state.songs, newSong],
            folders: newFolders,
          }
        })
        return newSong.id
      },

      updateSong: (id, attrs) =>
        set((state) => ({
          songs: state.songs.map((song) => (song.id === id ? { ...song, ...attrs } : song)),
        })),

      removeSong: (id) =>
        set((state) => ({
          songs: state.songs.filter((song) => song.id !== id),
          folders: state.folders.map((folder) => ({
            ...folder,
            setlists: (folder.setlists || []).map((sl) => ({
              ...sl,
              songIds: (sl.songIds || []).filter((sId) => sId !== id),
            })),
          })),
        })),

      addFolder: (name) =>
        set((state) => ({
          folders: [
            ...state.folders,
            {
              id: generateId(),
              user_id: 'local',
              name,
              parent_id: null,
              created_at: new Date().toISOString(),
              setlists: [],
            },
          ],
        })),

      addSetlistToFolder: (folderId, name) => {
        const newId = generateId()
        set((state) => ({
          folders: state.folders.map((f) =>
            f.id === folderId
              ? {
                  ...f,
                  setlists: [
                    ...(f.setlists || []),
                    {
                      id: newId,
                      user_id: 'local',
                      folder_id: folderId,
                      name,
                      event_date: null,
                      details: null,
                      created_at: new Date().toISOString(),
                      songIds: [],
                    },
                  ],
                }
              : f
          ),
        }))
        return newId
      },

      removeSetlist: (setlistId) =>
        set((state) => ({
          folders: state.folders.map((f) => ({
            ...f,
            setlists: (f.setlists || []).filter((sl) => sl.id !== setlistId),
          })),
        })),

      addSongToSetlist: (setlistId, songId) =>
        set((state) => ({
          folders: state.folders.map((f) => ({
            ...f,
            setlists: (f.setlists || []).map((sl) =>
              sl.id === setlistId && !(sl.songIds || []).includes(songId)
                ? { ...sl, songIds: [...(sl.songIds || []), songId] }
                : sl
            ),
          })),
        })),

      removeSongFromSetlist: (setlistId, songId) =>
        set((state) => ({
          folders: state.folders.map((f) => ({
            ...f,
            setlists: (f.setlists || []).map((sl) =>
              sl.id === setlistId
                ? { ...sl, songIds: (sl.songIds || []).filter((id) => id !== songId) }
                : sl
            ),
          })),
        })),

      addBoard: (name) => {
        const id = generateId()
        set((state) => ({
          boards: [...state.boards, { id, name }],
        }))
        return id
      },

      removeBoard: (id) =>
        set((state) => ({
          boards: state.boards.filter((b) => b.id !== id),
        })),

      updateBoardDetails: (id, details) =>
        set((state) => ({
          boards: state.boards.map((b) => (b.id === id ? { ...b, details } : b)),
        })),

      updateSetlistDetails: (id, details) =>
        set((state) => ({
          folders: state.folders.map((f) => ({
            ...f,
            setlists: (f.setlists || []).map((sl) => (sl.id === id ? { ...sl, details } : sl)),
          })),
        })),

      addCustomDraggable: (category, item) =>
        set((state) => ({
          customDraggables: {
            ...state.customDraggables,
            [category]: [...(state.customDraggables[category] || []), item],
          },
        })),
    }),
    {
      name: 'setlist-library-storage-v2',
      storage: createSafeStorage(),
    }
  )
)
