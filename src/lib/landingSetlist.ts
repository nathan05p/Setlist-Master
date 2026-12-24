import type { Folder, Song } from '@/types/database'
import type { PcoItem, PcoPlan } from '@/store/usePcoStore'
import type { BoardSetlistWidgetState } from '@/store/useBoardSetlistStore'

export interface LandingSetlistSong {
  id: string
  title: string
  key: string
  bpm: number | null
  meter: string
  progression?: string
  note?: string
  librarySongId?: string
  setlistId?: string
  boardId?: string
  isPlaceholder?: boolean
}

export interface LandingSetlistOption {
  id: string
  source: 'pco' | 'board' | 'local' | 'preview'
  sourceBadge: string
  label: string
  subtitle: string
  songs: LandingSetlistSong[]
  setlistId?: string
  boardId?: string
  planId?: string
  serviceTypeId?: string
}

export const PREVIEW_SETLIST: LandingSetlistOption = {
  id: 'preview-sunday',
  source: 'preview',
  sourceBadge: 'Previzualizare program',
  label: 'Duminică, 27 decembrie',
  subtitle: 'Serviciu de închinare · 3 piese pregătite',
  songs: [
    {
      id: 'pv-1',
      title: 'Cât de mare ești',
      key: 'G',
      bpm: 72,
      meter: '4/4',
      progression: 'G · Em7 · C · D',
      isPlaceholder: true,
    },
    {
      id: 'pv-2',
      title: 'Numele Tău înălțăm',
      key: 'D',
      bpm: 128,
      meter: '4/4',
      progression: 'D · G · Bm7 · A',
      isPlaceholder: true,
    },
    {
      id: 'pv-3',
      title: 'Mărețul har',
      key: 'A',
      bpm: 96,
      meter: '3/4',
      progression: 'A · D · E · F#m7',
      isPlaceholder: true,
    },
  ],
}

export function formatNextSundayRo(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? 0 : 7 - day
  const target = new Date(now)
  target.setDate(now.getDate() + diff)
  const formatted = target.toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function extractProgression(song?: Song): string | undefined {
  if (!song?.structure?.length) return undefined
  const firstWithProg = song.structure.find((s) => s.progression && s.progression.trim().length > 0)
  if (!firstWithProg?.progression) return undefined
  return firstWithProg.progression
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .join(' · ')
}

export function buildLandingSetlistOptions(params: {
  folders: Folder[]
  songs: Song[]
  byBoard: Record<string, BoardSetlistWidgetState>
  boards: { id: string; name: string; details?: string }[]
  pcoPlans: PcoPlan[]
  pcoCurrentPlanId: string | null
  pcoCurrentPlanItems: PcoItem[]
  pcoOrgName: string | null
  hasCompletedSetup: boolean
  isPcoConnected: boolean
}): LandingSetlistOption[] {
  const {
    folders,
    songs,
    byBoard,
    boards,
    pcoPlans,
    pcoCurrentPlanId,
    pcoCurrentPlanItems,
    pcoOrgName,
    hasCompletedSetup,
    isPcoConnected,
  } = params

  const options: LandingSetlistOption[] = []

  // 1. Planning Center cached upcoming plan (highest priority if connected & populated)
  if (isPcoConnected && pcoCurrentPlanItems.length > 0) {
    const pcoSongs = pcoCurrentPlanItems.filter((it) => it.itemType === 'song')
    if (pcoSongs.length > 0) {
      const matchedPlan =
        pcoPlans.find((p) => p.id === pcoCurrentPlanId) ||
        pcoPlans.find((p) => !p.isPast) ||
        pcoPlans[0]

      options.push({
        id: `pco-${matchedPlan?.id || 'current'}`,
        source: 'pco',
        sourceBadge: pcoOrgName ? `PCO · ${pcoOrgName}` : 'Planning Center',
        label: matchedPlan?.dates || matchedPlan?.title || formatNextSundayRo(),
        subtitle: matchedPlan?.serviceTypeName
          ? `${matchedPlan.serviceTypeName} · ${pcoSongs.length} ${pcoSongs.length === 1 ? 'piesă' : 'piese'}`
          : `${pcoSongs.length} piese sincronizate`,
        planId: matchedPlan?.id,
        serviceTypeId: matchedPlan?.serviceTypeId,
        songs: pcoSongs.slice(0, 6).map((s) => ({
          id: `pco-song-${s.id}`,
          title: s.title,
          key: s.songKey || 'G',
          bpm: s.bpm || null,
          meter: s.meter || '4/4',
          note: s.arrangementName,
        })),
      })
    }
  }

  // 2. Active Board Setlists cached locally
  for (const board of boards) {
    const widget = byBoard[board.id]
    if (widget && widget.items.length > 0) {
      options.push({
        id: `board-${board.id}`,
        source: 'board',
        sourceBadge: 'Tablă salvată local',
        label: board.name,
        subtitle:
          board.details ||
          `${widget.items.length} ${widget.items.length === 1 ? 'piesă' : 'piese'} în ordine`,
        boardId: board.id,
        songs: widget.items.slice(0, 6).map((it) => ({
          id: `board-song-${it.id}`,
          title: it.title,
          key: it.songKey || 'G',
          bpm: it.bpm || null,
          meter: it.meter || '4/4',
          note: it.note,
          librarySongId: it.librarySongId,
          boardId: board.id,
        })),
      })
    }
  }

  // 3. Local Library Setlists (always available when saved in cache)
  const localSetlists = folders.flatMap((f) =>
    (f.setlists || []).map((sl) => ({ setlist: sl, folderName: f.name }))
  )

  for (const { setlist, folderName } of localSetlists) {
    const mappedSongs: LandingSetlistSong[] = (setlist.songIds || [])
      .map((sId) => songs.find((s) => s.id === sId))
      .filter((s): s is Song => Boolean(s))
      .slice(0, 6)
      .map((song) => ({
        id: `local-${setlist.id}-${song.id}`,
        title: song.title,
        key: song.original_key || 'G',
        bpm: song.tempo || null,
        meter: song.time_signature || '4/4',
        progression: extractProgression(song),
        note: song.theme,
        librarySongId: song.id,
        setlistId: setlist.id,
      }))

    if (mappedSongs.length > 0) {
      options.push({
        id: `local-${setlist.id}`,
        source: 'local',
        sourceBadge: hasCompletedSetup ? 'Salvat în contul tău' : folderName,
        label: setlist.name,
        subtitle:
          setlist.details ||
          `${mappedSongs.length} ${mappedSongs.length === 1 ? 'piesă' : 'piese'} pregătite`,
        setlistId: setlist.id,
        songs: mappedSongs,
      })
    }
  }

  if (options.length === 0) {
    return [
      {
        ...PREVIEW_SETLIST,
        label: formatNextSundayRo(),
      },
    ]
  }

  return options.slice(0, 4)
}

/**
 * Lightweight zero-dependency Web Audio metronome tick for instant BPM audition on the landing page.
 */
let sharedAudioCtx: AudioContext | null = null

export function playMetronomeTick(accent = false): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx()
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {})
    }
    const now = sharedAudioCtx.currentTime
    const osc = sharedAudioCtx.createOscillator()
    const gain = sharedAudioCtx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1046.5 : 740, now)
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, now + 0.045)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(accent ? 0.16 : 0.08, now + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)

    osc.connect(gain)
    gain.connect(sharedAudioCtx.destination)

    osc.start(now)
    osc.stop(now + 0.075)
  } catch {
    // Audio playback silently ignored if blocked by browser policy
  }
}
