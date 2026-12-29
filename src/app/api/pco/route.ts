import { NextRequest, NextResponse } from 'next/server'
import { planningCenterTexts as t } from '@/features/planning-center/texts'

/**
 * Whoever knows a published address can call it, so this route works only under `npm run dev`.
 * Anything not known to be development counts as published.
 */
const isDisabled = () => process.env.NODE_ENV !== 'development'
const refuse = () =>
  NextResponse.json({ source: 'disabled', error: t.disabled }, { status: 403 })

/** Its message may be shown to the user, so it never holds what Planning Center answered */
class PcoError extends Error {
  constructor(
    message: string,
    /** The keys were not accepted; anything else says nothing about them */
    readonly isRefusal: boolean
  ) {
    super(message)
  }
}

function failure(err: unknown): string {
  // Not the error itself: a parsing error quotes the answer
  console.error('[PCO]', err instanceof PcoError ? err.message : 'răspuns neașteptat')
  return err instanceof PcoError ? err.message : t.unreachable
}

const PCO_BASE = 'https://api.planningcenteronline.com/services/v2'

const hasServerKeys = () => !!process.env.PCO_APP_ID?.trim() && !!process.env.PCO_APP_SECRET?.trim()

function getAuthCredentials(req: NextRequest): {
  appId: string
  appSecret: string
  source: 'custom' | 'server'
} | null {
  const customId = req.headers.get('x-pco-app-id')?.trim()
  const customSecret = req.headers.get('x-pco-app-secret')?.trim()

  if (customId && customSecret) {
    return { appId: customId, appSecret: customSecret, source: 'custom' }
  }

  const envId = process.env.PCO_APP_ID?.trim()
  const envSecret = process.env.PCO_APP_SECRET?.trim()

  if (envId && envSecret) {
    return { appId: envId, appSecret: envSecret, source: 'server' }
  }

  return null
}

function buildHeaders(appId: string, appSecret: string): HeadersInit {
  const token = Buffer.from(`${appId}:${appSecret}`, 'utf8').toString('base64')
  return {
    Authorization: `Basic ${token}`,
    Accept: 'application/json',
  }
}

async function pcoGet(path: string, headers: HeadersInit) {
  const url = path.startsWith('http') ? path : `${PCO_BASE}${path}`
  const res = await fetch(url, {
    headers,
    cache: 'no-store',
  })

  if (!res.ok) {
    throw new PcoError(
      res.status === 401
        ? t.refused
        : `Planning Center a răspuns cu eroarea ${res.status}.`,
      res.status === 401 || res.status === 403
    )
  }

  return res.json()
}

