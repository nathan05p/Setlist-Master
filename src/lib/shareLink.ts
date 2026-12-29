import type { CanvasLayer, LayerType } from '@/types/canvas'
import type { Song } from '@/types/database'
import { getBoardSongs, rowOfLive, type KeyRow, type LiveProgram, type LiveSong } from '@/lib/boardSongs'

type DisplayFormat = 'letters' | 'nashville' | 'solfege'

export interface SharedProgram {
  title: string
  details: string
  program: LiveProgram
  /** The key of each song, as in the program it came from */
  rows: KeyRow[]
  songs: Song[]
  format: DisplayFormat
}

/** Compact form that travels in the link. Everything the viewer needs is inside it. */
interface Payload {
  v: 1
  t: string
  d?: string
  f: DisplayFormat
  songs: {
    t: string
    id?: string
    k?: string | null
    /** The key its chords are written in, when it is not `k`: the drawing of another arrangement */
    ck?: string
    b?: number | null
    m?: string | null
    tr?: number
    box: [number, number, number, number]
  }[]
  layers: {
    t: LayerType
    x: number
    y: number
    w?: number
    h?: number
    r?: number
    p?: number
    s?: string
    /** The song in `songs` it belongs to; missing in links made before songs had a key per row */
    i?: number
    /** 1 when this text is the heading of a song */
    head?: 1
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    c: any
  }[]
}

const round = Math.round

function toPayload({ title, details, program, rows, songs, format }: SharedProgram): Payload {
  const placements = new Map<string, number>()
  const songOf = new Map<string, number>()
  const headings = new Set<string | undefined>()
  for (const drawn of getBoardSongs(program.layers, songs)) {
    const at = program.songs.findIndex((s) => s.key === drawn.key)
    if (at !== -1) drawn.layerIds.forEach((id) => songOf.set(id, at))
    headings.add(drawn.headingId)
  }
  return {
    v: 1,
    t: title,
    d: details || undefined,
    f: format,
    songs: program.songs.map((s) => {
      const drawnFrom = songs.find((x) => x.id === s.songId)
      const writtenIn = drawnFrom?.original_key
      return {
        t: s.title,
        id: s.songId,
        k: s.songKey,
        ck: writtenIn && writtenIn !== s.songKey ? writtenIn : undefined,
        b: s.bpm,
        m: s.meter,
        tr: (rowOfLive(s, rows)?.steps ?? drawnFrom?.transpose_steps) || undefined,
        box: [round(s.bounds.x), round(s.bounds.y), round(s.bounds.width), round(s.bounds.height)],
      }
    }),
    layers: program.layers
      // Audio recordings live only on the device that made them
      .filter((l) => l.type !== 'AUDIO')
      .map((l) => {
        const group = l.placementId || l.groupId
        if (group && !placements.has(group)) placements.set(group, placements.size)
        return {
          t: l.type,
          x: round(l.x),
          y: round(l.y),
          w: l.width === undefined ? undefined : round(l.width),
          h: l.height === undefined ? undefined : round(l.height),
          r: l.rotation ? round(l.rotation * 10) / 10 : undefined,
          p: group ? placements.get(group) : undefined,
          s: l.songRef,
          i: songOf.get(l.id),
          head: headings.has(l.id) || /-title$/.test(l.id) ? 1 : undefined,
          c: l.type === 'DRAWING' ? { ...l.content, points: l.content.points.map(round) } : l.content,
        }
      }),
  }
}

function fromPayload(p: Payload): SharedProgram {
  // The same song can be there twice, in two keys, so each one gets an id of its own. Old links do
  // not say which layer belongs to which, only the song.
  const isTied = p.layers.some((l) => l.i !== undefined)
  const songIdOf = (i: number) => (!isTied && p.songs[i].id) || `shared-song-${i}`
  const rowIdOf = (i: number) => `row-${i}`
  const layers: CanvasLayer[] = p.layers.map((l, i) => ({
    id: `shared-${i}${l.head ? '-title' : ''}`,
    song_id: 'shared',
    type: l.t,
    content: l.c || {},
    x: l.x,
    y: l.y,
    width: l.w,
    height: l.h,
    rotation: l.r || 0,
    z_index: i,
    is_locked: true,
    ...(l.i === undefined
      ? { placementId: l.p === undefined ? undefined : `p${l.p}`, songRef: l.s }
      : { placementId: `s${l.i}`, songRef: songIdOf(l.i), programItemId: rowIdOf(l.i) }),
  }))
  const songs: LiveSong[] = p.songs.map((s, i) => ({
    key: String(i),
    itemId: rowIdOf(i),
    title: s.t,
    songId: songIdOf(i),
    songKey: s.k,
    bpm: s.b,
    meter: s.m,
    bounds: { x: s.box[0], y: s.box[1], width: s.box[2], height: s.box[3] },
  }))
  return {
    title: p.t,
    details: p.d || '',
    format: p.f,
    program: { layers, songs },
    rows: songs.map((s, i) => ({
      itemId: s.itemId!,
      songId: s.songId!,
      title: s.title,
      steps: p.songs[i].tr || 0,
    })),
    songs: songs.map((s, i) => ({
      id: s.songId!,
      user_id: 'shared',
      title: s.title,
      original_key: p.songs[i].ck || s.songKey || 'C',
      tempo: s.bpm ?? null,
      time_signature: s.meter ?? null,
      chart: '',
      notes: '',
      has_track: false,
      track_url: null,
      created_at: '',
      updated_at: '',
      display_format: p.f,
    })),
  }
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const body = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(body).arrayBuffer())
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

export async function encodeShared(shared: SharedProgram): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toPayload(shared)))
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

/** Throws when the text is incomplete or was not made by `encodeShared`. */
export async function decodeShared(code: string): Promise<SharedProgram> {
  const json = await pipe(fromBase64Url(code.trim()), new DecompressionStream('deflate-raw'))
  const payload = JSON.parse(new TextDecoder().decode(json)) as Payload
  if (payload?.v !== 1 || !Array.isArray(payload.layers) || !Array.isArray(payload.songs)) {
    throw new Error('Format necunoscut')
  }
  return fromPayload(payload)
}

/** Public address of the app; falls back to the address it is open on. */
export function getShareOrigin(): { origin: string; isReachable: boolean } {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, '')
  if (configured) return { origin: configured, isReachable: true }
  const { origin, protocol, hostname } = window.location
  const isLocal = /^(localhost|127\.|\[::1\])/.test(hostname) || hostname.endsWith('.localhost')
  return { origin, isReachable: /^https?:$/.test(protocol) && !isLocal }
}

/** Beyond this length some messaging apps cut links short. */
export const LONG_LINK = 8000
