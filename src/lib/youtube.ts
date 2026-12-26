export interface YouTubeVideo {
  videoId: string
  title: string
  channel: string
  duration?: string
  thumbnail: string
  publishedText?: string
  viewsText?: string
}

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/

/**
 * Extracts an 11-character YouTube video ID from a raw ID or any common YouTube URL
 * (watch, youtu.be, shorts, embed, live, music.youtube.com, m.youtube.com).
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  if (VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed
  }

  let candidate = trimmed
  if (!/^https?:\/\//i.test(candidate) && /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)/i.test(candidate)) {
    candidate = `https://${candidate}`
  }

  try {
    const url = new URL(candidate)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id && VIDEO_ID_REGEX.test(id) ? id : null
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = url.searchParams.get('v')
      if (v && VIDEO_ID_REGEX.test(v)) return v

      const segments = url.pathname.split('/').filter(Boolean)
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0]) &&
        VIDEO_ID_REGEX.test(segments[1])
      ) {
        return segments[1]
      }
    }
  } catch {
    // Not a valid URL — fall back to a light pattern match below
  }

  const fallbackMatch = trimmed.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([a-zA-Z0-9_-]{11})/)
  return fallbackMatch ? fallbackMatch[1] : null
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
}

export function buildYouTubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  options?: { autoplay?: boolean; loop?: boolean }
): string {
  const params = new URLSearchParams({
    playsinline: '1', // Ensures inline playback on iPad/iOS Safari & Android tablets
    rel: '0',
    modestbranding: '1',
    enablejsapi: '1',
  })

  if (options?.autoplay !== false) {
    params.set('autoplay', '1')
  }

  if (options?.loop) {
    params.set('loop', '1')
    params.set('playlist', videoId)
  }

  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`
}

export function formatIsoDuration(iso?: string): string | undefined {
  if (!iso) return undefined
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!match) return undefined
  const h = Number(match[1] || 0)
  const m = Number(match[2] || 0)
  const s = Number(match[3] || 0)
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}
