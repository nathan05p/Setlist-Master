import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSafeStorage } from '@/lib/safeStorage'

const makeId = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`

export interface HubDocument {
  id: string
  title: string
  category: 'Program' | 'Notițe' | 'Stage Plot' | 'Ghid'
  content: string
  updatedAt: string
  author: string
}

export interface HubAudioAsset {
  id: string
  title: string
  kind: 'stem' | 'track' | 'click' | 'demo'
  bpm: number
  songKey: string
  durationSec: number
  instrument?: string
  dataUrl?: string
  createdAt: string
}

export interface HubScore {
  id: string
  title: string
  songKey: string
  bpm: number
  meter: string
  chordPro: string
  updatedAt: string
}

export interface TeamContact {
  id: string
  name: string
  role: string
  email: string
  color: string
  online: boolean
}

export interface SharedAttachment {
  type: 'board' | 'audio' | 'score' | 'document' | 'lyrics'
  refId: string
  title: string
  subtitle: string
}

export interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  text: string
  attachment?: SharedAttachment
  createdAt: string
}

export interface ChatThread {
  id: string
  type: 'direct' | 'group'
  title: string
  memberIds: string[]
  messages: ChatMessage[]
  updatedAt: string
}

const INITIAL_CONTACTS: TeamContact[] = [
  { id: 'c1', name: 'Andrei Popa', role: 'Chitarist', email: 'andrei@trupa.ro', color: '#354659', online: true },
  { id: 'c2', name: 'Elena Ionescu', role: 'Vocalist', email: 'elena@trupa.ro', color: '#8E7334', online: true },
  { id: 'c3', name: 'Matei Radu', role: 'Clăpar', email: 'matei@trupa.ro', color: '#3E463D', online: false },
  { id: 'c4', name: 'Daniel Stan', role: 'Toboșar', email: 'daniel@trupa.ro', color: '#1F1F1D', online: true },
  { id: 'c5', name: 'Mara Luca', role: 'Bassist', email: 'mara@trupa.ro', color: '#5C5A54', online: false },
]

const INITIAL_DOCS: HubDocument[] = [
  {
    id: 'doc-1',
    title: 'Ordine serviciu — Duminică dimineață',
    category: 'Program',
    author: 'Music Director',
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    content:
      '09:00 — Soundcheck complet\n09:30 — Repetiție tranziții (G → D → A)\n10:00 — Deschidere (Doamne Numele-Ți Înalț · 110 BPM)\n10:12 — Moment de închinare (Oceans · 66 BPM)\n10:25 — Refren de încheiere & predică',
  },
  {
    id: 'doc-2',
    title: 'Stage Plot & IEM Routing',
    category: 'Stage Plot',
    author: 'Sound Engineer',
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
    content:
      'Ch 1-2: Vocal Lead + Back 1\nCh 3: Chitară acustică (DI)\nCh 4-5: Clape Stereo (Nord Stage)\nCh 6: Bass DI\nCh 7-8: Track & Click (Stereo Split — Click L / Guide+Pad R)',
  },
  {
    id: 'doc-3',
    title: 'Ghid tranziții dinamice',
    category: 'Ghid',
    author: 'Music Director',
    updatedAt: new Date(Date.now() - 345600000).toISOString(),
    content:
      '1. Menține pad-ul activ pe tonalitatea piesei următoare cu 2 măsuri înainte.\n2. Toboșarul anunță count-in de 1 măsură pentru piesele upbeat.\n3. La trecerea 4/4 → 3/4, redu tobele la kick moale pe ultimii 2 timpi.',
  },
]

const INITIAL_AUDIO: HubAudioAsset[] = [
  {
    id: 'aud-1',
    title: 'Warm Pad — Key G (Drone)',
    kind: 'stem',
    bpm: 72,
    songKey: 'G',
    durationSec: 184,
    instrument: 'Pad',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'aud-2',
    title: 'Oceans — Acoustic Guide Stem',
    kind: 'stem',
    bpm: 66,
    songKey: 'D',
    durationSec: 262,
    instrument: 'Acoustic',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: 'aud-3',
    title: 'Click Track 110 BPM (4/4)',
    kind: 'click',
    bpm: 110,
    songKey: 'G',
    durationSec: 218,
    instrument: 'Click',
    createdAt: new Date(Date.now() - 259200000).toISOString(),
  },
  {
    id: 'aud-4',
    title: 'Refren nou — Ideea de joi',
    kind: 'demo',
    bpm: 96,
    songKey: 'A',
    durationSec: 64,
    instrument: 'Voice',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
]

const INITIAL_SCORES: HubScore[] = [
  {
    id: 'scr-1',
    title: 'Oceans (Where Feet May Fail)',
    songKey: 'D',
    bpm: 66,
    meter: '4/4',
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    chordPro:
      '{title: Oceans}\n{key: D}\n{tempo: 66}\n\n[Verse 1]\n[Bm]You call me out [A/C#]upon the [D]waters\nThe great un[A]known, where feet may [G]fail\n\n[Chorus]\n[G]And I will [D]call upon Your [A]name\n[G]Keep my eyes a[D]bove the [A]waves',
  },
  {
    id: 'scr-2',
    title: 'Cât de Mare Ești',
    songKey: 'A',
    bpm: 72,
    meter: '4/4',
    updatedAt: new Date(Date.now() - 172800000).toISOString(),
    chordPro:
      '{title: Cât de Mare Ești}\n{key: A}\n{tempo: 72}\n\n[Verse 1]\n[A]Splendoare de Împărat, [F#m]în slavă îmbrăcat\n[D]Pământul va cânta, pământul [E]va cânta\n\n[Chorus]\n[A]Cât de mare ești [E/G#]Tu\nVoi cânta cât de [F#m]mare ești Tu\n[D]Toți vor vedea [E]cât de mare ești [A]Dumnezeu',
  },
]

const INITIAL_THREADS: ChatThread[] = [
  {
    id: 'th-group-1',
    type: 'group',
    title: 'Echipa de Duminică',
    memberIds: ['c1', 'c2', 'c3', 'c4'],
    updatedAt: new Date(Date.now() - 1800000).toISOString(),
    messages: [
      {
        id: 'm1',
        senderId: 'c1',
        senderName: 'Andrei Popa',
        text: 'Am pregătit tonul de chitară pentru Oceans. Începem direct în D?',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'm2',
        senderId: 'c2',
        senderName: 'Elena Ionescu',
        text: 'Da, e perfect în D! Trimite-mi te rog și stem-ul de pad dacă îl ai gata.',
        attachment: {
          type: 'audio',
          refId: 'aud-1',
          title: 'Warm Pad — Key G (Drone)',
          subtitle: 'Stem · 72 BPM · Key G',
        },
        createdAt: new Date(Date.now() - 1800000).toISOString(),
      },
    ],
  },
  {
    id: 'th-direct-1',
    type: 'direct',
    title: 'Matei Radu',
    memberIds: ['c3'],
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
    messages: [
      {
        id: 'm3',
        senderId: 'c3',
        senderName: 'Matei Radu',
        text: 'Am actualizat partitura cu acordurile de la bridge.',
        attachment: {
          type: 'score',
          refId: 'scr-2',
          title: 'Cât de Mare Ești',
          subtitle: 'Partitură · Key A · 72 BPM',
        },
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
  },
]

interface HubState {
  documents: HubDocument[]
  audioAssets: HubAudioAsset[]
  scores: HubScore[]
  contacts: TeamContact[]
  threads: ChatThread[]

  addDocument: (doc: Omit<HubDocument, 'id' | 'updatedAt'>) => string
  updateDocument: (id: string, patch: Partial<HubDocument>) => void
  removeDocument: (id: string) => void

  addAudioAsset: (asset: Omit<HubAudioAsset, 'id' | 'createdAt'>) => string
  removeAudioAsset: (id: string) => void

  addScore: (score: Omit<HubScore, 'id' | 'updatedAt'>) => string
  updateScore: (id: string, patch: Partial<HubScore>) => void
  removeScore: (id: string) => void

  createThread: (params: {
    type: 'direct' | 'group'
    title: string
    memberIds: string[]
  }) => string
  sendMessage: (params: {
    threadId: string
    senderId: string
    senderName: string
    text: string
    attachment?: SharedAttachment
  }) => void
}

export const useHubStore = create<HubState>()(
  persist(
    (set) => ({
      documents: INITIAL_DOCS,
      audioAssets: INITIAL_AUDIO,
      scores: INITIAL_SCORES,
      contacts: INITIAL_CONTACTS,
      threads: INITIAL_THREADS,

      addDocument: (doc) => {
        const id = makeId('doc')
        set((state) => ({
          documents: [{ ...doc, id, updatedAt: new Date().toISOString() }, ...state.documents],
        }))
        return id
      },
      updateDocument: (id, patch) =>
        set((state) => ({
          documents: state.documents.map((d) =>
            d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d
          ),
        })),
      removeDocument: (id) =>
        set((state) => ({ documents: state.documents.filter((d) => d.id !== id) })),

      addAudioAsset: (asset) => {
        const id = makeId('aud')
        set((state) => ({
          audioAssets: [{ ...asset, id, createdAt: new Date().toISOString() }, ...state.audioAssets],
        }))
        return id
      },
      removeAudioAsset: (id) =>
        set((state) => ({ audioAssets: state.audioAssets.filter((a) => a.id !== id) })),

      addScore: (score) => {
        const id = makeId('scr')
        set((state) => ({
          scores: [{ ...score, id, updatedAt: new Date().toISOString() }, ...state.scores],
        }))
        return id
      },
      updateScore: (id, patch) =>
        set((state) => ({
          scores: state.scores.map((s) =>
            s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
          ),
        })),
      removeScore: (id) =>
        set((state) => ({ scores: state.scores.filter((s) => s.id !== id) })),

      createThread: ({ type, title, memberIds }) => {
        const id = makeId('th')
        set((state) => ({
          threads: [
            {
              id,
              type,
              title: title.trim() || (type === 'group' ? 'Grup nou' : 'Conversație'),
              memberIds,
              messages: [],
              updatedAt: new Date().toISOString(),
            },
            ...state.threads,
          ],
        }))
        return id
      },
      sendMessage: ({ threadId, senderId, senderName, text, attachment }) => {
        const now = new Date().toISOString()
        set((state) => ({
          threads: state.threads
            .map((th) =>
              th.id === threadId
                ? {
                    ...th,
                    updatedAt: now,
                    messages: [
                      ...th.messages,
                      {
                        id: makeId('msg'),
                        senderId,
                        senderName,
                        text,
                        attachment,
                        createdAt: now,
                      },
                    ],
                  }
                : th
            )
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        }))
      },
    }),
    {
      name: 'setlist-hub-store-v1',
      storage: createSafeStorage(),
    }
  )
)
