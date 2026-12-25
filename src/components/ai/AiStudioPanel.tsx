'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  Sparkles,
  X,
  Send,
  Music,
  HelpCircle,
  Plus,
  Volume2,
  StickyNote,
  Loader2,
  Cpu,
  Trash2,
  Camera,
  ImagePlus,
  Copy,
  Check,
  FileText,
  BookPlus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { auditionChordProgression } from '@/lib/audio/soundEngine'
import {
  AttachedImage,
  ExtractedSongMeta,
  MAX_AI_IMAGES,
  compressImageFile,
  parseAiReply,
} from '@/lib/ai/imageUtils'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  modelLabel?: string
  images?: AttachedImage[]
  usedVision?: boolean
}

type AiMode = 'creative' | 'help'
type AiModelKey = 'llama70b' | 'mistral' | 'fast'

const MODEL_OPTIONS: { id: AiModelKey; label: string; desc: string }[] = [
  { id: 'fast', label: 'Nemotron Bolt', desc: 'Rapid & OCR' },
  { id: 'llama70b', label: 'MiniMax 3.1', desc: 'Multimodal Flash' },
  { id: 'mistral', label: 'Mistral 4', desc: 'Avansat 1T' },
]

const PHOTO_QUICK_PROMPTS = [
  'Extrage versurile, acordurile, tonalitatea și BPM-ul din această poză.',
  'Extrage lista completă de piese din program (setlist) cu game, BPM și notițe.',
  'Transcrie exact toate notițele și indicațiile scrise în imagine.',
]