function formatSeconds(sec?: number | null): string {
  if (!sec || sec <= 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function mapTeamStatus(raw?: string): 'confirmed' | 'unconfirmed' | 'declined' {
  const val = (raw || '').toLowerCase()
  if (val === 'c' || val === 'confirmed') return 'confirmed'
  if (val === 'd' || val === 'declined') return 'declined'
  return 'unconfirmed'
}

export async function GET(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || 'status'
  if (isDisabled()) {
    return action === 'status'
      ? NextResponse.json({ configured: false, source: 'disabled' })
      : refuse()
  }
  const creds = getAuthCredentials(req)

  if (action === 'status') {
    if (!creds) {
      return NextResponse.json({
        configured: false,
        source: 'none',
      })
    }

    try {
      const headers = buildHeaders(creds.appId, creds.appSecret)
      const root = await pcoGet('', headers)
      return NextResponse.json({
        configured: true,
        source: creds.source,
        orgName: root?.data?.attributes?.name || 'Planning Center Services',
      })
    } catch (err) {
      const error = failure(err)
      // The keys may be good, so nobody should be asked for others
      if (!(err instanceof PcoError && err.isRefusal)) {
        return NextResponse.json({ configured: false, source: creds.source, reason: 'unreachable', error }, { status: 502 })
      }
      return NextResponse.json(
        {
          configured: false,
          source: creds.source,
          reason: 'refused',
          error: t.refused,
          ...(creds.source === 'custom' && { hasServerKeys: hasServerKeys() }),
        },
        { status: 401 }
      )
    }
  }

  if (!creds) {
    return NextResponse.json(
      { error: 'Nu există credențiale Planning Center configurate.' },
      { status: 401 }
    )
  }

  const headers = buildHeaders(creds.appId, creds.appSecret)

  try {
    if (action === 'plans') {
      const stData = await pcoGet('/service_types?per_page=25', headers)
      const serviceTypes: { id: string; name: string }[] = (stData?.data || []).map((st: any) => ({
        id: String(st.id),
        name: st.attributes?.name || 'Serviciu',
      }))

      const failures: unknown[] = []
      const plansPerType = await Promise.all(
        serviceTypes.slice(0, 8).map(async (st) => {
          const collected: any[] = []
          try {
            const future = await pcoGet(
              `/service_types/${st.id}/plans?filter=future&order=sort_date&per_page=6`,
              headers
            )
            for (const p of future?.data || []) {
              collected.push({
                id: String(p.id),
                serviceTypeId: st.id,
                serviceTypeName: st.name,
                title: p.attributes?.title || p.attributes?.series_title || st.name,
                dates: p.attributes?.dates || p.attributes?.short_dates || 'Fără dată',
                sortDate: p.attributes?.sort_date || '',
                isPast: false,
              })
            }
          } catch (err) {
            // The other service types can still be shown
            failures.push(err)
          }

          // Also include the 2 most recent past plans so users can reference or copy them
          try {
            const past = await pcoGet(
              `/service_types/${st.id}/plans?filter=past&order=-sort_date&per_page=2`,
              headers
            )
            for (const p of past?.data || []) {
              collected.push({
                id: String(p.id),
                serviceTypeId: st.id,
                serviceTypeName: st.name,
                title: p.attributes?.title || p.attributes?.series_title || st.name,
                dates: p.attributes?.dates || p.attributes?.short_dates || 'Fără dată',
                sortDate: p.attributes?.sort_date || '',
                isPast: true,
              })
            }
          } catch (err) {
            failures.push(err)
          }
          return collected
        })
      )

      const allPlans = plansPerType.flat()
      // An empty list would say that the church has no plans
      if (!allPlans.length && failures.length) throw failures[0]
      // Sort upcoming plans first (soonest first), then recent past plans (most recent first)
      allPlans.sort((a, b) => {
        if (a.isPast !== b.isPast) return a.isPast ? 1 : -1
        if (!a.isPast) return (a.sortDate || '').localeCompare(b.sortDate || '')
        return (b.sortDate || '').localeCompare(a.sortDate || '')
      })

      return NextResponse.json({
        source: creds.source,
        serviceTypes,
        plans: allPlans,
      })
    }

    if (action === 'plan-details') {
      const serviceTypeId = req.nextUrl.searchParams.get('serviceTypeId')
      const planId = req.nextUrl.searchParams.get('planId')

      if (!serviceTypeId || !planId) {
        return NextResponse.json(
          { error: 'Parametrii serviceTypeId și planId sunt obligatorii.' },
          { status: 400 }
        )
      }

      const [itemsRes, teamRes, notesRes] = await Promise.all([
        pcoGet(
          `/service_types/${serviceTypeId}/plans/${planId}/items?include=song,arrangement,key,item_notes&per_page=100`,
          headers
        ),
        pcoGet(
          `/service_types/${serviceTypeId}/plans/${planId}/team_members?include=team&per_page=100`,
          headers
        ).catch(() => ({ data: [], included: [] })),
        pcoGet(
          `/service_types/${serviceTypeId}/plans/${planId}/notes?per_page=50`,
          headers
        ).catch(() => ({ data: [] })),
      ])

      // Build lookup maps from included resources
      const includedMap = new Map<string, any>()
      for (const inc of itemsRes?.included || []) {
        includedMap.set(`${inc.type}:${inc.id}`, inc)
      }

      const teamNameMap = new Map<string, string>()
      for (const inc of teamRes?.included || []) {
        if (inc.type === 'Team') {
          teamNameMap.set(String(inc.id), inc.attributes?.name || 'Echipă')
        }
      }

      const items = (itemsRes?.data || []).map((item: any, idx: number) => {
        const attr = item.attributes || {}
        const rels = item.relationships || {}

        const songRel = rels.song?.data
        const arrRel = rels.arrangement?.data
        const keyRel = rels.key?.data
        const noteRels: any[] = rels.item_notes?.data || []

        const songObj = songRel ? includedMap.get(`${songRel.type}:${songRel.id}`) : null
        const arrObj = arrRel ? includedMap.get(`${arrRel.type}:${arrRel.id}`) : null
        const keyObj = keyRel ? includedMap.get(`${keyRel.type}:${keyRel.id}`) : null

        const itemNotes = noteRels
          .map((nr) => includedMap.get(`${nr.type}:${nr.id}`))
          .filter(Boolean)
          .map((n: any) => ({
            category: n.attributes?.category_name || 'Notă',
            content: n.attributes?.content || '',
          }))
          .filter((n: any) => n.content.trim().length > 0)

        const rawType = (attr.item_type || 'item').toLowerCase()
        const itemType: 'song' | 'header' | 'item' | 'media' =
          rawType === 'header'
            ? 'header'
            : rawType === 'song'
            ? 'song'
            : rawType === 'media'
            ? 'media'
            : 'item'

        const songKey =
          attr.key_name ||
          keyObj?.attributes?.starting_key ||
          keyObj?.attributes?.name ||
          undefined

        const bpmVal = arrObj?.attributes?.bpm
        const bpm = typeof bpmVal === 'number' && bpmVal > 0 ? Math.round(bpmVal) : undefined
        const meter = arrObj?.attributes?.meter || undefined
        const chartKey = arrObj?.attributes?.chord_chart_key || undefined
        const rawLyrics = arrObj?.attributes?.lyrics || undefined
        const chordChart = arrObj?.attributes?.chord_chart || rawLyrics || undefined
        const arrangementName = arrObj?.attributes?.name || undefined
        const author = songObj?.attributes?.author || undefined

        return {
          id: String(item.id),
          songId: songRel?.id ? String(songRel.id) : undefined,
          arrangementId: arrRel?.id ? String(arrRel.id) : undefined,
          title: attr.title || songObj?.attributes?.title || 'Element fără titlu',
          itemType,
          length: formatSeconds(attr.length),
          lengthSeconds: attr.length || 0,
          sequence: attr.sequence ?? idx + 1,
          description: attr.description || undefined,
          songKey,
          chartKey,
          bpm,
          meter,
          author,
          arrangementName,
          lyrics: rawLyrics,
          chordChart,
          notes: itemNotes,
        }
      })

      const teams = (teamRes?.data || []).map((m: any) => {
        const attr = m.attributes || {}
        const teamId = m.relationships?.team?.data?.id
        const resolvedTeamName =
          (teamId && teamNameMap.get(String(teamId))) ||
          attr.team_name ||
          'Echipă Serviciu'

        return {
          id: String(m.id),
          name: attr.name || 'Membru',
          role: attr.team_position_name || 'Voluntar',
          status: mapTeamStatus(attr.status),
          photoUrl: attr.photo_thumbnail || undefined,
          teamName: resolvedTeamName,
        }
      })

      const planNotes = (notesRes?.data || [])
        .map((n: any) => ({
          id: String(n.id),
          category: n.attributes?.category_name || 'General',
          content: n.attributes?.content || '',
        }))
        .filter((n: any) => n.content.trim().length > 0)

      return NextResponse.json({
        items,
        teams,
        planNotes,
      })
    }

    if (action === 'songs') {
      const q = (req.nextUrl.searchParams.get('q') || '').trim()
      const params = new URLSearchParams({
        per_page: '30',
        order: 'title',
      })
      if (q) {
        params.set('where[title]', q)
      }
      const data = await pcoGet(`/songs?${params.toString()}`, headers)
      const songs = (data?.data || []).map((s: any) => ({
        id: String(s.id),
        title: s.attributes?.title || 'Fără titlu',
        author: s.attributes?.author || undefined,
        themes: s.attributes?.themes || undefined,
        ccliNumber: s.attributes?.ccli_number || undefined,
      }))
      return NextResponse.json({
        totalCount: data?.meta?.total_count ?? songs.length,
        songs,
      })
    }

    if (action === 'song-lyrics') {
      const songId = req.nextUrl.searchParams.get('songId')
      if (!songId) {
        return NextResponse.json({ error: 'Parametrul songId este obligatoriu.' }, { status: 400 })
      }

      const [songRes, arrRes] = await Promise.all([
        pcoGet(`/songs/${songId}`, headers).catch(() => null),
        pcoGet(`/songs/${songId}/arrangements?include=keys&per_page=20`, headers),
      ])

      const keyMap = new Map<string, string>()
      for (const inc of arrRes?.included || []) {
        if (inc.type === 'Key') {
          const kName = inc.attributes?.starting_key || inc.attributes?.name
          if (kName) keyMap.set(String(inc.id), kName)
        }
      }

      const arrangements = (arrRes?.data || []).map((a: any) => {
        const attr = a.attributes || {}
        const keyRels: any[] = a.relationships?.keys?.data || []
        const keys = keyRels.map((k) => keyMap.get(String(k.id))).filter(Boolean) as string[]
        return {
          id: String(a.id),
          name: attr.name || 'Default Arrangement',
          lyrics: attr.lyrics || '',
          chordChart: attr.chord_chart || '',
          // With several keys there is no telling in which one the chords are written
          chordChartKey: attr.chord_chart_key || (keys.length === 1 ? keys[0] : undefined),
          bpm: typeof attr.bpm === 'number' && attr.bpm > 0 ? Math.round(attr.bpm) : undefined,
          meter: attr.meter || undefined,
          keys,
        }
      })

      // Pick the richest arrangement (prefer one with chordChart or lyrics)
      const best =
        arrangements.find((a: any) => a.chordChart?.trim() || a.lyrics?.trim()) ||
        arrangements[0] ||
        null

      return NextResponse.json({
        songId,
        title: songRes?.data?.attributes?.title || 'Piesă PCO',
        author: songRes?.data?.attributes?.author || undefined,
        arrangements,
        best,
      })
    }

    return NextResponse.json({ error: `Acțiune necunoscută: ${action}` }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: failure(err) }, { status: 500 })
  }
}

/**
 * Write operations to Planning Center Services:
 * 1. JSON body { action: 'update-chord-chart', songId, arrangementId, chordChart, chordChartKey?, bpm?, meter? }
 *    -> PATCH /services/v2/songs/{songId}/arrangements/{arrangementId}
 * 2. Multipart FormData { action: 'upload-attachment', file, filename, serviceTypeId, planId, songId?, arrangementId? }
 *    -> POST https://upload.planningcenteronline.com/v2/files -> attach to Plan or Arrangement
 */
export async function POST(req: NextRequest) {
  if (isDisabled()) return refuse()
  const creds = getAuthCredentials(req)
  if (!creds) {
    return NextResponse.json(
      { error: 'Nu există credențiale Planning Center configurate.' },
      { status: 401 }
    )
  }

  const authHeader = buildHeaders(creds.appId, creds.appSecret)
  const contentType = req.headers.get('content-type') || ''

  try {
    // === MODE 1: MULTIPART FILE ATTACHMENT UPLOAD (PDF Whiteboard, .cho ChordPro, .wav Click) ===
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const file = formData.get('file') as File | null
      const filename = String(formData.get('filename') || file?.name || 'setlistmaster_export.pdf')
      const serviceTypeId = String(formData.get('serviceTypeId') || '').trim()
      const planId = String(formData.get('planId') || '').trim()
      const songId = String(formData.get('songId') || '').trim()
      const arrangementId = String(formData.get('arrangementId') || '').trim()

      if (!file) {
        return NextResponse.json({ error: 'Lipsește fișierul pentru upload.' }, { status: 400 })
      }

      // Step 1: Upload raw binary to Planning Center's dedicated file upload endpoint
      const uploadForm = new FormData()
      uploadForm.append('file', file, filename)

      const uploadRes = await fetch('https://upload.planningcenteronline.com/v2/files', {
        method: 'POST',
        headers: {
          Authorization: (authHeader as Record<string, string>).Authorization,
        },
        body: uploadForm,
      })

      if (!uploadRes.ok) {
        if (uploadRes.status === 403) {
          return NextResponse.json(
            {
              error:
                'Contul tău Planning Center nu are permisiune de Editor/Upload pentru atașamente (403 Forbidden). Poți descărca fișierul local și îl poți trimite liderului.',
            },
            { status: 403 }
          )
        }
        return NextResponse.json(
          { error: `Planning Center nu a primit fișierul (eroarea ${uploadRes.status}).` },
          { status: uploadRes.status }
        )
      }

      const uploadJson = await uploadRes.json()
      const fileIdentifier =
        uploadJson?.data?.[0]?.id || uploadJson?.data?.id

      if (!fileIdentifier) {
        return NextResponse.json(
          { error: 'Planning Center nu a returnat un identificator de fișier valid.' },
          { status: 500 }
        )
      }

      // Step 2: Attach uploaded file to Song Arrangement OR to Plan
      const attachUrl =
        songId && arrangementId
          ? `${PCO_BASE}/songs/${songId}/arrangements/${arrangementId}/attachments`
          : serviceTypeId && planId
          ? `${PCO_BASE}/service_types/${serviceTypeId}/plans/${planId}/attachments`
          : null

      if (!attachUrl) {
        return NextResponse.json(
          { error: 'Specifică planul (serviceTypeId + planId) sau piesa (songId + arrangementId) țintă.' },
          { status: 400 }
        )
      }

      const attachRes = await fetch(attachUrl, {
        method: 'POST',
        headers: {
          ...authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          data: {
            type: 'Attachment',
            attributes: {
              file_upload_identifier: fileIdentifier,
              filename,
            },
          },
        }),
      })

      if (!attachRes.ok) {
        if (attachRes.status === 403) {
          return NextResponse.json(
            {
              error:
                'Nu ai drept de Editor pe acest serviciu/piesă din Planning Center (403 Forbidden). Folosește descărcarea locală (.cho / .pdf).',
            },
            { status: 403 }
          )
        }
        return NextResponse.json(
          { error: `Planning Center nu a atașat fișierul (eroarea ${attachRes.status}).` },
          { status: attachRes.status }
        )
      }

      const attached = await attachRes.json()
      return NextResponse.json({
        ok: true,
        attachmentId: attached?.data?.id,
        filename,
      })
    }

    // === MODE 2: DIRECT NATIVE CHORDPRO UPDATE ON ARRANGEMENT ===
    const body = await req.json()
    if (body?.action === 'update-chord-chart') {
      const { songId, arrangementId, chordChart, chordChartKey, bpm, meter } = body as {
        songId?: string
        arrangementId?: string
        chordChart?: string
        chordChartKey?: string
        bpm?: number | null
        meter?: string | null
      }

      if (!songId || !arrangementId || !chordChart?.trim()) {
        return NextResponse.json(
          { error: 'Lipsește songId, arrangementId sau textul ChordPro.' },
          { status: 400 }
        )
      }

      const attributes: Record<string, unknown> = {
        chord_chart: chordChart,
      }
      if (chordChartKey && chordChartKey.trim()) {
        attributes.chord_chart_key = chordChartKey.trim()
      }
      if (typeof bpm === 'number' && bpm >= 20 && bpm <= 300) {
        attributes.bpm = Math.round(bpm)
      }
      if (meter && meter.trim()) {
        attributes.meter = meter.trim()
      }

      const patchRes = await fetch(
        `${PCO_BASE}/songs/${songId}/arrangements/${arrangementId}`,
        {
          method: 'PATCH',
          headers: {
            ...authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            data: {
              type: 'Arrangement',
              id: arrangementId,
              attributes,
            },
          }),
        }
      )

      if (!patchRes.ok) {
        if (patchRes.status === 403) {
          return NextResponse.json(
            {
              error:
                'Contul tău Planning Center nu are permisiune de Editor pe această piesă (403 Forbidden). Poți copia textul ChordPro cu 1 click sau descărca fișierul .cho!',
            },
            { status: 403 }
          )
        }
        return NextResponse.json(
          { error: `Planning Center nu a actualizat acordurile (eroarea ${patchRes.status}).` },
          { status: patchRes.status }
        )
      }

      const updated = await patchRes.json()
      return NextResponse.json({
        ok: true,
        arrangementId: updated?.data?.id || arrangementId,
      })
    }

    return NextResponse.json({ error: 'Acțiune POST necunoscută.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: failure(err) }, { status: 500 })
  }
}
