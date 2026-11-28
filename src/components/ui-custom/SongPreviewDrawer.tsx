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
        'absolute top-3 left-3 bottom-3 w-[410px] max-w-[calc(100%-24px)] rounded-[28px] apple-glass border border-[#D8DAD3] shadow-apple-card z-40 flex flex-col overflow-hidden animate-dock-pop'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-[#D8DAD3]/80 bg-[#F4F3EE]/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F55D3E] to-[#E24B2C] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <Music2 className="w-4 h-4" />
            </span>
            <h2 className="text-base font-extrabold text-[#2F312E] truncate">{song.title}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            {song.original_key && (
              <span className="px-2 py-0.5 rounded-lg bg-[#E6F3F7] text-[#23748A] border border-[#76BED0]/40 font-mono text-[11px] font-bold">
                Gama {song.original_key}
              </span>
            )}
            {song.tempo && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FEF7D6] text-[#8F6E05] text-[11px] font-semibold">
                <Gauge className="w-3 h-3" /> {song.tempo} BPM
              </span>
            )}
            {song.time_signature && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ECECE4] text-[#4A4A48] text-[11px] font-semibold">
                <Clock className="w-3 h-3" /> {song.time_signature}
              </span>
            )}
            {song.has_track && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#DDE7DD] text-[#566246] border border-[#A4C2A5]/60 text-[11px] font-bold">
                <AudioWaveform className="w-3 h-3" /> Multi-Track
              </span>
            )}
          </div>
        </div>

        <button
          onClick={() => setSongPreviewOpen(false)}
          className="p-2 rounded-full hover:bg-[#ECECE4] text-[#878E88] hover:text-[#2F312E] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Section Tag Inserter */}
      <div className="px-5 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto border-b border-[#E5E6DF]">
        {SECTION_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => insertSectionTag(tag)}
            className="px-2.5 py-1 rounded-lg bg-[#ECECE4] hover:bg-[#E6F3F7] hover:text-[#23748A] text-[10px] font-bold text-[#4A4A48] whitespace-nowrap transition-colors active:scale-95"
          >
            + {tag.replace(/[\[\]]/g, '')}
          </button>
        ))}
      </div>

      {/* Live Editable Lyrics Area */}
      <div className="flex-1 overflow-hidden flex flex-col p-4 gap-2.5">
        <textarea
          className="flex-1 w-full bg-white/95 border border-[#D8DAD3] rounded-2xl p-4 text-[#2F312E] text-sm leading-relaxed font-sans resize-none focus:outline-none focus:border-[#2E8FA8] focus:ring-4 focus:ring-[#76BED0]/20 transition-all"
          value={song.lyrics || ''}
          onChange={handleLyricsChange}
          placeholder={'Scrie sau dă Paste la versuri aici...\n\n[Verse 1]\n...\n\n[Chorus]\n...'}
        />

        <div className="flex items-center justify-between px-1 text-[11px] text-[#878E88] font-medium">
          <span className="flex items-center gap-1.5 text-[#566246] font-semibold">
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
      <div className="p-4 border-t border-[#D8DAD3]/80 bg-[#F4F3EE]/90 space-y-2">
        <button
          type="button"
          onClick={() => {
            setSongPreviewOpen(false)
            setSmartChordsOpen(true)
          }}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#2E8FA8] to-[#23748A] hover:from-[#369EB9] hover:to-[#29859E] text-white font-extrabold text-xs py-2.5 px-4 rounded-2xl shadow-sm transition-all active:scale-[0.98]"
        >
          <Wand2 className="w-4 h-4" />
          <span>Smart Acorduri (Click pe Cuvinte + PCO)</span>
        </button>

        <button
          onClick={() => insertDirectlyToBoard(true)}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#F55D3E] to-[#E24B2C] hover:from-[#F76A4E] hover:to-[#E85A3C] text-white font-bold text-xs py-3 px-4 rounded-2xl shadow-glow-accent hover:shadow-lg transition-all active:scale-[0.98]"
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
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#ECECE4] hover:bg-[#E0E1D8] text-[#2F312E] font-semibold text-[11px] transition-all active:scale-95"
          >
            <AlignLeft className="w-3.5 h-3.5 text-[#566246]" />
            <span>Un singur bloc</span>
          </button>

          <button
            onClick={handleManualPlacement}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#ECECE4] hover:bg-[#E0E1D8] text-[#2F312E] font-semibold text-[11px] transition-all active:scale-95"
          >
            <MousePointerClick className="w-3.5 h-3.5 text-[#2E8FA8]" />
            <span>Plasează cu click</span>
          </button>
        </div>
      </div>
    </div>
  )
}
