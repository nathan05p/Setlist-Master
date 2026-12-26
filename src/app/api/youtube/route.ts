import { NextRequest, NextResponse } from 'next/server'
import {
  extractYouTubeVideoId,
  formatIsoDuration,
  getYouTubeThumbnail,
  type YouTubeVideo,
} from '@/lib/youtube'

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3'
const DEFAULT_MAX_RESULTS = 12

// Non-personalized EU consent cookie so server-side fetches from Europe don't land on the consent interstitial
const YT_CONSENT_COOKIE = 'CONSENT=YES+cb; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg'

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function readApiKey(req: NextRequest): string | null {
  const headerKey = req.headers.get('x-youtube-api-key')?.trim()
  if (headerKey) return headerKey
  const envKey = process.env.YOUTUBE_API_KEY?.trim()
  return envKey || null
}

interface YtTextRun {
  text?: string
}

interface YtTextNode {
  simpleText?: string
  runs?: YtTextRun[]
}

interface YtThumbnail {
  url?: string
}

interface YtThumbnailOverlay {
  thumbnailOverlayTimeStatusRenderer?: {
    text?: YtTextNode
  }
}

interface YtVideoRenderer {
  videoId?: string
  title?: YtTextNode
  ownerText?: YtTextNode
  longBylineText?: YtTextNode
  shortBylineText?: YtTextNode
  lengthText?: YtTextNode
  shortViewCountText?: YtTextNode
  viewCountText?: YtTextNode
  publishedTimeText?: YtTextNode
  thumbnail?: { thumbnails?: YtThumbnail[] }
  thumbnailOverlays?: YtThumbnailOverlay[]
}

interface YtContentItem {
  videoRenderer?: YtVideoRenderer
  shelfRenderer?: {
    content?: {
      verticalListRenderer?: {
        items?: YtContentItem[]
      }
    }
  }
  reelShelfRenderer?: {
    items?: YtContentItem[]
  }
}

interface YtSection {
  itemSectionRenderer?: {
    contents?: YtContentItem[]
  }
}

interface YtInitialData {
  contents?: {
    twoColumnSearchResultsRenderer?: {
      primaryContents?: {
        sectionListRenderer?: {
          contents?: YtSection[]
        }
      }
    }
    sectionListRenderer?: {
      contents?: YtSection[]
    }
  }
}

interface YtDataApiSearchItem {
  id?: { videoId?: string }
  snippet?: {
    title?: string
    channelTitle?: string
    publishedAt?: string
    thumbnails?: {
      medium?: { url?: string }
      high?: { url?: string }
      default?: { url?: string }
    }
  }
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

function textFromRuns(node: YtTextNode | string | undefined): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (typeof node.simpleText === 'string') return node.simpleText
  if (Array.isArray(node.runs)) {
    return node.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('')
  }
  return ''
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
}

/**
 * Extracts a balanced JSON object literal right after one of the known YouTube bootstrap markers.
 */
function extractJsonObjectAfterMarker(html: string, markers: string[]): YtInitialData | null {
  for (const marker of markers) {
    const markerIdx = html.indexOf(marker)
    if (markerIdx === -1) continue

    const startIdx = html.indexOf('{', markerIdx + marker.length)
    if (startIdx === -1) continue

    let depth = 0
    let inString = false
    let escape = false

    for (let i = startIdx; i < html.length; i++) {
      const ch = html[i]
      if (inString) {
        if (escape) {
          escape = false
        } else if (ch === '\\') {
          escape = true
        } else if (ch === '"') {
          inString = false
        }
        continue
      }

      if (ch === '"') {
        inString = true
      } else if (ch === '{') {
        depth++
      } else if (ch === '}') {
        depth--
        if (depth === 0) {
          const jsonText = html.slice(startIdx, i + 1)
          try {
            return JSON.parse(jsonText) as YtInitialData
          } catch {
            break
          }
        }
      }
    }
  }
  return null
}

