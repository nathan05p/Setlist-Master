import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface PcoServiceType {
  id: string
  name: string
}

export interface PcoPlan {
  id: string
  serviceTypeId: string
  serviceTypeName: string
  title: string
  dates: string
  sortDate?: string
  isPast?: boolean
}

export interface PcoItemNote {
  category: string
  content: string
}

export interface PcoItem {
  id: string
  songId?: string
  arrangementId?: string
  title: string
  itemType: 'song' | 'header' | 'item' | 'media'
  length: string
  lengthSeconds?: number
  sequence: number
  description?: string
  songKey?: string
  /** The key the chart is written in; `songKey` is the key of the day */
  chartKey?: string
  bpm?: number
  meter?: string
  author?: string
  arrangementName?: string
  lyrics?: string
  chordChart?: string
  notes?: PcoItemNote[]
}

export interface PcoTeamMember {
  id: string
  name: string
  role: string
  status: 'confirmed' | 'unconfirmed' | 'declined' | string
  photoUrl?: string
  teamName: string
}

export interface PcoPlanNote {
  id: string
  category: string
  content: string
}

interface PcoState {
  appId: string | null
  appSecret: string | null
  serverConnected: boolean
  orgName: string | null

  serviceTypes: PcoServiceType[]
  plans: PcoPlan[]
  currentPlanId: string | null
  currentPlanItems: PcoItem[]
  currentPlanTeams: PcoTeamMember[]
  currentPlanNotes: PcoPlanNote[]

  isLoading: boolean
  error: string | null

  setCredentials: (appId: string, appSecret: string) => void
  clearCredentials: () => void
  setServerStatus: (connected: boolean, orgName?: string | null) => void

  setPlansData: (serviceTypes: PcoServiceType[], plans: PcoPlan[]) => void
  setCurrentPlan: (planId: string) => void
  setCurrentPlanData: (
    items: PcoItem[],
    teams: PcoTeamMember[],
    planNotes?: PcoPlanNote[]
  ) => void

  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export const usePcoStore = create<PcoState>()(
  persist(
    (set) => ({
      appId: null,
      appSecret: null,
      serverConnected: false,
      orgName: null,

      serviceTypes: [],
      plans: [],
      currentPlanId: null,
      currentPlanItems: [],
      currentPlanTeams: [],
      currentPlanNotes: [],

      isLoading: false,
      error: null,

      setCredentials: (appId, appSecret) => set({ appId, appSecret, error: null }),
      clearCredentials: () =>
        set({
          appId: null,
          appSecret: null,
          plans: [],
          serviceTypes: [],
          currentPlanId: null,
          currentPlanItems: [],
          currentPlanTeams: [],
          currentPlanNotes: [],
        }),
      setServerStatus: (serverConnected, orgName = null) =>
        set({ serverConnected, orgName }),

      setPlansData: (serviceTypes, plans) => set({ serviceTypes, plans }),
      setCurrentPlan: (planId) => set({ currentPlanId: planId }),
      setCurrentPlanData: (items, teams, planNotes = []) =>
        set({
          currentPlanItems: items,
          currentPlanTeams: teams,
          currentPlanNotes: planNotes,
        }),

      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'setlist-master-pco-storage',
      partialize: (state) => ({
        appId: state.appId,
        appSecret: state.appSecret,
        serverConnected: state.serverConnected,
        orgName: state.orgName,
        serviceTypes: state.serviceTypes,
        plans: state.plans.slice(0, 12),
        currentPlanId: state.currentPlanId,
        currentPlanItems: state.currentPlanItems.slice(0, 40).map((it) => ({
          id: it.id,
          songId: it.songId,
          arrangementId: it.arrangementId,
          title: it.title,
          itemType: it.itemType,
          length: it.length,
          lengthSeconds: it.lengthSeconds,
          sequence: it.sequence,
          songKey: it.songKey,
          chartKey: it.chartKey,
          bpm: it.bpm,
          meter: it.meter,
          author: it.author,
          arrangementName: it.arrangementName,
        })),
      }),
    }
  )
)
