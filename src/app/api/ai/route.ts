import { getCloudflareContext } from '@opennextjs/cloudflare'
import { NextRequest, NextResponse } from 'next/server'
import { AI_HISTORY, AI_PICTURE_HISTORY, MAX_AI_BODY, MAX_AI_TEXT } from '@/lib/ai/limits'
import { checkAiLimit } from '@/lib/ai/rateLimit'
import { isRaw } from '@/lib/safeStorage'

export type AiModelKey = 'llama70b' | 'mistral' | 'fast'
export type AiMode = 'creative' | 'help'

interface ModelConfig {
  id: string
  envKey: string
  label: string
  maxTokens: number
  temperature: number
  reasoningEffort?: 'low' | 'medium' | 'high'
  supportsVision?: boolean
}

const MODEL_MAP: Record<AiModelKey, ModelConfig> = {
  fast: {
    id: 'nvidia/nemotron-3.5-bolt-e4b',
    envKey: 'NVIDIA_API_KEY_FAST',
    label: 'Nemotron 3.5 Bolt',
    maxTokens: 1200,
    temperature: 0.55,
    supportsVision: true,
  },
  llama70b: {
    id: 'minimaxai/minimax-m3.1-flash',
    envKey: 'NVIDIA_API_KEY_LLAMA',
    label: 'MiniMax M3.1 Flash',
    maxTokens: 1400,
    temperature: 0.65,
    supportsVision: true,
  },
  mistral: {
    id: 'mistralai/mistral-large-4-1t-a52b',
    envKey: 'NVIDIA_API_KEY_MISTRAL',
    label: 'Mistral Large 4',
    maxTokens: 1200,
    temperature: 0.6,
    reasoningEffort: 'low',
    supportsVision: true,
  },
}

const VISION_FALLBACK_MODELS: ModelConfig[] = [
  {
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    envKey: 'NVIDIA_API_KEY_FAST',
    label: 'Nemotron Super VL',
    maxTokens: 2200,
    temperature: 0.25,
    supportsVision: true,
  },
  {
    id: 'meta/llama-3.2-90b-vision-instruct',
    envKey: 'NVIDIA_API_KEY_LLAMA',
    label: 'Llama 3.2 Vision 90B',
    maxTokens: 2200,
    temperature: 0.25,
    supportsVision: true,
  },
  {
    id: 'meta/llama-3.2-11b-vision-instruct',
    envKey: 'NVIDIA_API_KEY_FAST',
    label: 'Llama 3.2 Vision 11B',
    maxTokens: 2200,
    temperature: 0.25,
    supportsVision: true,
  },
]

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions'
const MAX_IMAGES_PER_MSG = 3
const DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/

interface IncomingMessage {
  role: 'user' | 'assistant'
  content: string
  images?: { dataUrl: string; name?: string }[]
}

function sanitizeImages(images?: { dataUrl: string; name?: string }[]): string[] {
  if (!Array.isArray(images)) return []
  return images
    .map((img) => (typeof img?.dataUrl === 'string' ? img.dataUrl.trim() : ''))
    .filter((url) => DATA_URL_REGEX.test(url) && url.length <= 4_500_000)
    .slice(0, MAX_IMAGES_PER_MSG)
}

