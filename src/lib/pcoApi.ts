import {
  PcoItem,
  PcoPlan,
  PcoPlanNote,
  PcoServiceType,
  PcoTeamMember,
  usePcoStore,
} from '@/store/usePcoStore'

function getProxyHeaders(): Record<string, string> {
  const { appId, appSecret } = usePcoStore.getState()
  const headers: Record<string, string> = {}
  if (appId && appSecret) {
    headers['x-pco-app-id'] = appId
    headers['x-pco-app-secret'] = appSecret
  }
  return headers
}

export async function checkPcoStatus(): Promise<{
  configured: boolean
  source: 'server' | 'custom' | 'none' | 'disabled'
  orgName?: string
  error?: string
  /** The keys saved in this browser were refused, but the server has its own */
  hasServerKeys?: boolean
}> {
  const res = await fetch('/api/pco?action=status', {
    headers: getProxyHeaders(),
  })
  const answer = await res.json()
  // Something on the way can answer in place of the server, as a hotel network does
  if (!answer?.source) throw new TypeError('unexpected answer')
  // It says nothing about the keys
  if (answer.reason === 'unreachable') throw new Error(answer.error)
  return answer
}

export async function fetchPcoPlans(): Promise<{
  serviceTypes: PcoServiceType[]
  plans: PcoPlan[]
}> {
  const res = await fetch('/api/pco?action=plans', {
    headers: getProxyHeaders(),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare PCO (${res.status})`)
  }
  return {
    serviceTypes: data.serviceTypes || [],
    plans: data.plans || [],
  }
}

export async function fetchPlanDetails(
  serviceTypeId: string,
  planId: string
): Promise<{
  items: PcoItem[]
  teams: PcoTeamMember[]
  planNotes: PcoPlanNote[]
}> {
  const params = new URLSearchParams({
    action: 'plan-details',
    serviceTypeId,
    planId,
  })
  const res = await fetch(`/api/pco?${params.toString()}`, {
    headers: getProxyHeaders(),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare la încărcarea planului (${res.status})`)
  }
  return {
    items: data.items || [],
    teams: data.teams || [],
    planNotes: data.planNotes || [],
  }
}

export interface PcoCatalogSong {
  id: string
  title: string
  author?: string
  themes?: string
  ccliNumber?: number
}

export interface PcoArrangementLyrics {
  id: string
  name: string
  lyrics: string
  chordChart: string
  chordChartKey?: string
  bpm?: number
  meter?: string
  keys: string[]
}

export async function searchPcoSongs(query = ''): Promise<{
  totalCount: number
  songs: PcoCatalogSong[]
}> {
  const params = new URLSearchParams({ action: 'songs' })
  if (query.trim()) params.set('q', query.trim())
  const res = await fetch(`/api/pco?${params.toString()}`, {
    headers: getProxyHeaders(),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare căutare piese PCO (${res.status})`)
  }
  return {
    totalCount: data.totalCount ?? 0,
    songs: data.songs || [],
  }
}

export async function fetchPcoSongLyrics(songId: string): Promise<{
  songId: string
  title: string
  author?: string
  arrangements: PcoArrangementLyrics[]
  best: PcoArrangementLyrics | null
}> {
  const params = new URLSearchParams({ action: 'song-lyrics', songId })
  const res = await fetch(`/api/pco?${params.toString()}`, {
    headers: getProxyHeaders(),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare extragere versuri PCO (${res.status})`)
  }
  return data
}

/**
 * Updates a song's native Chord Chart (ChordPro format) directly in Planning Center Services
 * so every band member gets automatic transposition in PCO Music Stand.
 */
export async function updatePcoChordChart(params: {
  songId: string
  arrangementId: string
  chordChart: string
  chordChartKey?: string
  bpm?: number | null
  meter?: string | null
}): Promise<{ ok: boolean; arrangementId?: string }> {
  const res = await fetch('/api/pco', {
    method: 'POST',
    headers: {
      ...getProxyHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'update-chord-chart',
      ...params,
    }),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare actualizare Chord Chart (${res.status})`)
  }
  return data
}

/**
 * Uploads a real file (Whiteboard PDF, .cho ChordPro file, or Click Track WAV)
 * directly to a Planning Center Plan or Song Arrangement!
 */
export async function uploadToPco(
  fileBlob: Blob,
  filename: string,
  planId: string,
  opts?: { serviceTypeId?: string; songId?: string; arrangementId?: string }
): Promise<{ ok: boolean; attachmentId?: string; filename?: string }> {
  const state = usePcoStore.getState()
  const matchedPlan = state.plans.find((p) => p.id === planId)
  const serviceTypeId = opts?.serviceTypeId || matchedPlan?.serviceTypeId || ''

  const formData = new FormData()
  formData.append('file', fileBlob, filename)
  formData.append('filename', filename)
  if (serviceTypeId) formData.append('serviceTypeId', serviceTypeId)
  if (planId) formData.append('planId', planId)
  if (opts?.songId) formData.append('songId', opts.songId)
  if (opts?.arrangementId) formData.append('arrangementId', opts.arrangementId)

  const res = await fetch('/api/pco', {
    method: 'POST',
    headers: getProxyHeaders(),
    body: formData,
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Eroare upload PCO (${res.status})`)
  }
  return data
}
