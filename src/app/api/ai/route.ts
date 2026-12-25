import { NextRequest, NextResponse } from 'next/server'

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
  if (context?.setlistName) ctxLines.push(`Program activ (Setlist): ${context.setlistName}`)
  if (context?.songTitle) ctxLines.push(`Piesă activă: ${context.songTitle}`)
  if (context?.songKey) ctxLines.push(`Tonalitate (Gamă): ${context.songKey}`)
  if (context?.bpm) ctxLines.push(`Tempo: ${context.bpm} BPM`)
  if (Array.isArray(context?.setlistSongs) && context.setlistSongs.length > 0) {
    ctxLines.push(`Piesele din setlist: ${(context.setlistSongs as string[]).join(', ')}`)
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

Funcționalitățile reale ale aplicației SetlistMaster pe care trebuie să le explici precis:
- **Tabla (Canvas):** Panoramare cu scroll/drag, zoom cu Ctrl+Scroll. Modul **Vizualizare (Mână)** se activează cu tasta **H** sau ținând apăsat **Space** (mută tabla fără să atingi niciun element). Dublu-click pe orice vers/text îl editează direct.
- **Bara flotantă (SmartDock):** Poate fi trasă oriunde pe tablă; trasă spre marginea stângă/dreaptă se transformă automat în bară verticală; are buton de **Lock/Unlock** și setări de fundal (**Linen Grid**, **Hârtie**, **Espresso Dark**, **Studio Slate**).
- **Panoul Stânga (Librărie):** Programe (Setlists), Toate Piesele (cu Gamă, BPM, Multi-Track) și Table (Boards). Click pe o piesă deschide inspectorul cu editare rapidă și butoane de adăugare pe secțiuni pe tablă; poți și trage piesa direct pe tablă.
- **Panoul Dreapta (Organize & Straturi):** Tonalitate originală, Transpunere în semitonuri, Afișaj Canvas (**Litere / Nashville / Solfegiu**), Chords Preset, Paletă Inteligentă diatonică, Cue-uri și tab **Straturi** (reordonare, blocare, duplicare, ștergere).
- **Sound Palette („Ascultă”):** Claviatură de pian interactivă locală (Tone.js + Tonal) pentru a asculta note, game, acorduri (inclusiv slash chords ex: G/B) și arpegii fără instrument. Poți apăsa și **Ascultă** direct pe orice acord selectat de pe tablă.
- **Generator Click / Metronom:** Metronom precis live + export offline în **WAV** (16/24-bit) și **MP4/M4A**, cu măsuri personalizate (inclusiv 7/8, 6/8), accente pe fiecare timp, subdiviziuni, swing, count-in și accelerando.
- **Audio pe Tablă:** Poți înregistra audio (chitară/voce) direct în aplicație sau încărca WAV/MP3/M4A/MP4, tăia (trim), normaliza și plasa ca player interactiv direct pe tablă (fix și sigur în Modul Live).
- **Modul Live:** Comutator Sus-Stânga (**Edit / Live**), ieșire cu **ESC**, navigare piese cu săgețile ←/→, transpunere rapidă, temă Dark/Light și **Auto-Scroll**.
- **Fotografii în AI Chat:** Poți face poză cu camera sau încărca/lipi (Ctrl+V) imagini cu programe, versuri sau acorduri pentru transcriere automată și adăugare rapidă pe tablă sau în librărie.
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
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

    const recentMessages = Array.isArray(messages) ? messages.slice(-10) : []
    const normalizedMessages = recentMessages.map((m, idx) => {
      // Only attach images for the most recent 2 user messages to keep payload fast & lean
      const allowImages = idx >= recentMessages.length - 3 && m.role === 'user'
      const safeImages = allowImages ? sanitizeImages(m.images) : []
      return {
        role: m.role,
        text: typeof m.content === 'string' ? m.content : '',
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
    let lastError = 'Nu am putut obține răspuns de la NVIDIA API.'
    let lastStatus = 500

    for (const cfg of fallbackOrder) {
      const apiKey =
        process.env[cfg.envKey] ||
        process.env.NVIDIA_API_KEY_FAST ||
        process.env.NVIDIA_API_KEY_LLAMA ||
        process.env.NVIDIA_API_KEY_MISTRAL ||
        process.env.NVIDIA_API_KEY

      if (!apiKey) {
        lastError =
          'Cheia NVIDIA API lipsește din variabilele de mediu. Verifică NVIDIA_API_KEY_MISTRAL / NVIDIA_API_KEY_LLAMA / NVIDIA_API_KEY_FAST.'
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
      } catch (fetchErr: any) {
        lastError = `NVIDIA API (${cfg.label}) a expirat sau nu a răspuns: ${fetchErr?.message || 'timeout'}`
        lastStatus = 504
        continue
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        lastStatus = response.status
        lastError = `NVIDIA API (${cfg.label}) a returnat eroarea ${response.status}: ${errText.slice(0, 260)}`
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
        return NextResponse.json({ error: lastError }, { status: response.status })
      }

      const data = await response.json()
      const msg = data?.choices?.[0]?.message
      const reply =
        (typeof msg?.content === 'string' && msg.content.trim()) ||
        (typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim()) ||
        ''

      if (!reply) {
        lastError = `NVIDIA API (${cfg.label}) a returnat un răspuns gol.`
        continue
      }

      return NextResponse.json({
        reply,
        model: cfg.id,
        modelLabel: cfg.label,
        usedVision: hasImages,
      })
    }

    return NextResponse.json({ error: lastError }, { status: lastStatus })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Eroare internă la conectarea cu NVIDIA AI.' },
      { status: 500 }
    )
  }
}