function buildSystemPrompt(
  mode: AiMode,
  context?: Record<string, unknown>,
  hasImages = false
): string {
  const ctxLines: string[] = []
  const short = (value: unknown) => String(value).slice(0, 200)
  if (context?.setlistName) ctxLines.push(`Program activ: ${short(context.setlistName)}`)
  if (context?.songTitle) ctxLines.push(`Piesă activă: ${short(context.songTitle)}`)
  if (context?.songKey) ctxLines.push(`Tonalitate (Gamă): ${short(context.songKey)}`)
  if (context?.bpm) ctxLines.push(`Tempo: ${short(context.bpm)} BPM`)
  if (Array.isArray(context?.setlistSongs) && context.setlistSongs.length > 0) {
    ctxLines.push(`Piesele din program: ${context.setlistSongs.slice(0, 60).map(short).join(', ')}`)
  }

  const contextBlock =
    ctxLines.length > 0 ? `\nContext curent din studio:\n${ctxLines.join('\n')}\n` : ''

  const visionInstructions = hasImages
    ? `
MOD EXTRAGERE DIN IMAGINE (OCR & MUZICĂ — FOARTE IMPORTANT):
Utilizatorul ți-a atașat una sau mai multe fotografii (foaie cu versuri, acorduri, program/setlist tipărit sau scris de mână, captură de ecran sau notițe de repetiție).
- Transcrie EXACT textul vizibil, păstrând diacriticele românești (ă, â, î, ș, ț) unde apar sau sunt evidente, fără să inventezi strofe lipsă.
- Dacă ceva este greu de citit/neclar, marchează cu [neclar].
- Dacă imaginea conține o **piesă / versuri**, include:
  1. O linie de metadate exact în formatul:
     [SONG: Titlul piesei | Gama | BPM | Măsura]
     (lasă gol dacă lipsește ex: [SONG: Titlu | G |  | 4/4])
  2. Versurile curate, păstrând secțiunile ([Verse 1], [Chorus], [Bridge], [Refren], [Strofa 1]), exact între:
     [LYRICS]
     ...versurile aici...
     [/LYRICS]
- Pentru orice acorduri sau progresii distincte identificate în poză, pune și linii separate:
  [CHORDS: G D/F# Em7 Cadd9]
  ca utilizatorul să le poată asculta și pune instant pe tablă.
- Dacă imaginea conține un **program / setlist** cu mai multe piese, listează-le ordonat (nr. titlu — gamă — BPM — măsură — notițe) și menționează orice indicații pentru echipă (intrare, dinamică, tranziții, vorbitor/rugăciune).
- Dacă imaginea conține **notițe** generale, transcrie-le curat cu bullet points.
`
    : ''

  if (mode === 'help') {
    return `Ești asistentul oficial al aplicației **SetlistMaster** (workspace vizual pentru muzicieni și Music Directors).
Răspunde concis, prietenos și clar în limba română (cu pași scurți și bullet points).

Ecranele de azi ale aplicației, pe care trebuie să le explici precis:
- **Meniul:** Acasă, Piese, Acorduri, Hartă, Instrumente și Mai multe (pe ecran mare sunt cardurile de pe Acasă, iar „‹ Acasă” din stânga sus te întoarce; pe telefon sunt în bara de jos, cu Instrumente în Mai multe).
- **Acasă:** programul următor cu piesele lui, carduri spre Fir, Tablă, Piese, Acorduri, Hartă, Instrumente și Mai multe, apoi celelalte programe. „Adaugă program” creează unul nou, cu nume și dată sau din Planning Center (importul merge doar din versiunea pornită pe calculatorul utilizatorului).
- **Program:** un program are două vederi, **Fir** și **Tablă**, și butonul **Live**.
- **Fir:** ordinea programului, cu piese și momente (predică, rugăciune, anunțuri). Rândurile se trag ca să le muți; fiecare piesă are tonalitatea, tempoul, clickul, notița și tranziția ei. Din meniul programului: PDF, Partajează, Duplică, Șterge.
- **Tablă:** foaia liberă a programului. Zoom cu Ctrl+Scroll; tasta **H** sau **Space** ținut apăsat mută tabla fără să atingă elementele; dublu-click pe un text îl editează. Uneltele stau în bara flotantă, iar panoul din dreapta are tonalitatea, afișarea acordurilor (litere, Nashville, solfegiu) și straturile.
- **Live:** programul pe scenă. Se pornește cu butonul **Live** din program; săgețile ←/→ schimbă piesa, iar **ESC** iese.
- **Piese:** toate piesele, cu căutare. Fișa unei piese are acordurile, tonalitatea, tempoul și programele în care apare.
- **Acorduri:** în stânga lista pieselor, cu o singură căutare prin cele de aici și cele din Planning Center; în dreapta editorul: alegi acordul din gamă și apeși pe cuvânt. Are și Text, ChordPro, AI, înapoi și înainte.
- **Hartă:** toate programele pe o suprafață, legate de lunile și grupurile lor. Din punctul unui card tragi un fir: spre altă lună sau un grup îl legi ori faci o copie, spre alt program trimiți piese. Meniul cardului: deschide, redenumește, copie, leagă, șterge.
- **Instrumente:** pian cu note, game și acorduri, „Ce acord e?”, și metronomul, care se poate atașa la un program. Ce alegi se poate pune pe o tablă.
- **Mai multe:** Partituri, Audio, Documente, Generator click (metronom și export WAV sau MP4) și Setări.
- **Fotografii în AI Chat:** poți face o poză sau încărca ori lipi (Ctrl+V) imagini cu programe, versuri sau acorduri, pentru transcriere și adăugare pe tablă sau în Piese.
Dacă nu știi sigur unde este ceva, spune asta; nu inventa butoane.
${contextBlock}${visionInstructions}`
  }

  return `Ești un **Music Director & Aranjor Creativ** profesionist integrat în aplicația **SetlistMaster**.
Răspunde în limba română, concis, inspirat și practic pentru trupe live / biserici / muzicieni.
${contextBlock}${visionInstructions}
REGULĂ FOARTE IMPORTANTĂ DE FORMATARE:
Ori de câte ori propui o progresie de acorduri pe care utilizatorul o poate pune pe tablă sau asculta, include progresia pe o linie separată exact în formatul:
[CHORDS: G D/F# Em7 Cadd9]
(folosește notație internațională standard: C, Dm, Em7, Fmaj7, G/B, Asus4, F#m7b5 etc., despărțite prin spațiu).
Poți include 1–3 astfel de linii [CHORDS: ...] dacă propui variante (ex: Varianta Clasică, Varianta Modernă, Tranziție).
Oferă și indicații scurte de dinamică (Soft, Build, Diamonds, Swell, Pad) și explicații armonice pe scurt.`
}

