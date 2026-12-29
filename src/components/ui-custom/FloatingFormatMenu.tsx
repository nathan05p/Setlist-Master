'use client'

import React from 'react'
import {
  Bold,
  Italic,
  Palette,
  Trash2,
  Copy,
  Lock,
  Unlock,
  Group,
  Ungroup,
  Minus,
  Plus,
  Edit3,
  Volume2,
} from 'lucide-react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { parseChord, formatChord } from '@/lib/chordEngine'
import { auditionChordText } from '@/lib/audio/soundEngine'
import { cn } from '@/lib/utils'

interface FloatingFormatMenuProps {
  onRequestEdit?: (layerId: string) => void
}

const QUICK_COLORS = ['#2F312E', '#E85A3C', '#2E8FA8', '#566246', '#D4A20A', '#76BED0', '#F1F2EB']

export function FloatingFormatMenu({ onRequestEdit }: FloatingFormatMenuProps) {
  const {
    layers,
    selectedLayerIds,
    updateLayer,
    removeLayers,
    duplicateLayers,
    groupLayers,
    ungroupLayers,
    backgroundStyle,
  } = useCanvasStore()

  if (selectedLayerIds.length === 0) return null

  const selectedLayers = layers.filter((l) => selectedLayerIds.includes(l.id))
  if (selectedLayers.length === 0) return null

  const primary = selectedLayers[0]
  const isSingleTextOrChord =
    selectedLayers.length === 1 && (primary.type === 'TEXT' || primary.type === 'CHORD')
  const isSingleEditable =
    selectedLayers.length === 1 &&
    (primary.type === 'TEXT' || primary.type === 'CHORD' || primary.type === 'NOTE')
  const isDarkCanvas = backgroundStyle === 'dark' || backgroundStyle === 'blueprint'

  const allLocked = selectedLayers.every((l) => l.is_locked)
  const hasGroup = selectedLayers.some((l) => Boolean(l.groupId))

  const handleUpdate = (updates: Record<string, unknown>) => {
    updateLayer(primary.id, { content: { ...primary.content, ...updates } })
  }

  const currentFontSize = primary.content?.fontSize || (primary.type === 'CHORD' ? 22 : 18)

  const handleAuditionSelectedChord = async () => {
    if (primary.type !== 'CHORD' || !primary.content?.chord) return
    const rawChord = String(primary.content.chord)
    const parsed = parseChord(rawChord)
    let chordToPlay = rawChord
    if (parsed) {
      const { currentSongId } = useWorkspaceStore.getState()
      const song = useLibraryStore.getState().songs.find((s) => s.id === (primary.song_id || currentSongId))
      const { boardKey, boardTranspose } = useCanvasStore.getState()
      const steps = song ? song.transpose_steps || 0 : boardTranspose || 0
      const key = song?.original_key || boardKey || 'C'
      chordToPlay = formatChord(parsed, steps, key, 'letters')
    }
    await auditionChordText(chordToPlay, 4)
  }

  return (
    // Below the transport bar, so its tempo and Stop stay in reach
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto max-w-[calc(100%-24px)]">
      <div
        className={cn(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border backdrop-blur-2xl shadow-pill animate-dock-pop overflow-x-auto',
          isDarkCanvas
            ? 'bg-[#262823]/94 border-[#3B3E36] text-[#F2F1EC]'
            : 'bg-[#FAF9F6]/96 border-[#DFDDD5] text-[#1A1A18]'
        )}
      >
        {selectedLayers.length === 1 && primary.type === 'CHORD' && (
          <button
            type="button"
            onClick={handleAuditionSelectedChord}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EFF1F4] text-[#354659] hover:bg-[#354659] hover:text-white text-xs font-bold transition-all active:scale-95"
            title="Ascultă acordul instant (Tone.js)"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Ascultă</span>
          </button>
        )}

        {isSingleEditable && onRequestEdit && (
          <>
            <button
              onClick={() => onRequestEdit(primary.id)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#B84A39]/14 text-[#A33E2F] hover:bg-[#B84A39] hover:text-white text-xs font-bold transition-all active:scale-95"
              title="Editează conținutul"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editează</span>
            </button>
            <div className={cn('w-px h-5 mx-0.5', isDarkCanvas ? 'bg-white/12' : 'bg-[#DFDDD5]')} />
          </>
        )}

        {isSingleTextOrChord && (
          <>
            <select
                aria-label="Font"
              className={cn(
                'h-7 text-xs outline-none cursor-pointer font-semibold px-2 rounded-xl border transition-colors',
                isDarkCanvas
                  ? 'bg-white/8 border-white/12 text-[#F2F1EC]'
                  : 'bg-[#F5F4F0] border-[#DFDDD5] text-[#1A1A18]'
              )}
              value={primary.content.fontFamily || 'Plus Jakarta Sans'}
              onChange={(e) => handleUpdate({ fontFamily: e.target.value })}
            >
              <option value="Plus Jakarta Sans">Jakarta Sans</option>
              <option value="Inter">Inter</option>
              <option value="JetBrains Mono">Mono</option>
              <option value="Georgia">Georgia</option>
              <option value="Arial">Arial</option>
            </select>

            <div
              className={cn(
                'flex items-center rounded-xl border px-1 h-7',
                isDarkCanvas ? 'bg-white/8 border-white/12' : 'bg-[#F5F4F0] border-[#DFDDD5]'
              )}
            >
              <button
                aria-label="Micșorează textul"
                onClick={() => handleUpdate({ fontSize: Math.max(10, currentFontSize - 2) })}
                className="p-0.5 opacity-70 hover:opacity-100"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                aria-label="Mărimea textului"
                type="number"
                className="w-9 text-xs text-center bg-transparent outline-none font-bold font-mono"
                value={currentFontSize}
                onChange={(e) => handleUpdate({ fontSize: Math.max(8, Number(e.target.value) || 16) })}
              />
              <button
                aria-label="Mărește textul"
                onClick={() => handleUpdate({ fontSize: Math.min(96, currentFontSize + 2) })}
                className="p-0.5 opacity-70 hover:opacity-100"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <button
              onClick={() =>
                handleUpdate({
                  fontStyle: primary.content.fontStyle === 'bold' ? 'normal' : 'bold',
                })
              }
              title="Bold"
              className={cn(
                'p-1.5 rounded-xl transition-colors',
                primary.content.fontStyle === 'bold'
                  ? 'bg-[#354659] text-white'
                  : isDarkCanvas
                  ? 'hover:bg-white/10'
                  : 'hover:bg-[#ECE9E2]'
              )}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() =>
                handleUpdate({
                  fontStyle: primary.content.fontStyle === 'italic' ? 'normal' : 'italic',
                })
              }
              title="Italic"
              className={cn(
                'p-1.5 rounded-xl transition-colors',
                primary.content.fontStyle === 'italic'
                  ? 'bg-[#354659] text-white'
                  : isDarkCanvas
                  ? 'hover:bg-white/10'
                  : 'hover:bg-[#ECE9E2]'
              )}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            <div className={cn('w-px h-5 mx-0.5', isDarkCanvas ? 'bg-white/12' : 'bg-[#DFDDD5]')} />

            <div className="flex items-center gap-1">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  onClick={() => handleUpdate({ fill: hex })}
                  className={cn(
                    'w-4 h-4 rounded-full border transition-transform hover:scale-125',
                    primary.content.fill === hex
                      ? 'ring-2 ring-[#354659] ring-offset-1 border-white'
                      : 'border-black/15'
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label
                className={cn(
                  'p-1 rounded-lg cursor-pointer flex items-center relative ml-0.5',
                  isDarkCanvas ? 'hover:bg-white/10' : 'hover:bg-[#ECE9E2]'
                )}
                title="Culoare personalizată"
              >
                <Palette className="w-3.5 h-3.5" style={{ color: primary.content.fill || '#1F1F1D' }} />
                <input
                  type="color"
                  className="absolute opacity-0 w-full h-full cursor-pointer"
                  value={primary.content.fill || '#2F312E'}
                  onChange={(e) => handleUpdate({ fill: e.target.value })}
                />
              </label>
            </div>

            <div className={cn('w-px h-5 mx-0.5', isDarkCanvas ? 'bg-white/12' : 'bg-[#DFDDD5]')} />
          </>
        )}

        {selectedLayers.length > 1 && !hasGroup && (
          <button
            onClick={() => groupLayers(selectedLayerIds)}
            title="Grupează elementele"
            className={cn(
              'flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold transition-colors',
              isDarkCanvas ? 'hover:bg-white/10' : 'hover:bg-[#ECE9E2]'
            )}
          >
            <Group className="w-3.5 h-3.5" />
            <span>Grupează</span>
          </button>
        )}
        {hasGroup && (
          <button
            onClick={() => ungroupLayers(selectedLayerIds)}
            title="Degrupează"
            className={cn(
              'flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold transition-colors',
              isDarkCanvas ? 'hover:bg-white/10' : 'hover:bg-[#ECE9E2]'
            )}
          >
            <Ungroup className="w-3.5 h-3.5" />
            <span>Degrupează</span>
          </button>
        )}

        <button
          onClick={() => duplicateLayers(selectedLayerIds)}
          title="Duplică (Ctrl+D)"
          className={cn(
            'p-1.5 rounded-xl transition-colors',
            isDarkCanvas ? 'hover:bg-white/10 text-[#D8D5CA]' : 'hover:bg-[#ECE9E2] text-[#4A4944]'
          )}
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            selectedLayers.forEach((l) => updateLayer(l.id, { is_locked: !allLocked }))
          }}
          title={allLocked ? 'Deblochează stratul' : 'Blochează stratul'}
          className={cn(
            'p-1.5 rounded-xl transition-colors',
            allLocked
              ? 'bg-[#D9CCA8]/25 text-[#6E5A28]'
              : isDarkCanvas
              ? 'hover:bg-white/10 text-[#D8D5CA]'
              : 'hover:bg-[#ECE9E2] text-[#4A4944]'
          )}
        >
          {allLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => removeLayers(selectedLayerIds)}
          title="Șterge (Delete)"
          className="p-1.5 rounded-xl text-[#A33E2F] hover:bg-[#B84A39] hover:text-white transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
