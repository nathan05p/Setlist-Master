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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { auditionChordProgression } from '@/lib/audio/soundEngine'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  modelLabel?: string
}

type AiMode = 'creative' | 'help'
type AiModelKey = 'llama70b' | 'mistral' | 'fast'

const MODEL_OPTIONS: { id: AiModelKey; label: string; desc: string }[] = [
  { id: 'llama70b', label: 'Llama 3.3', desc: '70B Echilibrat' },
  { id: 'mistral', label: 'Mistral 4', desc: 'Creativ Avansat' },
  { id: 'fast', label: 'Llama 8B', desc: 'Ultra Rapid' },
]

function extractChordGroups(text: string): string[][] {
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

function cleanDisplayText(text: string): string {
  return text.replace(/\[CHORDS:\s*([^\]]+)\]/gi, '').trim()
}

export function AiStudioPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<AiMode>('creative')
  const [modelKey, setModelKey] = useState<AiModelKey>('llama70b')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playingIdx, setPlayingIdx] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)

  const { currentSongId, currentSetlistId, currentBoardId } = useWorkspaceStore()
  const { songs, folders } = useLibraryStore()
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
  }, [messages, isLoading])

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

  const sendMessage = async (textToSend?: string) => {
    const prompt = (textToSend ?? input).trim()
    if (!prompt || isLoading) return

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: prompt,
    }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setError(null)
    setIsLoading(true)

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          modelKey,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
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
        },
      ])
    } catch (e: any) {
      setError(e?.message || 'Eroare de conexiune la NVIDIA AI.')
    } finally {
      setIsLoading(false)
    }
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

  const handleAddNoteToBoard = (content: string) => {
    const clean = cleanDisplayText(content).slice(0, 260)
    const cx = -stagePosition.x / stageScale + 180
    const cy = -stagePosition.y / stageScale + 160
    addLayer({
      id: `${Date.now()}-ai-note`,
      song_id: activeBoardId,
      type: 'NOTE',
      content: { text: clean, fill: '#FBE68B' },
      x: cx,
      y: cy,
      width: 240,
      height: 180,
      rotation: -1,
      z_index: layers.length + 5,
      is_locked: false,
    })
    setCurrentTool('pointer')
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
    <div className="fixed top-16 right-4 bottom-4 w-[410px] max-w-[calc(100vw-32px)] z-[60] rounded-[28px] apple-glass border border-[#D8DAD3] shadow-apple-card flex flex-col overflow-hidden animate-dock-pop">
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
                NVIDIA NIM • Gama activă <span className="font-mono font-bold text-[#2E8FA8]">{effectiveKey}</span>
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
            Creativ & Acorduri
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
                  Întreabă-mă orice despre <strong>acorduri, reharmonizări, modulații între piese sau structură</strong>. Progresiile generate au buton direct de <strong>Ascultă</strong> și <strong>Pune pe Tablă</strong>!
                </>
              ) : (
                <>
                  Sunt ghidul tău pentru <strong>SetlistMaster</strong>. Întreabă-mă cum folosești orice funcție, scurtătură sau unealtă audio!
                </>
              )}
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
            const chordGroups = msg.role === 'assistant' ? extractChordGroups(msg.content) : []
            const display = msg.role === 'assistant' ? cleanDisplayText(msg.content) : msg.content

            return (
              <div
                key={msg.id}
                className={cn('flex flex-col gap-1.5', msg.role === 'user' ? 'items-end' : 'items-start')}
              >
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

                {/* Interactive Chord Progression Action Cards */}
                {chordGroups.length > 0 && (
                  <div className="w-[92%] space-y-1.5">
                    {chordGroups.map((group, gIdx) => {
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
                              <Volume2 className={cn('w-3.5 h-3.5', playingIdx === keyId && 'animate-pulse text-[#E85A3C]')} />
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
                  <div className="flex items-center gap-2 px-1">
                    {msg.modelLabel && (
                      <span className="text-[10px] font-semibold text-[#878E88]">{msg.modelLabel}</span>
                    )}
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
            <span>Se gândește ({MODEL_OPTIONS.find((m) => m.id === modelKey)?.label})...</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-2xl bg-[#FDECE8] border border-[#F55D3E]/40 text-xs font-semibold text-[#B93822]">
            {error}
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage()
        }}
        className="p-3 border-t border-[#D8DAD3] bg-[#F4F3EE]/90 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            mode === 'creative'
              ? 'Ex: Dă-mi o progresie de Bridge în Sol...'
              : 'Întreabă cum funcționează aplicația...'
          }
          className="flex-1 h-10 px-3.5 rounded-2xl bg-white border border-[#D8DAD3] text-xs font-medium text-[#2F312E] placeholder:text-[#878E88] focus:border-[#E85A3C] focus:ring-4 focus:ring-[#E85A3C]/12 outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="h-10 w-10 rounded-2xl bg-[#E85A3C] hover:bg-[#D94D2F] disabled:opacity-40 text-white flex items-center justify-center shadow-sm transition-all active:scale-95 flex-shrink-0"
          aria-label="Trimite"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  )
}
