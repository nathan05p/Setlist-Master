'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { Song, SongSection } from '@/types/database'
import {
  UploadCloud,
  Music2,
  Gauge,
  Clock,
  Tag,
  AudioWaveform,
  FileText,
  Layers,
  Plus,
  Trash2,
  Sparkles,
  Hand,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface SongEditorModalProps {
  isOpen: boolean
  onClose: () => void
  songId?: string
  targetSetlistId?: string
}

const MAJOR_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const TIME_SIGS = ['4/4', '3/4', '6/8', '2/4', '12/8']
const THEME_PRESETS = ['Închinare', 'Laudă', 'Adorație', 'Imn', 'Acustic', 'Ritm']
const LYRIC_TAGS = ['[Intro]', '[Strofa 1]', '[Strofa 2]', '[Pre-Refren]', '[Refren]', '[Bridge]', '[Outro]']

export function SongEditorModal({ isOpen, onClose, songId, targetSetlistId }: SongEditorModalProps) {
  const { songs, addSong, updateSong } = useLibraryStore()
  const { currentSetlistId, currentBoardId, setCurrentSongId } = useWorkspaceStore()
  const { addLayers, stagePosition, stageScale, setCurrentTool } = useCanvasStore()

  const [title, setTitle] = useState('')
  const [bpm, setBpm] = useState('')
  const [timeSignature, setTimeSignature] = useState('4/4')
  const [hasTrack, setHasTrack] = useState(false)
  const [trackFileName, setTrackFileName] = useState('')
  const [baseKey, setBaseKey] = useState('G')
  const [isMinor, setIsMinor] = useState(false)
  const [theme, setTheme] = useState('')
  const [lyrics, setLyrics] = useState('')
  const [structure, setStructure] = useState<SongSection[]>([])
  const [newSectionName, setNewSectionName] = useState('')
  const [rightTab, setRightTab] = useState<'lyrics' | 'structure'>('lyrics')

  const tapTimesRef = useRef<number[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textImportRef = useRef<HTMLInputElement>(null)

  const fullKey = baseKey ? `${baseKey}${isMinor ? 'm' : ''}` : ''

  useEffect(() => {
    if (isOpen) {
      setRightTab('lyrics')
      if (songId) {
        const song = songs.find((s) => s.id === songId)
        if (song) {
          setTitle(song.title)
          setBpm(song.tempo?.toString() || '')
          setTimeSignature(song.time_signature || '4/4')
          setHasTrack(song.has_track)
          setTrackFileName(song.track_url || '')
          const rawKey = song.original_key || 'G'
          const minor = rawKey.endsWith('m') && !rawKey.endsWith('maj')
          setIsMinor(minor)
          setBaseKey(minor ? rawKey.slice(0, -1) : rawKey)
          setTheme(song.theme || '')
          setLyrics(song.lyrics || '')
          setStructure(song.structure || [])
        }
      } else {
        setTitle('')
        setBpm('')
        setTimeSignature('4/4')
        setHasTrack(false)
        setTrackFileName('')
        setBaseKey('G')
        setIsMinor(false)
        setTheme('')
        setLyrics('')
        setStructure([])
      }
      setNewSectionName('')
      tapTimesRef.current = []
    }
  }, [isOpen, songId, songs])

  const handleTapTempo = () => {
    const now = Date.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2500)
    recent.push(now)
    tapTimesRef.current = recent.slice(-6)
    if (recent.length >= 2) {
      const diffs = []
      for (let i = 1; i < recent.length; i++) {
        diffs.push(recent[i] - recent[i - 1])
      }
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length
      const calculatedBpm = Math.round(60000 / avg)
      if (calculatedBpm >= 35 && calculatedBpm <= 240) {
        setBpm(String(calculatedBpm))
      }
    }
  }

  const handleImportTextFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLyrics(reader.result)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const insertLyricTag = (tag: string) => {
    const prefix = lyrics.trim().length > 0 ? '\n\n' : ''
    setLyrics((prev) => `${prev}${prefix}${tag}\n`)
  }

  const addStructureSection = () => {
    if (!newSectionName.trim()) return
    setStructure((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        name: newSectionName.trim(),
        progression: '',
        lyrics: '',
      },
    ])
    setNewSectionName('')
  }

  const applyStructurePreset = (preset: 'worship' | 'pop') => {
    const genId = () => Math.random().toString(36).substring(2, 9)
    const names =
      preset === 'worship'
        ? ['Intro', 'Strofa 1', 'Strofa 2', 'Refren', 'Bridge', 'Refren', 'Outro']
        : ['Strofa 1', 'Pre-Refren', 'Refren', 'Strofa 2', 'Refren', 'Bridge', 'Refren']
    setStructure(names.map((name) => ({ id: genId(), name, progression: '', lyrics: '' })))
  }

  const buildSongPayload = (): Partial<Song> => ({
    title: title.trim(),
    tempo: bpm.trim() ? parseInt(bpm.trim(), 10) : null,
    time_signature: timeSignature.trim() || '4/4',
    has_track: hasTrack,
    track_url: trackFileName || null,
    original_key: fullKey || 'C',
    theme: theme.trim() || undefined,
    lyrics: lyrics.trim() || null,
    structure: structure.length > 0 ? structure : null,
    updated_at: new Date().toISOString(),
  })

  const handleSave = (alsoPutOnBoard = false) => {
    if (!title.trim()) return
    const payload = buildSongPayload()

    let savedId = songId
    if (songId) {
      updateSong(songId, payload)
    } else {
      savedId = addSong(
        {
          ...(payload as Omit<Song, 'id'>),
          created_at: new Date().toISOString(),
          user_id: 'local',
        },
        targetSetlistId
      )
    }

    if (savedId) {
      setCurrentSongId(savedId)
    }

    if (alsoPutOnBoard && savedId) {
      const activeBoardId = currentBoardId || currentSetlistId || savedId || 'default'
      const existing = useCanvasStore.getState().layers.filter((l) => l.song_id === activeBoardId)
      const startX = -stagePosition.x / stageScale + 120
      let curY = -stagePosition.y / stageScale + 80

      const blocks = lyrics.trim()
        ? lyrics
            .trim()
            .split(/\n\n+/)
            .map((b) => b.trim())
            .filter(Boolean)
        : []

      const created: any[] = [
        {
          id: `${Date.now()}-title`,
          song_id: activeBoardId,
          type: 'TEXT',
          content: {
            text: `${title.trim()}${fullKey ? `  (${fullKey})` : ''}${bpm ? `  •  ${bpm} BPM` : ''}`,
            fontSize: 24,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            fontStyle: 'bold',
          },
          x: startX,
          y: curY,
          rotation: 0,
          z_index: existing.length + 1,
          is_locked: false,
        },
      ]
      curY += 50

      blocks.forEach((block, idx) => {
        created.push({
          id: `${Date.now()}-sec-${idx}`,
          song_id: activeBoardId,
          type: 'TEXT',
          content: {
            text: block,
            fontSize: 17,
            fill: '#2F312E',
            fontFamily: 'Plus Jakarta Sans',
            lineHeight: 1.6,
          },
          x: startX,
          y: curY,
          rotation: 0,
          z_index: existing.length + idx + 2,
          is_locked: false,
        })
        curY += block.split('\n').length * 28 + 38
      })

      addLayers(created)
      setCurrentTool('pointer')
    }

    onClose()
  }

  const lineCount = lyrics.trim() ? lyrics.trim().split('\n').length : 0
  const sectionCount = lyrics.trim() ? lyrics.trim().split(/\n\n+/).filter(Boolean).length : 0

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[94vw] p-0 overflow-hidden rounded-[28px] border border-[#D8DAD3] bg-[#FAF9F6] shadow-apple-card gap-0">
        {/* Top Modal Header */}
        <DialogHeader className="px-6 py-5 border-b border-[#D8DAD3]/80 bg-gradient-to-r from-[#F4F3EE] via-[#FAF9F6] to-[#EEF4EE]">
          <div className="flex items-center justify-between pr-8">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F55D3E] to-[#E24B2C] text-white flex items-center justify-center shadow-glow-accent">
                <Music2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-extrabold text-[#2F312E]">
                  {songId ? 'Editează Piesa' : 'Adaugă Piesă Nouă'}
                </DialogTitle>
                <p className="text-xs text-[#747A74] mt-0.5">
                  Configurează detaliile muzicale, versurile și structura progresiilor.
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5">
              {fullKey && (
                <span className="px-2.5 py-1 rounded-xl bg-[#E6F3F7] text-[#23748A] border border-[#76BED0]/45 font-mono text-xs font-bold">
                  {fullKey}
                </span>
              )}
              {bpm && (
                <span className="px-2.5 py-1 rounded-xl bg-[#FEF7D6] text-[#8F6E05] border border-[#F7CB15]/50 font-mono text-xs font-bold">
                  {bpm} BPM
                </span>
              )}
              {timeSignature && (
                <span className="px-2.5 py-1 rounded-xl bg-[#ECECE4] text-[#4A4A48] font-mono text-xs font-bold">
                  {timeSignature}
                </span>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Two-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-h-[72vh] overflow-y-auto bg-[#FAF9F6]">
          {/* LEFT COLUMN: Metadata (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Song Title */}
            <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80 space-y-2">
              <Label className="text-xs font-bold text-[#2F312E] flex items-center gap-1.5">
                Nume piesă <span className="text-[#E85A3C]">*</span>
              </Label>
              <Input
                autoFocus
                placeholder="ex: Cântă suflet al meu"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-11 rounded-xl bg-white border-[#D8DAD3] text-sm font-semibold focus:border-[#E85A3C]"
              />
            </div>

            {/* Interactive Key Selector */}
            <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#2F312E]">Tonalitate (Gamă)</Label>
                <button
                  type="button"
                  onClick={() => setIsMinor(!isMinor)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all',
                    isMinor
                      ? 'bg-[#566246] text-white shadow-xs'
                      : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#566246]'
                  )}
                >
                  {isMinor ? 'Minor (m)' : 'Major'}
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {MAJOR_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBaseKey(k)}
                    className={cn(
                      'py-1.5 rounded-xl font-mono text-xs font-bold transition-all active:scale-95',
                      baseKey === k
                        ? 'bg-[#2E8FA8] text-white shadow-sm'
                        : 'bg-white border border-[#D8DAD3] text-[#2F312E] hover:border-[#76BED0] hover:text-[#2E8FA8]'
                    )}
                  >
                    {k}
                    {isMinor ? 'm' : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* BPM + Tap Tempo & Time Signature */}
            <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80 space-y-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#2F312E] flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-[#D4A20A]" />
                  Tempo (BPM)
                </Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="ex: 72"
                    value={bpm}
                    onChange={(e) => setBpm(e.target.value)}
                    type="number"
                    className="h-10 rounded-xl bg-white border-[#D8DAD3] font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleTapTempo}
                    className="px-3.5 h-10 rounded-xl bg-[#FEF7D6] hover:bg-[#F7CB15] text-[#6B5200] border border-[#F7CB15]/60 text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
                    title="Apasă ritmic pentru a detecta BPM-ul"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Tap Tempo
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#2F312E] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2E8FA8]" />
                  Măsură
                </Label>
                <div className="flex items-center gap-1.5">
                  {TIME_SIGS.map((sig) => (
                    <button
                      key={sig}
                      type="button"
                      onClick={() => setTimeSignature(sig)}
                      className={cn(
                        'flex-1 py-1.5 rounded-xl font-mono text-xs font-bold transition-all active:scale-95',
                        timeSignature === sig
                          ? 'bg-[#2F312E] text-[#FAF9F6] shadow-xs'
                          : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#878E88]'
                      )}
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Theme / Category Tag */}
            <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80 space-y-2">
              <Label className="text-xs font-bold text-[#2F312E] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#566246]" />
                Stil / Etichetă
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTheme(theme === preset ? '' : preset)}
                    className={cn(
                      'px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all',
                      theme === preset
                        ? 'bg-[#566246] text-[#F1F2EB] shadow-xs'
                        : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#A4C2A5]'
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Multi-Track Toggle Card */}
            <div className="p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'w-8 h-8 rounded-xl flex items-center justify-center transition-colors',
                      hasTrack ? 'bg-[#DDE7DD] text-[#566246]' : 'bg-[#E2E3DA] text-[#878E88]'
                    )}
                  >
                    <AudioWaveform className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#2F312E]">Are Multi-Track / Click?</p>
                    <p className="text-[11px] text-[#878E88]">Afișează badge audio în program</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={hasTrack}
                  onChange={(e) => setHasTrack(e.target.checked)}
                  className="w-4 h-4 accent-[#566246] rounded cursor-pointer"
                />
              </label>

              {hasTrack && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.m4a"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) setTrackFileName(f.name)
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-[#A4C2A5] rounded-xl p-3 flex items-center justify-center gap-2.5 bg-[#EEF4EE]/70 hover:bg-[#DDE7DD] text-[#566246] transition-colors"
                  >
                    {trackFileName ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span className="text-xs font-bold truncate">{trackFileName}</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        <span className="text-xs font-semibold">Încarcă audio (.mp3, .wav, .m4a)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Lyrics & Song Structure (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex bg-[#ECECE4] p-1 rounded-2xl border border-[#D8DAD3]">
                <button
                  type="button"
                  onClick={() => setRightTab('lyrics')}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                    rightTab === 'lyrics'
                      ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                      : 'text-[#747A74] hover:text-[#2F312E]'
                  )}
                >
                  <FileText className="w-3.5 h-3.5 text-[#2E8FA8]" />
                  Versuri
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('structure')}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                    rightTab === 'structure'
                      ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                      : 'text-[#747A74] hover:text-[#2F312E]'
                  )}
                >
                  <Layers className="w-3.5 h-3.5 text-[#566246]" />
                  Structură & Progresii ({structure.length})
                </button>
              </div>

              {rightTab === 'lyrics' && (
                <div>
                  <input
                    ref={textImportRef}
                    type="file"
                    accept=".txt,.cho,.chordpro"
                    className="hidden"
                    onChange={handleImportTextFile}
                  />
                  <button
                    type="button"
                    onClick={() => textImportRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F3F7] hover:bg-[#D4ECF3] text-[#23748A] text-xs font-bold transition-colors"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Importă .txt
                  </button>
                </div>
              )}
            </div>

            {rightTab === 'lyrics' ? (
              <div className="flex-1 flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {LYRIC_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertLyricTag(tag)}
                      className="px-2.5 py-1 rounded-xl bg-[#ECECE4] hover:bg-[#E6F3F7] hover:text-[#23748A] text-[11px] font-bold text-[#4A4A48] transition-colors active:scale-95"
                    >
                      + {tag.replace(/[\[\]]/g, '')}
                    </button>
                  ))}
                </div>

                <textarea
                  className="flex-1 min-h-[340px] w-full p-4 text-sm leading-relaxed border rounded-2xl border-[#D8DAD3] focus:border-[#2E8FA8] focus:ring-4 focus:ring-[#76BED0]/20 outline-none transition-all resize-none bg-[#F4F3EE]/70 focus:bg-white font-sans text-[#2F312E] placeholder:text-[#878E88]"
                  placeholder={'Dă Paste sau scrie versurile piesei aici...\n\n[Strofa 1]\nTu ești Domn al creației...\n\n[Refren]\nTe laud...'}
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                />

                <div className="flex items-center justify-between text-[11px] text-[#878E88] px-1">
                  <span>Lasă un rând liber între strofe pentru împărțire automată pe tablă.</span>
                  <span className="font-semibold text-[#566246]">
                    {sectionCount} secțiuni • {lineCount} rânduri
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-3 p-4 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3]/80">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#2F312E]">Secțiuni & Progresii Rapide</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyStructurePreset('worship')}
                      className="px-2.5 py-1 rounded-xl bg-white border border-[#D8DAD3] hover:border-[#566246] text-[11px] font-bold text-[#2F312E] transition-colors"
                    >
                      Preset Worship
                    </button>
                    <button
                      type="button"
                      onClick={() => applyStructurePreset('pop')}
                      className="px-2.5 py-1 rounded-xl bg-white border border-[#D8DAD3] hover:border-[#566246] text-[11px] font-bold text-[#2F312E] transition-colors"
                    >
                      Preset Pop
                    </button>
                  </div>
                </div>

                <div className="flex-1 space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {structure.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#878E88]">
                      Adaugă secțiuni (ex: Strofa 1, Refren, Bridge) și progresia lor de acorduri. Le vei putea trage direct din panoul din dreapta!
                    </div>
                  ) : (
                    structure.map((sec) => (
                      <div
                        key={sec.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#D8DAD3] shadow-xs"
                      >
                        <span className="w-24 px-2 py-1 rounded-lg bg-[#DDE7DD] text-[#566246] text-xs font-bold truncate">
                          {sec.name}
                        </span>
                        <Input
                          placeholder="Progresie (ex: G D Em C sau 1 5 6 4)"
                          value={sec.progression || ''}
                          onChange={(e) =>
                            setStructure((prev) =>
                              prev.map((s) =>
                                s.id === sec.id ? { ...s, progression: e.target.value } : s
                              )
                            )
                          }
                          className="flex-1 h-8 text-xs font-mono border-[#D8DAD3] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => setStructure((prev) => prev.filter((s) => s.id !== sec.id))}
                          className="p-1.5 rounded-lg text-[#878E88] hover:bg-[#FDECE8] hover:text-[#E85A3C] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-[#D8DAD3]">
                  <Input
                    placeholder="Nume secțiune nouă (ex: Bridge 2)"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addStructureSection()}
                    className="h-9 rounded-xl bg-white border-[#D8DAD3] text-xs"
                  />
                  <Button
                    type="button"
                    onClick={addStructureSection}
                    size="sm"
                    className="h-9 rounded-xl bg-[#2F312E] hover:bg-[#4A4A48] text-[#FAF9F6] font-bold px-4"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Adaugă
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="mx-0 mb-0 px-6 py-4 bg-[#ECECE4]/70 border-t border-[#D8DAD3] flex items-center justify-between sm:justify-between">
          <Button variant="ghost" className="rounded-xl font-semibold text-[#747A74]" onClick={onClose}>
            Anulează
          </Button>
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => handleSave(false)}
              disabled={!title.trim()}
              className="rounded-xl font-bold border-[#C7CAC0] bg-white hover:bg-[#F4F3EE] text-[#2F312E]"
            >
              {songId ? 'Salvează Modificări' : 'Doar Salvează'}
            </Button>
            <Button
              onClick={() => handleSave(true)}
              disabled={!title.trim()}
              className="rounded-xl bg-gradient-to-r from-[#F55D3E] to-[#E24B2C] hover:from-[#F76A4E] hover:to-[#E85A3C] text-white font-bold shadow-glow-accent px-5 flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              {songId ? 'Salvează & Pune pe Tablă' : 'Adaugă & Pune pe Tablă'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
