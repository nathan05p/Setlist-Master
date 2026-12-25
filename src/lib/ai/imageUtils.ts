export interface AttachedImage {
  id: string
  dataUrl: string
  name: string
  sizeKb: number
}

export interface ExtractedSongMeta {
  title: string
  key: string
  bpm: number | null
  meter: string
}

export interface ParsedAiReply {
  displayText: string
  chordGroups: string[][]
  lyricsBlock: string | null
  songMeta: ExtractedSongMeta | null
}

export const MAX_AI_IMAGES = 3
const MAX_IMAGE_DIM = 1400
const JPEG_QUALITY = 0.82

/**
 * Compresses an uploaded or camera-captured image client-side to a crisp JPEG data URL
 * so OCR remains sharp while staying well below serverless payload limits (~6 MB).
 */
export function compressImageFile(file: File): Promise<AttachedImage> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Te rog selectează o imagine (JPG, PNG, WebP).'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Nu am putut citi fișierul imagine.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Imagine invalidă sau coruptă.'))
      img.onload = () => {
        const naturalW = img.naturalWidth || img.width
        const naturalH = img.naturalHeight || img.height
        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(naturalW, naturalH, 1))
        const targetW = Math.max(1, Math.round(naturalW * scale))
        const targetH = Math.max(1, Math.round(naturalH * scale))

        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas indisponibil în acest browser.'))
          return
        }

        // White background preserves legibility for transparent PNG screenshots
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, targetW, targetH)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, targetW, targetH)

        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
        const base64Len = dataUrl.split(',')[1]?.length || 0
        const sizeKb = Math.max(1, Math.round((base64Len * 3) / 4 / 1024))

        resolve({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          dataUrl,
          name: file.name || 'fotografie.jpg',
          sizeKb,
        })
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function extractChordGroups(text: string): string[][] {
  const matches = Array.from(text.matchAll(/\[CHORDS:\s*([^\]]+)\]/gi))
  return matches
    .map((m) =>
      m[1]
        .split(/[\s,|–—-]+/)
        .map((c) => c.trim())
        .filter((c) => c.length > 0 && /^[A-G][#b]?/.test(c))
    )
    .filter((arr) => arr.length > 0)
}

export function parseAiReply(raw: string): ParsedAiReply {
  const chordGroups = extractChordGroups(raw)

  let lyricsBlock: string | null = null
  const lyricsMatch = raw.match(/\[LYRICS\]([\s\S]*?)\[\/LYRICS\]/i)
  if (lyricsMatch && lyricsMatch[1].trim().length > 0) {
    lyricsBlock = lyricsMatch[1].trim()
  }

  let songMeta: ExtractedSongMeta | null = null
  const metaMatch = raw.match(/\[SONG:\s*([^\]]+)\]/i)
  if (metaMatch && metaMatch[1]) {
    const parts = metaMatch[1].split('|').map((p) => p.trim())
    const title = parts[0] || ''
    const rawKey = (parts[1] || 'G').replace(/^(gam[aă]|key)\s*:?\s*/i, '').trim()
    const rawBpm = parts[2] ? parseInt(parts[2].replace(/[^\d]/g, ''), 10) : NaN
    const rawMeter = parts[3] && /^\d+\s*\/\s*\d+$/.test(parts[3]) ? parts[3].replace(/\s+/g, '') : '4/4'
    if (title.length > 0) {
      songMeta = {
        title,
        key: /^[A-G][#b]?m?$/i.test(rawKey)
          ? rawKey.charAt(0).toUpperCase() + rawKey.slice(1)
          : 'G',
        bpm: Number.isFinite(rawBpm) && rawBpm >= 30 && rawBpm <= 260 ? rawBpm : null,
        meter: rawMeter,
      }
    }
  }

  const displayText = raw
    .replace(/\[CHORDS:\s*([^\]]+)\]/gi, '')
    .replace(/\[SONG:\s*([^\]]+)\]/gi, '')
    .replace(/\[\/?LYRICS\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return {
    displayText,
    chordGroups,
    lyricsBlock,
    songMeta,
  }
}