function parseVideosFromInitialData(data: YtInitialData, maxResults: number): YouTubeVideo[] {
  const results: YouTubeVideo[] = []
  const seen = new Set<string>()

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents
  const fallbackSections = data?.contents?.sectionListRenderer?.contents
  const sectionList: YtSection[] = Array.isArray(sections)
    ? sections
    : Array.isArray(fallbackSections)
    ? fallbackSections
    : []

  const pushRenderer = (vr: YtVideoRenderer) => {
    const videoId = vr?.videoId
    if (!videoId || typeof videoId !== 'string' || seen.has(videoId)) return
    const title = textFromRuns(vr.title).trim()
    if (!title) return

    const thumbs = vr?.thumbnail?.thumbnails
    const thumbnail =
      Array.isArray(thumbs) && thumbs.length > 0
        ? thumbs[thumbs.length - 1]?.url || getYouTubeThumbnail(videoId)
        : getYouTubeThumbnail(videoId)

    const channel =
      textFromRuns(vr.ownerText).trim() ||
      textFromRuns(vr.longBylineText).trim() ||
      textFromRuns(vr.shortBylineText).trim() ||
      'YouTube'

    const duration =
      textFromRuns(vr.lengthText).trim() ||
      vr?.thumbnailOverlays
        ?.map((o) => textFromRuns(o?.thumbnailOverlayTimeStatusRenderer?.text).trim())
        .find((t) => Boolean(t) && t !== 'LIVE') ||
      undefined

    const viewsText =
      textFromRuns(vr.shortViewCountText).trim() ||
      textFromRuns(vr.viewCountText).trim() ||
      undefined

    const publishedText = textFromRuns(vr.publishedTimeText).trim() || undefined

    seen.add(videoId)
    results.push({
      videoId,
      title,
      channel,
      duration,
      thumbnail: thumbnail.startsWith('//') ? `https:${thumbnail}` : thumbnail,
      viewsText,
      publishedText,
    })
  }

  for (const section of sectionList) {
    const items = section?.itemSectionRenderer?.contents
    if (!Array.isArray(items)) continue
    for (const item of items) {
      if (item?.videoRenderer) {
        pushRenderer(item.videoRenderer)
        if (results.length >= maxResults) return results
      }
      const shelfItems =
        item?.shelfRenderer?.content?.verticalListRenderer?.items ||
        item?.reelShelfRenderer?.items
      if (Array.isArray(shelfItems)) {
        for (const sub of shelfItems) {
          if (sub?.videoRenderer) {
            pushRenderer(sub.videoRenderer)
            if (results.length >= maxResults) return results
          }
        }
      }
    }
  }

  return results
}

async function fetchOEmbedVideo(videoId: string): Promise<YouTubeVideo> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      }
    )
    if (res.ok) {
      const json = await res.json()
      return {
        videoId,
        title: typeof json?.title === 'string' && json.title.trim() ? json.title.trim() : `YouTube (${videoId})`,
        channel:
          typeof json?.author_name === 'string' && json.author_name.trim()
            ? json.author_name.trim()
            : 'YouTube',
        thumbnail:
          typeof json?.thumbnail_url === 'string' && json.thumbnail_url.trim()
            ? json.thumbnail_url.trim()
            : getYouTubeThumbnail(videoId),
      }
    }
  } catch {
    // Fall back to bare video metadata so pasted links always play
  }

  return {
    videoId,
    title: `Clip YouTube (${videoId})`,
    channel: 'YouTube',
    thumbnail: getYouTubeThumbnail(videoId),
  }
}