export function AiStudioPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<AiMode>('creative')
  const [modelKey, setModelKey] = useState<AiModelKey>('llama70b')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([])
  const [isCompressing, setIsCompressing] = useState(false)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [addedSongIds, setAddedSongIds] = useState<Record<string, boolean>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playingIdx, setPlayingIdx] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  const { currentSongId, currentSetlistId, currentBoardId, setCurrentSongId } = useWorkspaceStore()
  const { songs, folders, addSong } = useLibraryStore()
  const { addLayers, addLayer, stagePosition, stageScale, layers, setCurrentTool, boardKey } =
    useCanvasStore()

  const activeSong = songs.find((s) => s.id === currentSongId)
  const activeSetlist = folders
    .flatMap((f) => f.setlists || [])
    .find((sl) => sl.id === currentSetlistId)
  const setlistSongs = (activeSetlist?.songIds || [])
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)

  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'
  const effectiveKey = activeSong?.original_key || boardKey || 'G'

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading, attachedImages.length])

  if (!isOpen) return null

  const quickPrompts =
    mode === 'creative'
      ? [
          `Propune 2 progresii moderne pentru Bridge în gama ${effectiveKey}`,
          setlistSongs.length >= 2
            ? `Cum fac o tranziție armonică din ${setlistSongs[0]?.title} (${setlistSongs[0]?.original_key || 'D'}) în ${setlistSongs[1]?.title} (${setlistSongs[1]?.original_key || 'G'})?`
            : `Propune o reharmonizare worship cu slash chords în gama ${effectiveKey}`,
          `Sugerează structură și dinamică (Soft/Build/Drop) pentru ${activeSong?.title || 'piesa curentă'}`,
        ]
      : [
          'Cum folosesc transpunerea și sistemul Nashville?',
          'Cum funcționează Modul Vizualizare și scurtăturile?',
          'Cum înregistrez chitară și o pun pe tablă?',
          'Cum export un Click / Metronom în WAV sau MP4?',
        ]

  const processFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'))
    if (fileArr.length === 0) {
      setError('Te rog alege o imagine (JPG, PNG, WebP).')
      return
    }

    const remaining = MAX_AI_IMAGES - attachedImages.length
    if (remaining <= 0) {
      setError(`Poți atașa maxim ${MAX_AI_IMAGES} poze la un mesaj.`)
      return
    }

    setError(null)
    setIsCompressing(true)
    try {
      const slice = fileArr.slice(0, remaining)
      const compressed = await Promise.all(slice.map((f) => compressImageFile(f)))
      setAttachedImages((prev) => [...prev, ...compressed].slice(0, MAX_AI_IMAGES))
    } catch (e: any) {
      setError(e?.message || 'Nu am putut procesa fotografia.')
    } finally {
      setIsCompressing(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files)
    }
    e.target.value = ''
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items) return
    const imageFiles: File[] = []
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile()
        if (f) imageFiles.push(f)
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault()
      processFiles(imageFiles)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDraggingOver(false)
    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files)
    }
  }

  const removeAttachedImage = (id: string) => {
    setAttachedImages((prev) => prev.filter((img) => img.id !== id))
  }

  const sendMessage = async (textToSend?: string) => {
    const rawPrompt = (textToSend ?? input).trim()
    const imgsToSend = attachedImages
    const hasImgs = imgsToSend.length > 0

    if ((!rawPrompt && !hasImgs) || isLoading || isCompressing) return

    const finalPrompt =
      rawPrompt ||
      (imgsToSend.length > 1
        ? 'Extrage exact versurile, acordurile, programul și notițele din aceste poze.'
        : 'Extrage exact versurile, acordurile, programul și notițele din această poză.')

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: finalPrompt,
      images: hasImgs ? imgsToSend : undefined,
    }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setAttachedImages([])
    setError(null)
    setIsLoading(true)

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          modelKey,
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
            images: m.images?.map((img) => ({ dataUrl: img.dataUrl, name: img.name })),
          })),
          context: {
            songTitle: activeSong?.title,
            songKey: effectiveKey,
            bpm: activeSong?.tempo,
            setlistName: activeSetlist?.name,
            setlistSongs: setlistSongs.map((s) => `${s!.title} (${s!.original_key || '?'})`),
          },
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Nu s-a putut genera răspunsul.')
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          content: data.reply,
          modelLabel: data.modelLabel,
          usedVision: Boolean(data.usedVision),
        },
      ])
    } catch (e: any) {
      setError(e?.message || 'Eroare de conexiune la NVIDIA AI.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800)
  }

  const handleAddChordsToBoard = (chords: string[]) => {
    const startX = -stagePosition.x / stageScale + 160
    const startY = -stagePosition.y / stageScale + 140
    const groupId = Math.random().toString(36).substring(2, 9)
    addLayers(
      chords.map((chord, idx) => ({
        id: `${Date.now()}-ai-ch-${idx}`,
        song_id: activeBoardId,
        type: 'CHORD',
        rotation: 0,
        z_index: layers.length + 10 + idx,
        x: startX + idx * 86,
        y: startY,
        is_locked: false,
        groupId,
        content: {
          chord,
          fontSize: 22,
          fill: '#2E8FA8',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      }))
    )
    setCurrentTool('pointer')
  }

  const handleAddLyricsToBoard = (lyrics: string) => {
    const cx = -stagePosition.x / stageScale + 140
    const cy = -stagePosition.y / stageScale + 120
    addLayer({
      id: `${Date.now()}-ai-lyrics`,
      song_id: activeBoardId,
      type: 'TEXT',
      content: {
        text: lyrics,
        fontSize: 18,
        fill: '#2F312E',
        fontFamily: 'Plus Jakarta Sans',
        lineHeight: 1.6,
      },
      x: cx,
      y: cy,
      rotation: 0,
      z_index: layers.length + 6,
      is_locked: false,
    })
    setCurrentTool('pointer')
  }

  const handleAddNoteToBoard = (content: string) => {
    const clean = parseAiReply(content).displayText.slice(0, 420)
    const cx = -stagePosition.x / stageScale + 180
    const cy = -stagePosition.y / stageScale + 160
    addLayer({
      id: `${Date.now()}-ai-note`,
      song_id: activeBoardId,
      type: 'NOTE',
      content: { text: clean, fill: '#FBE68B' },
      x: cx,
      y: cy,
      width: 260,
      height: 200,
      rotation: -1,
      z_index: layers.length + 5,
      is_locked: false,
    })
    setCurrentTool('pointer')
  }

  const handleCreateSongFromAi = (
    msgId: string,
    meta: ExtractedSongMeta | null,
    lyrics: string
  ) => {
    const title = meta?.title || 'Piesă extrasă din poză'
    const newId = addSong(
      {
        user_id: 'local',
        title,
        original_key: meta?.key || effectiveKey || 'G',
        tempo: meta?.bpm || null,
        time_signature: meta?.meter || '4/4',
        lyrics,
        structure: null,
        has_track: false,
        track_url: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      currentSetlistId || undefined
    )
    setCurrentSongId(newId)
    setAddedSongIds((prev) => ({ ...prev, [msgId]: true }))
  }

  const handleAuditionChords = async (chords: string[], keyId: string) => {
    setPlayingIdx(keyId)
    try {
      await auditionChordProgression(chords, activeSong?.tempo || 90)
    } finally {
      setPlayingIdx(null)
    }
  }

  return (
    <>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingOver(true)
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        onPaste={handlePaste}
        className="fixed top-3 left-3 right-3 bottom-3 md:top-16 md:left-auto md:right-4 md:bottom-4 md:w-[420px] z-[60] rounded-[24px] md:rounded-[28px] apple-glass border border-[#D8DAD3] shadow-apple-card flex flex-col overflow-hidden animate-dock-pop"
      >
        {/* Drag & Drop Overlay */}
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-0 z-50 bg-[#2E3440]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-[#E6EBEF] border-2 border-dashed border-[#8FB3C8] rounded-[28px]">
            <ImagePlus className="w-10 h-10 text-[#8FB3C8]" />
            <p className="text-sm font-extrabold">Lasă poza aici</p>
            <p className="text-xs text-[#B5C6D1]">Extragem versurile, acordurile și notițele</p>
          </div>
        )}

        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-[#D8DAD3]/80 bg-[#F4F3EE]/90">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F55D3E] to-[#E24B2C] text-white flex items-center justify-center shadow-glow-accent">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#2F312E]">AI Studio Co-Pilot</h2>
                <p className="text-[11px] text-[#747A74]">
                  Foto OCR & Acorduri • Gama{' '}
                  <span className="font-mono font-bold text-[#2E8FA8]">{effectiveKey}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  onClick={() => setMessages([])}
                  title="Curăță conversația"
                  className="p-2 rounded-full hover:bg-[#ECECE4] text-[#878E88] hover:text-[#E85A3C] transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-[#ECECE4] text-[#878E88] hover:text-[#2F312E] transition-colors"
                aria-label="Închide AI Studio"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 mt-3 rounded-2xl bg-[#E2E3DA]">
            <button
              type="button"
              onClick={() => setMode('creative')}
              className={cn(
                'flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                mode === 'creative'
                  ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                  : 'text-[#747A74] hover:text-[#2F312E]'
              )}
            >
              <Music className="w-3.5 h-3.5 text-[#E85A3C]" />
              Creativ & OCR
            </button>
            <button
              type="button"
              onClick={() => setMode('help')}
              className={cn(
                'flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                mode === 'help'
                  ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                  : 'text-[#747A74] hover:text-[#2F312E]'
              )}
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#2E8FA8]" />
              Ghid Aplicație
            </button>
          </div>

          {/* Model Switcher */}
          <div className="flex items-center gap-1 mt-2">
            <Cpu className="w-3.5 h-3.5 text-[#878E88] mr-1 flex-shrink-0" />
            {MODEL_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModelKey(m.id)}
                title={m.desc}
                className={cn(
                  'flex-1 py-1 px-2 rounded-xl text-[10px] font-bold transition-all border',
                  modelKey === m.id
                    ? 'bg-[#2F312E] text-[#FAF9F6] border-[#2F312E]'
                    : 'bg-[#FAF9F6] text-[#566246] border-[#D8DAD3] hover:border-[#566246]'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]/70">
          {messages.length === 0 ? (
            <div className="space-y-3 py-2">
              <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] text-xs text-[#4A4A48] leading-relaxed">
                {mode === 'creative' ? (
                  <>
                    Întreabă-mă despre <strong>acorduri și structură</strong> sau{' '}
                    <strong>fă o poză / lipește (Ctrl+V)</strong> cu un program, versuri ori notițe
                    — extrag totul și poți copia sau pune direct pe tablă.
                  </>
                ) : (
                  <>
                    Sunt ghidul tău pentru <strong>SetlistMaster</strong>. Poți inclusiv să atașezi
                    o captură de ecran sau poză ca să îți explic ce să faci pas cu pas.
                  </>
                )}
              </div>

              {/* Quick Photo Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-[#2E3440] hover:bg-[#3A5A5E] text-[#E6EBEF] text-xs font-bold transition-all active:scale-[0.98]"
                >
                  <Camera className="w-4 h-4 text-[#8FB3C8]" />
                  Fă poză acum
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white hover:bg-[#E6F3F7] border border-[#D8DAD3] hover:border-[#76BED0] text-[#2F312E] text-xs font-bold transition-all active:scale-[0.98]"
                >
                  <ImagePlus className="w-4 h-4 text-[#2E8FA8]" />
                  Încarcă poză
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#878E88] px-1">
                  Idei rapide
                </p>
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="w-full text-left p-2.5 rounded-2xl bg-white hover:bg-[#E6F3F7] border border-[#D8DAD3] hover:border-[#76BED0] text-xs font-semibold text-[#2F312E] transition-all active:scale-[0.99]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const parsed = msg.role === 'assistant' ? parseAiReply(msg.content) : null
              const display = parsed ? parsed.displayText : msg.content
              const copyTarget = parsed?.lyricsBlock || display
              const hasCopied = copiedId === msg.id
              const songAdded = Boolean(addedSongIds[msg.id])

              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-1.5',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  {/* Attached Image Thumbnails in User Bubble */}
                  {msg.images && msg.images.length > 0 && (
                    <div
                      className={cn(
                        'flex flex-wrap gap-1.5 max-w-[92%]',
                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                      )}
                    >
                      {msg.images.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setLightboxUrl(img.dataUrl)}
                          title="Click pentru a mări poza"
                          className="relative w-24 h-24 rounded-2xl overflow-hidden border border-[#D8DAD3] shadow-xs hover:scale-[1.03] transition-transform"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {display && (
                    <div
                      className={cn(
                        'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap',
                        msg.role === 'user'
                          ? 'bg-[#2F312E] text-[#FAF9F6] rounded-br-md'
                          : 'bg-white border border-[#D8DAD3] text-[#2F312E] rounded-bl-md shadow-xs'
                      )}
                    >
                      {display}
                    </div>
                  )}

                  {/* Extracted Song Card Action (1-click Add to Library + Add Lyrics to Board) */}
                  {parsed?.lyricsBlock && (
                    <div className="w-[92%] p-2.5 rounded-2xl bg-[#EEF4EE] border border-[#A4C2A5]/70 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold text-[#2F312E] truncate">
                          {parsed.songMeta?.title || 'Versuri extrase din poză'}
                        </span>
                        {parsed.songMeta && (
                          <span className="font-mono font-bold text-[#3E463D] shrink-0">
                            {parsed.songMeta.key}
                            {parsed.songMeta.bpm ? ` · ${parsed.songMeta.bpm} BPM` : ''}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAddLyricsToBoard(parsed.lyricsBlock!)}
                          className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#FAF9F6] text-[#2F312E] font-bold text-[11px] border border-[#A4C2A5] transition-all active:scale-95"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#3A5A5E]" />
                          Pune versuri pe tablă
                        </button>
                        <button
                          type="button"
                          disabled={songAdded}
                          onClick={() =>
                            handleCreateSongFromAi(msg.id, parsed.songMeta, parsed.lyricsBlock!)
                          }
                          className={cn(
                            'flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl font-bold text-[11px] transition-all active:scale-95',
                            songAdded
                              ? 'bg-[#566246] text-white cursor-default'
                              : 'bg-[#2E3440] hover:bg-[#3A5A5E] text-[#E6EBEF]'
                          )}
                        >
                          {songAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Adăugată în Librărie
                            </>
                          ) : (
                            <>
                              <BookPlus className="w-3.5 h-3.5" /> Adaugă în Librărie
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Interactive Chord Progression Action Cards */}
                  {parsed && parsed.chordGroups.length > 0 && (
                    <div className="w-[92%] space-y-1.5">
                      {parsed.chordGroups.map((group, gIdx) => {
                        const keyId = `${msg.id}-${gIdx}`
                        return (
                          <div
                            key={keyId}
                            className="p-2.5 rounded-2xl bg-[#E6F3F7] border border-[#76BED0]/50 flex flex-col gap-2"
                          >
                            <div className="flex flex-wrap gap-1.5">
                              {group.map((ch, i) => (
                                <span
                                  key={`${ch}-${i}`}
                                  className="px-2 py-0.5 rounded-lg bg-white text-[#23748A] font-mono font-bold text-xs shadow-xs"
                                >
                                  {ch}
                                </span>
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAuditionChords(group, keyId)}
                                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#FAF9F6] text-[#23748A] font-bold text-[11px] border border-[#76BED0]/40 transition-all active:scale-95"
                              >
                                <Volume2
                                  className={cn(
                                    'w-3.5 h-3.5',
                                    playingIdx === keyId && 'animate-pulse text-[#E85A3C]'
                                  )}
                                />
                                {playingIdx === keyId ? 'Se redă...' : 'Ascultă'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddChordsToBoard(group)}
                                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-[#2E8FA8] hover:bg-[#23748A] text-white font-bold text-[11px] transition-all active:scale-95"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Pune pe Tablă
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                      {msg.modelLabel && (
                        <span className="text-[10px] font-semibold text-[#878E88]">
                          {msg.modelLabel}
                          {msg.usedVision ? ' · Vision OCR' : ''}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyText(copyTarget, msg.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2E8FA8] hover:underline"
                      >
                        {hasCopied ? (
                          <>
                            <Check className="w-3 h-3" /> Copiat
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copiază
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddNoteToBoard(msg.content)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9B7A07] hover:underline"
                      >
                        <StickyNote className="w-3 h-3" /> Salvează ca notiță pe tablă
                      </button>
                    </div>
                  )}
                </div>
              )
            })
          )}

          {isLoading && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] text-xs font-semibold text-[#566246] w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-[#E85A3C]" />
              <span>
                Se analizează ({MODEL_OPTIONS.find((m) => m.id === modelKey)?.label})...
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-[#FDECE8] border border-[#F55D3E]/40 text-xs font-semibold text-[#B93822]">
              {error}
            </div>
          )}
        </div>

        {/* Attached Images Preview Strip + Quick OCR Chips */}
        {(attachedImages.length > 0 || isCompressing) && (
          <div className="px-3 pt-2.5 pb-2 border-t border-[#D8DAD3]/70 bg-[#EEF2F5]/95 space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {attachedImages.map((img) => (
                <div
                  key={img.id}
                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#C9D3DC] shrink-0 bg-white group"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeAttachedImage(img.id)}
                    aria-label="Elimină poza"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#2E3440]/85 text-white flex items-center justify-center hover:bg-[#E85A3C] transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <span className="absolute bottom-0 inset-x-0 bg-[#2E3440]/70 text-[9px] font-mono text-white text-center leading-tight py-0.5">
                    {img.sizeKb}KB
                  </span>
                </div>
              ))}
              {isCompressing && (
                <div className="w-14 h-14 rounded-xl border border-[#C9D3DC] bg-white flex items-center justify-center shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin text-[#3A5A5E]" />
                </div>
              )}
              {attachedImages.length < MAX_AI_IMAGES && !isCompressing && (
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  title="Mai adaugă o poză"
                  className="w-14 h-14 rounded-xl border border-dashed border-[#8FB3C8] bg-white/70 hover:bg-white flex items-center justify-center text-[#3A5A5E] shrink-0 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {PHOTO_QUICK_PROMPTS.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  disabled={isLoading || isCompressing}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-[#3A5A5E] hover:text-[#E6EBEF] border border-[#C9D3DC] text-[10px] font-bold text-[#2E3440] transition-colors disabled:opacity-50"
                >
                  {idx === 0
                    ? 'Extrage versuri + acorduri'
                    : idx === 1
                    ? 'Extrage programul'
                    : 'Transcrie notițele'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage()
          }}
          className="p-3 border-t border-[#D8DAD3] bg-[#F4F3EE]/90 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isLoading || isCompressing || attachedImages.length >= MAX_AI_IMAGES}
            title="Fă o poză cu camera (program, versuri, acorduri)"
            aria-label="Fă poză cu camera"
            className="h-10 w-10 rounded-2xl bg-white hover:bg-[#E6F3F7] disabled:opacity-40 border border-[#D8DAD3] text-[#2E3440] flex items-center justify-center transition-all active:scale-95 flex-shrink-0"
          >
            <Camera className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={isLoading || isCompressing || attachedImages.length >= MAX_AI_IMAGES}
            title="Încarcă poză din galerie (sau Ctrl+V / drag & drop)"
            aria-label="Încarcă poză"
            className="h-10 w-10 rounded-2xl bg-white hover:bg-[#E6F3F7] disabled:opacity-40 border border-[#D8DAD3] text-[#2E8FA8] flex items-center justify-center transition-all active:scale-95 flex-shrink-0"
          >
            <ImagePlus className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              attachedImages.length > 0
                ? 'Adaugă detalii sau trimite direct...'
                : mode === 'creative'
                ? 'Scrie sau atașează o poză...'
                : 'Întreabă sau pune o captură...'
            }
            className="flex-1 min-w-0 h-10 px-3 rounded-2xl bg-white border border-[#D8DAD3] text-xs font-medium text-[#2F312E] placeholder:text-[#878E88] focus:border-[#E85A3C] focus:ring-4 focus:ring-[#E85A3C]/12 outline-none"
          />

          <button
            type="submit"
            disabled={(!input.trim() && attachedImages.length === 0) || isLoading || isCompressing}
            className="h-10 w-10 rounded-2xl bg-[#E85A3C] hover:bg-[#D94D2F] disabled:opacity-40 text-white flex items-center justify-center shadow-sm transition-all active:scale-95 flex-shrink-0"
            aria-label="Trimite"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Lightbox Preview for Sent Photos */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[120] bg-[#1A1C20]/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Închide previzualizarea"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Previzualizare fotografie"
            className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl border border-white/15 object-contain"
          />
        </div>
      )}
    </>
  )
}
