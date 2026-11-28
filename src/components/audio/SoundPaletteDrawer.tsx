'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  X,
  Play,
  Square,
  Volume2,
  Music,
  Sparkles,
  Search,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ROOT_NOTES,
  SCALE_TYPES,
  CHORD_TYPES,
  PaletteKind,
  PlaybackMode,
  resolveSelectionToNotes,
  resolveChordText,
} from '@/lib/audio/musicTheory'
import { soundEngine, INSTRUMENT_PRESETS, InstrumentPreset } from '@/lib/audio/soundEngine'
import { PianoKeyboard } from './PianoKeyboard'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'

interface SoundPaletteDrawerProps {
  isOpen: boolean
  onClose: () => void
}

export function SoundPaletteDrawer({ isOpen, onClose }: SoundPaletteDrawerProps) {
  const [kind, setKind] = useState<PaletteKind>('chord')
  const [root, setRoot] = useState('C')
  const [octave, setOctave] = useState(4)
  const [scaleType, setScaleType] = useState('major')
  const [chordType, setChordType] = useState('maj7')
  const [slashBass, setSlashBass] = useState('')
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('simultaneous')
  const [bpm, setBpm] = useState(105)
  const [volume, setVolume] = useState(0.75)
  const [instrument, setInstrument] = useState<InstrumentPreset>('warm-piano')

  // Free-text chord audition
  const [customChordText, setCustomChordText] = useState('')
  const [customChordError, setCustomChordError] = useState<string | null>(null)
  const [activeCustomResolved, setActiveCustomResolved] = useState<ReturnType<
    typeof resolveChordText
  > | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [activeNotes, setActiveNotes] = useState<string[]>([])
  const [statusText, setStatusText] = useState('Pregătit — alege o notă, gamă sau acord')

  const { addLayer, stagePosition, stageScale, layers, setCurrentTool } = useCanvasStore()
  const { currentBoardId, currentSetlistId, currentSongId } = useWorkspaceStore()
  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const selectionResolved = useMemo(
    () => resolveSelectionToNotes({ kind, root, octave, scaleType, chordType, slashBass }),
    [kind, root, octave, scaleType, chordType, slashBass]
  )

  const currentResolved = activeCustomResolved || selectionResolved

  // Bind listeners & stop audio cleanly on unmount / close
  useEffect(() => {
    if (!isOpen) {
      soundEngine.stop()
      return
    }
    soundEngine.setListeners(setActiveNotes, setIsPlaying)
    return () => {
      soundEngine.stop()
      soundEngine.setListeners(null, null)
    }
  }, [isOpen])

  // Stop playback when selection changes so notes never overlap or stick
  useEffect(() => {
    soundEngine.stop()
    setActiveCustomResolved(null)
    setCustomChordError(null)
  }, [kind, root, octave, scaleType, chordType, slashBass])

  // Adjust sensible default playback mode when switching kind
  useEffect(() => {
    if (kind === 'scale' && playbackMode === 'simultaneous') {
      setPlaybackMode('scale-up')
    } else if (kind === 'chord' && playbackMode.startsWith('scale-')) {
      setPlaybackMode('simultaneous')
    }
  }, [kind, playbackMode])

  if (!isOpen) return null

  const handlePlay = async () => {
    if (isPlaying) {
      soundEngine.stop()
      setStatusText('Oprit')
      return
    }
    if (!currentResolved.valid || currentResolved.notes.length === 0) return

    soundEngine.setInstrument(instrument)
    soundEngine.setVolume(volume)
    setStatusText(`Se redă: ${currentResolved.label} (${currentResolved.displayNames.join(' - ')})`)
    await soundEngine.playNotes(currentResolved.notes, playbackMode, bpm)
  }

  const handleCustomChordPlay = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const resolved = resolveChordText(customChordText, octave)
    if (!resolved.valid) {
      setCustomChordError(resolved.error || 'Acord nerecunoscut.')
      return
    }
    setCustomChordError(null)
    setActiveCustomResolved(resolved)
    soundEngine.setInstrument(instrument)
    soundEngine.setVolume(volume)
    const modeToUse = playbackMode.startsWith('scale-') ? 'simultaneous' : playbackMode
    setStatusText(`Se redă: ${resolved.label} (${resolved.displayNames.join(' - ')})`)
    await soundEngine.playNotes(resolved.notes, modeToUse, bpm)
  }

  const handleAddChordToBoard = () => {
    const label = activeCustomResolved?.label || `${root}${chordType}${slashBass ? `/${slashBass}` : ''}`
    if (!label) return
    const cx = -stagePosition.x / stageScale + 200
    const cy = -stagePosition.y / stageScale + 180
    addLayer({
      id: `${Date.now()}-sp-chord`,
      song_id: activeBoardId,
      type: 'CHORD',
      content: {
        chord: label,
        fontSize: 24,
        fill: '#2E8FA8',
        fontFamily: 'JetBrains Mono',
        fontStyle: 'bold',
      },
      x: cx,
      y: cy,
      rotation: 0,
      z_index: layers.length + 10,
      is_locked: false,
    })
    setCurrentTool('pointer')
  }

  const playbackOptions: { id: PlaybackMode; label: string }[] =
    kind === 'scale'
      ? [
          { id: 'scale-up', label: 'Ascendent ↑' },
          { id: 'scale-down', label: 'Descendent ↓' },
          { id: 'scale-updown', label: 'Ambele ↑↓' },
        ]
      : [
          { id: 'simultaneous', label: 'Simultan' },
          { id: 'arp-up', label: 'Arpegiu ↑' },
          { id: 'arp-down', label: 'Arpegiu ↓' },
          { id: 'arp-updown', label: 'Arpegiu ↑↓' },
        ]

  return (
    <div
      role="dialog"
      aria-label="Sound Palette — Ascultă note, game și acorduri"
      className="fixed top-16 left-4 bottom-4 w-[520px] max-w-[calc(100vw-32px)] z-[60] rounded-[28px] apple-glass border border-[#D8DAD3] shadow-apple-card flex flex-col overflow-hidden animate-dock-pop"
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3.5 border-b border-[#D8DAD3]/80 bg-[#F4F3EE]/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#2E8FA8] to-[#23748A] text-white flex items-center justify-center shadow-sm">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#2F312E]">Sound Palette — Ascultă</h2>
            <p className="text-[11px] text-[#747A74]">
              Audiază note, game și acorduri local în browser (Tone.js + Tonal)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.stop()
            onClose()
          }}
          className="p-2.5 min-w-[44px] min-h-[44px] rounded-full hover:bg-[#ECECE4] text-[#747A74] hover:text-[#2F312E] flex items-center justify-center transition-colors"
          aria-label="Închide Sound Palette"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF9F6]/85">
        {/* Live Status Banner */}
        <div
          aria-live="polite"
          className={cn(
            'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-colors',
            isPlaying
              ? 'bg-[#FFF3F0] border-[#F55D3E]/45 text-[#C84327]'
              : 'bg-[#F4F3EE] border-[#D8DAD3] text-[#566246]'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                'w-2.5 h-2.5 rounded-full flex-shrink-0',
                isPlaying ? 'bg-[#E85A3C] animate-pulse' : 'bg-[#A4C2A5]'
              )}
            />
            <span className="truncate">{statusText}</span>
          </div>
          {(kind === 'chord' || activeCustomResolved) && (
            <button
              type="button"
              onClick={handleAddChordToBoard}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#2E8FA8] hover:bg-[#23748A] text-white text-[11px] font-bold flex-shrink-0 transition-all active:scale-95"
            >
              <Plus className="w-3 h-3" /> Pe Tablă
            </button>
          )}
        </div>

        {/* Direct Text Chord Audition */}
        <form onSubmit={handleCustomChordPlay} className="space-y-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#878E88] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customChordText}
                onChange={(e) => {
                  setCustomChordText(e.target.value)
                  setCustomChordError(null)
                }}
                placeholder="Scrie orice acord: Cmaj7, F#m7b5, D/F#, G/B..."
                className="w-full h-11 pl-10 pr-3 rounded-2xl bg-white border border-[#D8DAD3] text-xs font-mono font-bold text-[#2F312E] placeholder:font-sans placeholder:font-medium placeholder:text-[#878E88] focus:border-[#2E8FA8] focus:ring-4 focus:ring-[#76BED0]/20 outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-4 rounded-2xl bg-[#2E8FA8] hover:bg-[#23748A] text-white text-xs font-bold shadow-xs transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" /> Ascultă
            </button>
          </div>
          {customChordError && (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#C84327] px-1">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{customChordError}</span>
            </div>
          )}
        </form>

        {/* Interactive Piano Keyboard */}
        <PianoKeyboard
          activeNotes={activeNotes}
          selectedNotes={currentResolved.notes}
          baseOctave={Math.max(2, octave - 1)}
          onKeyPress={async (note) => {
            soundEngine.setInstrument(instrument)
            soundEngine.setVolume(volume)
            setStatusText(`Notă: ${note}`)
            await soundEngine.playSingleNote(note)
          }}
        />

        {/* Mode Tabs: Notă / Gamă / Acord */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#ECECE4] border border-[#D8DAD3]">
          {(
            [
              { id: 'note', label: 'Notă Singură' },
              { id: 'scale', label: 'Gamă' },
              { id: 'chord', label: 'Acord' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKind(tab.id)}
              className={cn(
                'min-h-[44px] rounded-xl text-xs font-extrabold transition-all',
                kind === tab.id
                  ? 'bg-[#FAF9F6] text-[#2F312E] shadow-xs'
                  : 'text-[#747A74] hover:text-[#2F312E]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Root Note + Octave */}
        <div className="p-3.5 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#566246]">
              Notă de Bază
            </span>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-[#747A74] mr-1">Octavă:</span>
              {[2, 3, 4, 5].map((oct) => (
                <button
                  key={oct}
                  type="button"
                  onClick={() => setOctave(oct)}
                  className={cn(
                    'w-8 h-8 rounded-lg font-mono text-xs font-bold transition-all',
                    octave === oct
                      ? 'bg-[#2F312E] text-[#FAF9F6]'
                      : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#2F312E]'
                  )}
                >
                  {oct}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {ROOT_NOTES.map((n) => (
              <button
                key={n.value}
                type="button"
                onClick={() => setRoot(n.value)}
                className={cn(
                  'min-h-[42px] rounded-xl font-mono text-xs font-bold transition-all active:scale-95',
                  root === n.value
                    ? 'bg-[#E85A3C] text-white shadow-sm'
                    : 'bg-white border border-[#D8DAD3] text-[#2F312E] hover:border-[#E85A3C]'
                )}
              >
                {n.value}
              </button>
            ))}
          </div>
        </div>

        {/* Scale Selector */}
        {kind === 'scale' && (
          <div className="p-3.5 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] space-y-2.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#566246]">
              Tip Gamă / Mod
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {SCALE_TYPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScaleType(s.id)}
                  className={cn(
                    'min-h-[40px] px-2.5 rounded-xl text-xs font-bold transition-all text-left truncate',
                    scaleType === s.id
                      ? 'bg-[#566246] text-[#F1F2EB] shadow-xs'
                      : 'bg-white border border-[#D8DAD3] text-[#2F312E] hover:border-[#566246]'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chord Selector + Slash Bass */}
        {kind === 'chord' && (
          <div className="p-3.5 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] space-y-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#566246]">
              Calitate Acord
            </span>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              {CHORD_TYPES.map((c) => (
                <button
                  key={c.id || 'major'}
                  type="button"
                  onClick={() => setChordType(c.id)}
                  className={cn(
                    'min-h-[40px] px-2 rounded-xl font-mono text-xs font-bold transition-all',
                    chordType === c.id
                      ? 'bg-[#2E8FA8] text-white shadow-xs'
                      : 'bg-white border border-[#D8DAD3] text-[#2F312E] hover:border-[#76BED0]'
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Slash Bass Picker */}
            <div className="pt-2 border-t border-[#D8DAD3]/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#747A74]">
                  Bas alternativ (Slash Chord, ex: {root}
                  {chordType}/B)
                </span>
                {slashBass && (
                  <button
                    type="button"
                    onClick={() => setSlashBass('')}
                    className="text-[10px] font-bold text-[#E85A3C] hover:underline"
                  >
                    Fără bas
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {ROOT_NOTES.map((b) => (
                  <button
                    key={`bass-${b.value}`}
                    type="button"
                    onClick={() => setSlashBass(slashBass === b.value ? '' : b.value)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-bold transition-all',
                      slashBass === b.value
                        ? 'bg-[#F7CB15] text-[#2F312E]'
                        : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#F7CB15]'
                    )}
                  >
                    /{b.value}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Playback Mode + Tempo / Volume / Instrument */}
        <div className="p-3.5 rounded-2xl bg-[#F4F3EE] border border-[#D8DAD3] space-y-3.5">
          {kind !== 'note' && (
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#566246]">
                Mod de Redare
              </span>
              <div className="flex flex-wrap gap-1.5">
                {playbackOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPlaybackMode(opt.id)}
                    className={cn(
                      'flex-1 min-h-[38px] px-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap',
                      playbackMode === opt.id
                        ? 'bg-[#2F312E] text-[#FAF9F6]'
                        : 'bg-white border border-[#D8DAD3] text-[#4A4A48] hover:border-[#2F312E]'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Instrument */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#566246]">
              Instrument
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {INSTRUMENT_PRESETS.map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => {
                    setInstrument(inst.id)
                    soundEngine.setInstrument(inst.id)
                  }}
                  className={cn(
                    'p-2 rounded-xl border text-left transition-all',
                    instrument === inst.id
                      ? 'bg-white border-[#E85A3C] ring-1 ring-[#E85A3C]/25'
                      : 'bg-white/60 border-[#D8DAD3] hover:bg-white'
                  )}
                >
                  <p className="text-xs font-bold text-[#2F312E]">{inst.label}</p>
                  <p className="text-[10px] text-[#878E88]">{inst.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Tempo & Volume Sliders */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-[#4A4A48]">
                <span>Tempo</span>
                <span className="font-mono text-[#2E8FA8]">{bpm} BPM</span>
              </div>
              <input
                type="range"
                min={50}
                max={200}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-full accent-[#2E8FA8] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-[#4A4A48]">
                <span>Volum</span>
                <span className="font-mono text-[#566246]">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100
                  setVolume(v)
                  soundEngine.setVolume(v)
                }}
                className="w-full accent-[#566246] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Big Touch-Friendly Play / Stop Footer */}
      <div className="p-4 border-t border-[#D8DAD3] bg-[#F4F3EE]/95 flex items-center gap-3">
        <button
          type="button"
          onClick={handlePlay}
          disabled={!currentResolved.valid}
          className={cn(
            'flex-1 min-h-[50px] rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-glow-accent',
            isPlaying
              ? 'bg-[#2F312E] hover:bg-[#4A4A48] text-[#FAF9F6]'
              : 'bg-gradient-to-r from-[#F55D3E] to-[#E24B2C] hover:from-[#F76A4E] hover:to-[#E85A3C] text-white'
          )}
        >
          {isPlaying ? (
            <>
              <Square className="w-4 h-4 fill-current" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Redă {currentResolved.label}</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
