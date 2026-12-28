'use client'

import React from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import {
  X,
  CheckCircle2,
  Layers,
  AlignLeft,
  MousePointerClick,
  Music2,
  Gauge,
  Clock,
  AudioWaveform,
  Wand2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const SECTION_TAGS = ['[Intro]', '[Verse 1]', '[Verse 2]', '[Pre-Chorus]', '[Chorus]', '[Bridge]', '[Outro]']

export function SongPreviewDrawer() {
  const {
    currentSongId,
    isSongPreviewOpen,
    setSongPreviewOpen,
    currentSetlistId,
    currentBoardId,
    setSmartChordsOpen,
  } = useWorkspaceStore()
  const { songs, updateSong } = useLibraryStore()
  const { addLayers, setPlacingLyrics, stagePosition, stageScale, setCurrentTool } = useCanvasStore()

  const song = songs.find((s) => s.id === currentSongId)
  if (!isSongPreviewOpen || !song) return null

  const activeBoardId = currentBoardId || currentSetlistId || song.id || 'default'

  const rawLyrics = (song.lyrics || '').trim()
  const detectedBlocks = rawLyrics
    ? rawLyrics
        .split(/\n\n+/)
        .map((b) => b.trim())
        .filter(Boolean)
    : []

  const handleLyricsChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    updateSong(song.id, { lyrics: e.target.value })
  }

  const insertSectionTag = (tag: string) => {
    const current = song.lyrics || ''
    const prefix = current.trim().length > 0 ? '\n\n' : ''
    updateSong(song.id, { lyrics: `${current}${prefix}${tag}\n` })
  }

  const insertDirectlyToBoard = (splitSections: boolean) => {
    const existing = useCanvasStore.getState().layers.filter((l) => l.song_id === activeBoardId)
    const startX = -stagePosition.x / stageScale + 120
    let curY = -stagePosition.y / stageScale + 80

    const blocks =
      splitSections && detectedBlocks.length > 0
        ? detectedBlocks
        : [rawLyrics || '(Versuri goale — dublu-click pentru a edita)']

    const newLayers: any[] = [
      {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}-title`,
        song_id: activeBoardId,
        type: 'TEXT',
        content: {
          text: `${song.title}${song.original_key ? `  (${song.original_key})` : ''}${song.tempo ? `  •  ${song.tempo} BPM` : ''}`,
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

    curY += 48
    blocks.forEach((block, idx) => {
      newLayers.push({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${idx}`,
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

    addLayers(newLayers)
    setCurrentTool('pointer')
    setSongPreviewOpen(false)
  }

  const handleManualPlacement = () => {
    setPlacingLyrics({
      text: rawLyrics || `${song.title}\n(Dublu-click pentru a edita)`,
      songId: song.id,
      title: song.title,
      splitSections: detectedBlocks.length > 1,
    })
    setSongPreviewOpen(false)
  }

  return (
    <div
      className={cn(
        'absolute top-3 left-3 bottom-3 w-[410px] max-w-[calc(100%-24px)] rounded-[28px] apple-glass border border-[#DFDDD5] shadow-apple-card z-[60] flex flex-col overflow-hidden animate-dock-pop'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-[#DFDDD5]/80 bg-[#F5F4F0]/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#1F1F1D] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <Music2 className="w-4 h-4" />
            </span>
            <h2 className="text-base font-extrabold text-[#1A1A18] truncate">{song.title}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            {song.original_key && (
              <span className="px-2 py-0.5 rounded-lg bg-[#EFF1F4] text-[#354659] border border-[#8BA5BE]/40 font-mono text-[12px] font-bold">
                Gama {song.original_key}
              </span>
            )}
            {song.tempo && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F4EFDE] text-[#6E5A28] text-[12px] font-semibold">
                <Gauge className="w-3 h-3" /> {song.tempo} BPM
              </span>
            )}
            {song.time_signature && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ECE9E2] text-[#4A4944] text-[12px] font-semibold">
                <Clock className="w-3 h-3" /> {song.time_signature}
              </span>
            )}
            {song.has_track && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E3E7E2] text-[#4A4944] border border-[#9BB099]/60 text-[12px] font-bold">
                <AudioWaveform className="w-3 h-3" /> Multi-Track
              </span>
            )}
          </div>
        </div>

        <button
                aria-label="Închide"
          onClick={() => setSongPreviewOpen(false)}
          className="p-2 rounded-full hover:bg-[#ECE9E2] text-[#6C6961] hover:text-[#1A1A18] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Section Tag Inserter */}
      <div className="px-5 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto border-b border-[#E5E2DA]">
        {SECTION_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => insertSectionTag(tag)}
            className="px-2.5 py-1 rounded-lg bg-[#ECE9E2] hover:bg-[#EFF1F4] hover:text-[#354659] text-[11px] font-bold text-[#4A4944] whitespace-nowrap transition-colors active:scale-95"
          >
            + {tag.replace(/[\[\]]/g, '')}
          </button>
        ))}
      </div>

      {/* Live Editable Lyrics Area */}
      <div className="flex-1 overflow-hidden flex flex-col p-4 gap-2.5">
        <textarea aria-label="Versurile piesei"
          className="flex-1 w-full bg-white/95 border border-[#DFDDD5] rounded-2xl p-4 text-[#1A1A18] text-sm leading-relaxed font-sans resize-none focus:outline-none focus:border-[#354659] focus:ring-4 focus:ring-[#8BA5BE]/20 transition-all"
          value={song.lyrics || ''}
          onChange={handleLyricsChange}
          placeholder={'Scrie sau dă Paste la versuri aici...\n\n[Verse 1]\n...\n\n[Chorus]\n...'}
        />

        <div className="flex items-center justify-between px-1 text-[12px] text-[#6C6961] font-medium">
          <span className="flex items-center gap-1.5 text-[#4A4944] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Salvat automat
          </span>
          <span>
            {detectedBlocks.length > 0
              ? `${detectedBlocks.length} ${detectedBlocks.length === 1 ? 'secțiune' : 'secțiuni'} detectate`
              : 'Lasă rând liber între strofe'}
          </span>
        </div>
      </div>

      {/* Clean Send-to-Board Actions */}
      <div className="p-4 border-t border-[#DFDDD5]/80 bg-[#F5F4F0]/90 space-y-2">
        <button
          type="button"
          onClick={() => {
            setSongPreviewOpen(false)
            setSmartChordsOpen(true)
          }}
          className="w-full flex items-center justify-center gap-2 bg-[#354659] hover:bg-[#28384A] text-white font-extrabold text-xs py-2.5 px-4 rounded-2xl shadow-sm transition-all active:scale-[0.98]"
        >
          <Wand2 className="w-4 h-4" />
          <span>Pune acorduri pe versuri</span>
        </button>

        <button
          onClick={() => insertDirectlyToBoard(true)}
          className="w-full flex items-center justify-center gap-2 bg-[#1F1F1D] hover:bg-[#354659] text-white font-bold text-xs py-3 px-4 rounded-2xl shadow-glow-accent hover:shadow-lg transition-all active:scale-[0.98]"
        >
          <Layers className="w-4 h-4" />
          <span>
            {detectedBlocks.length > 1
              ? `Pune pe Tablă pe Secțiuni (${detectedBlocks.length} blocuri)`
              : 'Pune Versurile pe Tablă'}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => insertDirectlyToBoard(false)}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#ECE9E2] hover:bg-[#E2DFD7] text-[#1A1A18] font-semibold text-[12px] transition-all active:scale-95"
          >
            <AlignLeft className="w-3.5 h-3.5 text-[#4A4944]" />
            <span>Un singur bloc</span>
          </button>

          <button
            onClick={handleManualPlacement}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#ECE9E2] hover:bg-[#E2DFD7] text-[#1A1A18] font-semibold text-[12px] transition-all active:scale-95"
          >
            <MousePointerClick className="w-3.5 h-3.5 text-[#354659]" />
            <span>Plasează cu click</span>
          </button>
        </div>
      </div>
    </div>
  )
}