async function searchWithDataApi(
  query: string,
  apiKey: string,
  maxResults: number
): Promise<YouTubeVideo[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: String(maxResults),
    q: query,
    key: apiKey,
  })

  const res = await fetch(`${YOUTUBE_API_BASE}/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`YouTube Data API (${res.status}): ${text.slice(0, 180) || res.statusText}`)
  }

  const data = await res.json()
  const items: YtDataApiSearchItem[] = Array.isArray(data?.items) ? data.items : []

  const videos: YouTubeVideo[] = items
    .map((item) => {
      const videoId = item?.id?.videoId
      const snippet = item?.snippet
      if (!videoId || !snippet) return null
      const thumb =
        snippet.thumbnails?.medium?.url ||
        snippet.thumbnails?.high?.url ||
        snippet.thumbnails?.default?.url ||
        getYouTubeThumbnail(videoId)

      return {
        videoId,
        title: decodeHtmlEntities(String(snippet.title || '').trim()),
        channel: decodeHtmlEntities(String(snippet.channelTitle || 'YouTube').trim()),
        thumbnail: thumb,
        publishedText: snippet.publishedAt
          ? new Date(snippet.publishedAt).toLocaleDateString('ro-RO', {
              year: 'numeric',
              month: 'short',
            })
          : undefined,
      } as YouTubeVideo
    })
    .filter((v): v is YouTubeVideo => Boolean(v && v.title))

  if (videos.length === 0) return videos

  // Enrich with video durations in one lightweight batch call
  try {
    const detailParams = new URLSearchParams({
      part: 'contentDetails',
      id: videos.map((v) => v.videoId).join(','),
      key: apiKey,
    })
    const detailRes = await fetch(`${YOUTUBE_API_BASE}/videos?${detailParams.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (detailRes.ok) {
      const detailJson = await detailRes.json()
      const durationMap = new Map<string, string>()
      for (const item of detailJson?.items || []) {
        const formatted = formatIsoDuration(item?.contentDetails?.duration)
        if (item?.id && formatted) {
          durationMap.set(String(item.id), formatted)
        }
      }
      return videos.map((v) => ({
        ...v,
        duration: durationMap.get(v.videoId) || v.duration,
      }))
    }
  } catch {
    // Duration enrichment is optional
  }

  return videos
}

async function searchWithYouTubeWeb(query: string, maxResults: number): Promise<YouTubeVideo[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=ro`
  const res = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_USER_AGENT,
      'Accept-Language': 'ro-RO,ro;q=0.9,en-US;q=0.8,en;q=0.7',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      Cookie: YT_CONSENT_COOKIE,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(9000),
  })

  if (!res.ok) {
    throw new Error(`YouTube search page returned ${res.status}`)
  }

  const html = await res.text()
  const initialData = extractJsonObjectAfterMarker(html, [
    'var ytInitialData =',
    'window["ytInitialData"] =',
    'ytInitialData =',
  ])

  if (!initialData) {
    throw new Error('Nu am putut interpreta rezultatele YouTube.')
  }

  return parseVideosFromInitialData(initialData, maxResults)
}

export async function GET(req: NextRequest) {
  const videoIdParam = req.nextUrl.searchParams.get('videoId')?.trim()
  if (videoIdParam) {
    const id = extractYouTubeVideoId(videoIdParam)
    if (!id) {
      return NextResponse.json({ error: 'ID YouTube invalid.' }, { status: 400 })
    }
    const video = await fetchOEmbedVideo(id)
    return NextResponse.json({ videos: [video], source: 'direct' })
  }

  const query = (req.nextUrl.searchParams.get('q') || '').trim()
  if (!query) {
    return NextResponse.json({ error: 'Introdu un termen de căutare sau un link YouTube.' }, { status: 400 })
  }

  const maxRaw = Number(req.nextUrl.searchParams.get('max') || DEFAULT_MAX_RESULTS)
  const maxResults = Number.isFinite(maxRaw) ? Math.max(1, Math.min(20, Math.round(maxRaw))) : DEFAULT_MAX_RESULTS

  // Direct YouTube URL or 11-char ID — always works without any API key
  const directId = extractYouTubeVideoId(query)
  if (directId) {
    const video = await fetchOEmbedVideo(directId)
    return NextResponse.json({ videos: [video], source: 'direct', query })
  }

  const apiKey = readApiKey(req)
  let apiError: string | null = null

  if (apiKey) {
    try {
      const videos = await searchWithDataApi(query, apiKey, maxResults)
      return NextResponse.json({ videos, source: 'api', query })
    } catch (err: unknown) {
      apiError = getErrorMessage(err, 'Eroare YouTube Data API')
      console.warn('[YouTube API fallback]', apiError)
    }
  }

  try {
    const videos = await searchWithYouTubeWeb(query, maxResults)
    return NextResponse.json({ videos, source: 'youtube-web', query })
  } catch (err: unknown) {
    console.error('[YouTube Search Error]', err)
    return NextResponse.json(
      {
        videos: [],
        code: 'SEARCH_UNAVAILABLE',
        error:
          apiError ||
          'Căutarea automată YouTube nu este disponibilă momentan. Poți lipi direct linkul clipului sau adăuga o cheie YouTube API.',
      },
      { status: 502 }
    )
  }
}
