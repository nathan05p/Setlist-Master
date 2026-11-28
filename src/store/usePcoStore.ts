import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface PcoPlan {
  id: string
  title: string
  dates: string
  serviceTypeName: string
}

export interface PcoItem {
  id: string
  title: string
  itemType: 'song' | 'header' | 'item' | 'media'
  length: string
  sequence: number
  description?: string
}

export interface PcoTeamMember {
  id: string
  name: string
  role: string
  status: string
  photoUrl?: string
  teamName: string
}

interface PcoState {
  appId: string | null
  appSecret: string | null
  
  // Cache for UI
  plans: PcoPlan[]
  currentPlanId: string | null
  currentPlanItems: PcoItem[]
  currentPlanTeams: PcoTeamMember[]
  
  isLoading: boolean
  error: string | null

  // Actions
  setCredentials: (appId: string, appSecret: string) => void
  clearCredentials: () => void
  
  setPlans: (plans: PcoPlan[]) => void
  setCurrentPlan: (planId: string) => void
  setCurrentPlanData: (items: PcoItem[], teams: PcoTeamMember[]) => void
  
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export const usePcoStore = create<PcoState>()(
  persist(
    (set) => ({
      appId: null,
      appSecret: null,
      
      plans: [],
      currentPlanId: null,
      currentPlanItems: [],
      currentPlanTeams: [],
      
      isLoading: false,
      error: null,

      setCredentials: (appId, appSecret) => set({ appId, appSecret, error: null }),
      clearCredentials: () => set({ appId: null, appSecret: null, plans: [], currentPlanId: null, currentPlanItems: [], currentPlanTeams: [] }),
      
      setPlans: (plans) => set({ plans }),
      setCurrentPlan: (planId) => set({ currentPlanId: planId }),
      setCurrentPlanData: (items, teams) => set({ currentPlanItems: items, currentPlanTeams: teams }),
      
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'setlist-master-pco-storage',
      partialize: (state) => ({ appId: state.appId, appSecret: state.appSecret }), // Only persist credentials
    }
  )
)
