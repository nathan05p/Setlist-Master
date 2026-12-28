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
const LYRIC_TAGS = ['[Intro]', '[Verse 1]', '[Verse 2]', '[Pre-Chorus]', '[Chorus]', '[Bridge]', '[Outro]']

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
        ? ['Intro', 'Verse 1', 'Verse 2', 'Chorus', 'Bridge', 'Chorus', 'Outro']
        : ['Verse 1', 'Pre-Chorus', 'Chorus', 'Verse 2', 'Chorus', 'Bridge', 'Chorus']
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
      <DialogContent className="max-w-4xl w-[94vw] p-0 overflow-hidden rounded-[28px] border border-[#DFDDD5] bg-[#FAF9F6] shadow-apple-card gap-0">
        {/* Top Modal Header */}
        <DialogHeader className="px-6 py-5 border-b border-[#DFDDD5]/80 bg-gradient-to-r from-[#F5F4F0] via-[#FAF9F6] to-[#EDF0EC]">
          <div className="flex items-center justify-between pr-8">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#1F1F1D] text-white flex items-center justify-center shadow-glow-accent">
                <Music2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-extrabold text-[#1A1A18]">
                  {songId ? 'Editează Piesa' : 'Adaugă Piesă Nouă'}
                </DialogTitle>
                <p className="text-xs text-[#6C6961] mt-0.5">
                  Configurează detaliile muzicale, versurile și structura progresiilor.
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5">
              {fullKey && (
                <span className="px-2.5 py-1 rounded-xl bg-[#EFF1F4] text-[#354659] border border-[#8BA5BE]/45 font-mono text-xs font-bold">
                  {fullKey}
                </span>
              )}
              {bpm && (
                <span className="px-2.5 py-1 rounded-xl bg-[#F4EFDE] text-[#6E5A28] border border-[#D9CCA8]/50 font-mono text-xs font-bold">
                  {bpm} BPM
                </span>
              )}
              {timeSignature && (
                <span className="px-2.5 py-1 rounded-xl bg-[#ECE9E2] text-[#4A4944] font-mono text-xs font-bold">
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
            <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80 space-y-2">
              <Label className="text-xs font-bold text-[#1A1A18] flex items-center gap-1.5">
                Nume piesă <span className="text-[#A33E2F]">*</span>
              </Label>
              <Input
                autoFocus
                placeholder="ex: Cântă suflet al meu"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-11 rounded-xl bg-white border-[#DFDDD5] text-sm font-semibold focus:border-[#354659]"
              />
            </div>

            {/* Interactive Key Selector */}
            <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#1A1A18]">Tonalitate (Gamă)</Label>
                <button
                  type="button"
                  onClick={() => setIsMinor(!isMinor)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[12px] font-bold transition-all',
                    isMinor
                      ? 'bg-[#3E463D] text-white shadow-xs'
                      : 'bg-white border border-[#DFDDD5] text-[#4A4944] hover:border-[#3E463D]'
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
                        ? 'bg-[#354659] text-white shadow-sm'
                        : 'bg-white border border-[#DFDDD5] text-[#1A1A18] hover:border-[#8BA5BE] hover:text-[#354659]'
                    )}
                  >
                    {k}
                    {isMinor ? 'm' : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* BPM + Tap Tempo & Time Signature */}
            <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80 space-y-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#1A1A18] flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-[#8E7334]" />
                  Tempo (BPM)
                </Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="ex: 72"
                    value={bpm}
                    onChange={(e) => setBpm(e.target.value)}
                    type="number"
                    className="h-10 rounded-xl bg-white border-[#DFDDD5] font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleTapTempo}
                    className="px-3.5 h-10 rounded-xl bg-[#F4EFDE] hover:bg-[#D9CCA8] text-[#5A4814] border border-[#D9CCA8]/60 text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
                    title="Apasă ritmic pentru a detecta BPM-ul"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Tap Tempo
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#1A1A18] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#354659]" />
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
                          ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                          : 'bg-white border border-[#DFDDD5] text-[#4A4944] hover:border-[#6C6961]'
                      )}
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Theme / Category Tag */}
            <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80 space-y-2">
              <Label className="text-xs font-bold text-[#1A1A18] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#4A4944]" />
                Stil / Etichetă
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTheme(theme === preset ? '' : preset)}
                    className={cn(
                      'px-2.5 py-1 rounded-xl text-[12px] font-bold transition-all',
                      theme === preset
                        ? 'bg-[#3E463D] text-[#F2F1EC] shadow-xs'
                        : 'bg-white border border-[#DFDDD5] text-[#4A4944] hover:border-[#9BB099]'
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Multi-Track Toggle Card */}
            <div className="p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'w-8 h-8 rounded-xl flex items-center justify-center transition-colors',
                      hasTrack ? 'bg-[#E3E7E2] text-[#4A4944]' : 'bg-[#E2E3DA] text-[#6C6961]'
                    )}
                  >
                    <AudioWaveform className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#1A1A18]">Are Multi-Track / Click?</p>
                    <p className="text-[12px] text-[#6C6961]">Afișează badge audio în program</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={hasTrack}
                  onChange={(e) => setHasTrack(e.target.checked)}
                  className="w-4 h-4 accent-[#3E463D] rounded cursor-pointer"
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
                    className="w-full border-2 border-dashed border-[#9BB099] rounded-xl p-3 flex items-center justify-center gap-2.5 bg-[#EDF0EC]/70 hover:bg-[#E3E7E2] text-[#4A4944] transition-colors"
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
              <div className="inline-flex bg-[#ECE9E2] p-1 rounded-2xl border border-[#DFDDD5]">
                <button
                  type="button"
                  onClick={() => setRightTab('lyrics')}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                    rightTab === 'lyrics'
                      ? 'bg-[#FAF9F6] text-[#1A1A18] shadow-xs'
                      : 'text-[#6C6961] hover:text-[#1A1A18]'
                  )}
                >
                  <FileText className="w-3.5 h-3.5 text-[#354659]" />
                  Versuri
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('structure')}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                    rightTab === 'structure'
                      ? 'bg-[#FAF9F6] text-[#1A1A18] shadow-xs'
                      : 'text-[#6C6961] hover:text-[#1A1A18]'
                  )}
                >
                  <Layers className="w-3.5 h-3.5 text-[#4A4944]" />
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
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF1F4] hover:bg-[#D4ECF3] text-[#354659] text-xs font-bold transition-colors"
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
                      className="px-2.5 py-1 rounded-xl bg-[#ECE9E2] hover:bg-[#EFF1F4] hover:text-[#354659] text-[12px] font-bold text-[#4A4944] transition-colors active:scale-95"
                    >
                      + {tag.replace(/[\[\]]/g, '')}
                    </button>
                  ))}
                </div>

                <textarea aria-label="Versuri și acorduri"
                  className="flex-1 min-h-[340px] w-full p-4 text-sm leading-relaxed border rounded-2xl border-[#DFDDD5] focus:border-[#354659] focus:ring-4 focus:ring-[#8BA5BE]/20 outline-none transition-all resize-none bg-[#F5F4F0]/70 focus:bg-white font-sans text-[#1A1A18] placeholder:text-[#6C6961]"
                  placeholder={'Dă Paste sau scrie versurile piesei aici...\n\n[Verse 1]\nTu ești Domn al creației...\n\n[Chorus]\nTe laud...'}
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                />

                <div className="flex items-center justify-between text-[12px] text-[#6C6961] px-1">
                  <span>Lasă un rând liber între strofe pentru împărțire automată pe tablă.</span>
                  <span className="font-semibold text-[#4A4944]">
                    {sectionCount} secțiuni • {lineCount} rânduri
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-3 p-4 rounded-2xl bg-[#F5F4F0] border border-[#DFDDD5]/80">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#1A1A18]">Secțiuni & Progresii Rapide</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyStructurePreset('worship')}
                      className="px-2.5 py-1 rounded-xl bg-white border border-[#DFDDD5] hover:border-[#3E463D] text-[12px] font-bold text-[#1A1A18] transition-colors"
                    >
                      Preset Worship
                    </button>
                    <button
                      type="button"
                      onClick={() => applyStructurePreset('pop')}
                      className="px-2.5 py-1 rounded-xl bg-white border border-[#DFDDD5] hover:border-[#3E463D] text-[12px] font-bold text-[#1A1A18] transition-colors"
                    >
                      Preset Pop
                    </button>
                  </div>
                </div>

                <div className="flex-1 space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {structure.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#6C6961]">
                      Adaugă secțiuni (ex: Verse 1, Chorus, Bridge) și progresia lor de acorduri. Le vei putea trage direct din panoul din dreapta!
                    </div>
                  ) : (
                    structure.map((sec) => (
                      <div
                        key={sec.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#DFDDD5] shadow-xs"
                      >
                        <span className="w-24 px-2 py-1 rounded-lg bg-[#E3E7E2] text-[#4A4944] text-xs font-bold truncate">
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
                          className="flex-1 h-8 text-xs font-mono border-[#DFDDD5] rounded-lg"
                        />
                        <button
                aria-label="Șterge secțiunea"
                          type="button"
                          onClick={() => setStructure((prev) => prev.filter((s) => s.id !== sec.id))}
                          className="p-1.5 rounded-lg text-[#6C6961] hover:bg-[#F7E9E5] hover:text-[#A33E2F] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-[#DFDDD5]">
                  <Input
                    placeholder="Nume secțiune nouă (ex: Bridge 2)"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addStructureSection()}
                    className="h-9 rounded-xl bg-white border-[#DFDDD5] text-xs"
                  />
                  <Button
                    type="button"
                    onClick={addStructureSection}
                    size="sm"
                    className="h-9 rounded-xl bg-[#1F1F1D] hover:bg-[#4A4944] text-[#FAF9F6] font-bold px-4"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Adaugă
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="mx-0 mb-0 px-6 py-4 bg-[#ECE9E2]/70 border-t border-[#DFDDD5] flex items-center justify-between sm:justify-between">
          <Button variant="ghost" className="rounded-xl font-semibold text-[#6C6961]" onClick={onClose}>
            Anulează
          </Button>
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => handleSave(false)}
              disabled={!title.trim()}
              className="rounded-xl font-bold border-[#DFDDD5] bg-white hover:bg-[#F5F4F0] text-[#1A1A18]"
            >
              {songId ? 'Salvează Modificări' : 'Doar Salvează'}
            </Button>
            <Button
              onClick={() => handleSave(true)}
              disabled={!title.trim()}
              className="rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-white font-bold shadow-glow-accent px-5 flex items-center gap-1.5"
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