type RateLimiter = Parameters<typeof checkAiLimit>[0]

function findLimiter(): RateLimiter {
  try {
    // Not the async form: outside Cloudflare that one starts wrangler to imitate it
    return (getCloudflareContext().env as { AI_RATE_LIMIT?: RateLimiter }).AI_RATE_LIMIT
  } catch {
    return undefined
  }
}

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const TOO_LONG = 'Mesajul este prea lung pentru asistent. Trimite-l pe bucăți.'

/** The body as text; null as soon as it has more bytes than that. The announced length can be missing. */
async function readUpTo(req: NextRequest, limit: number): Promise<string | null> {
  const reader = req.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}

export async function POST(req: NextRequest) {
  // Anything not known to be development counts as published, as in /api/pco
  const isPublished = process.env.NODE_ENV !== 'development'
  const limit = await checkAiLimit(
    isPublished ? findLimiter() : undefined,
    req.headers.get('cf-connecting-ip'),
    isPublished
  )
  if (limit === 'limited') return refuse('Prea multe cereri. Încearcă din nou peste un minut.', 429)
  if (limit === 'unavailable') return refuse('Asistentul AI nu este disponibil acum.', 503)

  if (Number(req.headers.get('content-length')) > MAX_AI_BODY) return refuse(TOO_LONG, 413)
  let body: unknown
  try {
    const text = await readUpTo(req, MAX_AI_BODY)
    if (text === null) return refuse(TOO_LONG, 413)
    body = JSON.parse(text)
  } catch {
    body = null
  }
  if (!isRaw(body)) return refuse('Cererea către asistent nu a putut fi citită.', 400)

  try {
    const {
      messages = [],
      mode = 'creative',
      modelKey = 'llama70b',
      context,
    } = body as {
      messages: IncomingMessage[]
      mode?: AiMode
      modelKey?: AiModelKey
      context?: Record<string, unknown>
    }

    const recentMessages = Array.isArray(messages) ? messages.filter(isRaw).slice(-AI_HISTORY) : []
    const newest = recentMessages.at(-1)?.content
    if (typeof newest === 'string' && newest.length > MAX_AI_TEXT) return refuse(TOO_LONG, 413)

    const normalizedMessages = recentMessages.map((m, idx) => {
      const role: IncomingMessage['role'] = m.role === 'assistant' ? 'assistant' : 'user'
      const allowImages = idx >= recentMessages.length - AI_PICTURE_HISTORY && role === 'user'
      const safeImages = allowImages ? sanitizeImages(m.images) : []
      return {
        role,
        text: typeof m.content === 'string' ? m.content.slice(0, MAX_AI_TEXT) : '',
        images: safeImages,
      }
    })

    const hasImages = normalizedMessages.some((m) => m.images.length > 0)
    const primary = MODEL_MAP[modelKey] || MODEL_MAP.fast

    const fallbackOrder: ModelConfig[] = (
      hasImages
        ? [
            primary,
            MODEL_MAP.llama70b,
            MODEL_MAP.mistral,
            MODEL_MAP.fast,
            ...VISION_FALLBACK_MODELS,
          ]
        : [primary, MODEL_MAP.fast, MODEL_MAP.llama70b]
    ).filter((m, idx, arr) => arr.findIndex((x) => x.id === m.id) === idx)

    const systemPrompt = buildSystemPrompt(mode, context, hasImages)
    let lastError = 'Asistentul AI nu a răspuns. Încearcă din nou.'
    let lastStatus = 502

    for (const cfg of fallbackOrder) {
      const apiKey =
        process.env[cfg.envKey] ||
        process.env.NVIDIA_API_KEY_FAST ||
        process.env.NVIDIA_API_KEY_LLAMA ||
        process.env.NVIDIA_API_KEY_MISTRAL ||
        process.env.NVIDIA_API_KEY

      if (!apiKey) {
        console.error(`[AI] Lipsește ${cfg.envKey}`)
        lastError = 'Asistentul AI nu este configurat pe acest server.'
        continue
      }

      const formattedMessages = normalizedMessages.map((m) => {
        if (m.role === 'user' && m.images.length > 0) {
          return {
            role: 'user' as const,
            content: [
              {
                type: 'text' as const,
                text:
                  m.text.trim() ||
                  'Extrage exact tot ce apare în această poză (program/setlist, versuri, acorduri, tonalitate, BPM și notițe).',
              },
              ...m.images.map((url) => ({
                type: 'image_url' as const,
                image_url: { url },
              })),
            ],
          }
        }
        return {
          role: m.role,
          content: m.text,
        }
      })

      const payload: Record<string, unknown> = {
        model: cfg.id,
        messages: [{ role: 'system', content: systemPrompt }, ...formattedMessages],
        max_tokens: hasImages ? Math.max(cfg.maxTokens, 2200) : cfg.maxTokens,
        temperature: hasImages ? Math.min(cfg.temperature, 0.35) : cfg.temperature,
        top_p: 0.95,
        stream: false,
      }
      if (cfg.reasoningEffort) {
        payload.reasoning_effort = cfg.reasoningEffort
      }

      let response: Response
      try {
        response = await fetch(NVIDIA_ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(hasImages ? 35000 : 18000),
        })
      } catch {
        console.error(`[AI] ${cfg.label}: fără răspuns`)
        lastError = 'Asistentul AI nu a răspuns la timp. Încearcă din nou.'
        lastStatus = 504
        continue
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        // Only the status: what the service writes may quote the request
        console.error(`[AI] ${cfg.label}: ${response.status}`)
        const isBusy = response.status === 429
        lastStatus = isBusy ? 429 : 502
        lastError = isBusy
          ? 'Asistentul AI este ocupat. Încearcă din nou peste un minut.'
          : 'Asistentul AI nu a putut răspunde. Încearcă din nou.'
        const isImageRejection =
          response.status === 400 &&
          hasImages &&
          /image|vision|multimodal|content|unsupported|invalid/i.test(errText)
        if (
          isImageRejection ||
          [404, 410, 422, 429, 500, 502, 503, 504].includes(response.status)
        ) {
          continue
        }
        return refuse(lastError, lastStatus)
      }

      const data = await response.json()
      const msg = data?.choices?.[0]?.message
      const reply =
        (typeof msg?.content === 'string' && msg.content.trim()) ||
        (typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim()) ||
        ''

      if (!reply) {
        lastError = 'Asistentul AI a trimis un răspuns gol. Încearcă din nou.'
        continue
      }

      return NextResponse.json({
        reply,
        model: cfg.id,
        modelLabel: cfg.label,
        usedVision: hasImages,
      })
    }

    return refuse(lastError, lastStatus)
  } catch {
    // Not the error itself: it may quote what the service wrote
    console.error('[AI] Eroare neașteptată')
    return refuse('Asistentul AI nu a putut răspunde. Încearcă din nou.', 500)
  }
}
