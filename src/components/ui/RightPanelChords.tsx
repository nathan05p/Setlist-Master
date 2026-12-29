'use client'

import React, { useState } from 'react'
import { selectActiveBoardId, useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { chooseKey, transposeTo } from '@/data/songKey'
import { chordLabel, KEY_CHOICES, keysFrom } from '@/domain/key'
import { useBoardProgram } from '@/hooks/use-board-program'
import { AskKeyDialog, type AskKey } from '@/components/canvas/AskKeyDialog'
import { chartSections } from '@/domain/chart'
import { getDiatonicChords, transposeKeyName } from '@/lib/chordEngine'
import { cn } from '@/lib/utils'
import {
  Plus,
  Minus,
  ChevronRight,
  Sparkles,
  Music,
  Hash,
  Sliders,
  Flag,
  Zap,
  Drum,
  Mic2,
  Palette,
  RotateCcw,
  Layers,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

function CollapsibleSection({
  title,
  icon,
  iconColor,
  children,
  defaultOpen = false,
}: {
  title: string
  icon?: React.ReactNode
  iconColor?: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="border-b border-[#DFDDD5]/80 last:border-0">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between py-2.5 text-left group outline-none rounded-xl hover:bg-[#FAF9F6]/70 px-1.5 -mx-1.5 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className={cn('w-5 h-5 rounded-lg flex items-center justify-center flex-shrink-0', iconColor)}>
              {icon}
            </span>
          )}
          <span className="text-[12px] text-[#5C5A54] font-extrabold uppercase tracking-wider group-hover:text-[#1A1A18] transition-colors truncate">
            {title}
          </span>
        </div>
        <ChevronRight
          className={cn(
            'w-3.5 h-3.5 text-[#6C6961] transition-transform duration-200 flex-shrink-0',
            isOpen && 'rotate-90 text-[#1F1F1D]'
          )}
        />
      </button>
      <div
        className={cn(
          'grid transition-all duration-250 ease-out',
          isOpen ? 'grid-rows-[1fr] opacity-100 pb-3.5 pt-1' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden space-y-3">{children}</div>
      </div>
    </div>
  )
}

function AddDraggableButton({ category }: { category: string }) {
  const { addCustomDraggable } = useLibraryStore()
  const [isEditing, setIsEditing] = useState(false)
  const [value, setValue] = useState('')

  const handleSave = () => {
    if (value.trim()) {
      addCustomDraggable(category, value.trim())
      setValue('')
    }
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="col-span-full w-full">
        <input
                aria-label="Editează valoarea"
          autoFocus
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave()
            if (e.key === 'Escape') setIsEditing(false)
          }}
          onBlur={handleSave}
          placeholder="Scrie și apasă Enter..."
          className="w-full bg-white border border-[#1F1F1D] text-xs font-semibold text-[#1A1A18] rounded-xl px-2.5 py-1.5 outline-none ring-2 ring-[#1F1F1D]/10"
        />
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="bg-[#FAF9F6] border border-dashed border-[#C5C2B8] rounded-xl px-2.5 py-1.5 flex items-center justify-center text-[#6C6961] hover:border-[#1F1F1D] hover:text-[#1F1F1D] hover:bg-[#F3F1EB] cursor-pointer transition-all"
      title="Adaugă element personalizat"
    >
      <Plus className="w-3.5 h-3.5" />
    </button>
  )
}

const PRESET_EXAMPLES = [
  { label: 'Worship (G)', chords: 'G D/F# Em7 Cadd9' },
  { label: 'Pop (C)', chords: 'C G Am F' },
  { label: 'Minor (Am)', chords: 'Am F C G' },
]

function ChordsPresetDialog({ activeBoardId }: { activeBoardId: string }) {
  const [text, setText] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const { stagePosition, stageScale, setPlacingChords, setCurrentTool } = useCanvasStore()
  const { addChords } = useBoardProgram()

  const parseList = () => text.split(/[\s,]+/).filter((c) => c.trim().length > 0)

  const handlePlaceWithClick = () => {
    const chords = parseList()
    if (chords.length === 0) return
    setPlacingChords(chords)
    setText('')
    setIsOpen(false)
  }

  const handleAddInstantly = () => {
    const chords = parseList()
    if (chords.length === 0) return
    const startX = -stagePosition.x / stageScale + 140
    const startY = -stagePosition.y / stageScale + 140
    const groupId = Math.random().toString(36).substring(2, 9)
    addChords(
      chords.map((chord, index) => ({
        id: `${Date.now()}-${index}`,
        song_id: activeBoardId,
        type: 'CHORD' as const,
        rotation: 0,
        z_index: 20 + index,
        x: startX + index * 82,
        y: startY,
        is_locked: false,
        groupId,
        content: {
          chord,
          fontSize: 22,
          fill: '#354659',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
      }))
    )
    setCurrentTool('pointer')
    setText('')
    setIsOpen(false)
  }

  return (
    <div className="my-3">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="w-full bg-[#FAF9F6] border border-[#DFDDD5] hover:border-[#1F1F1D] text-[#1A1A18] text-xs font-bold py-2.5 px-3.5 rounded-2xl transition-all shadow-xs hover:shadow-sm flex items-center justify-center gap-2 outline-none group active:scale-[0.98]"
            />
          }
        >
          <span className="w-5 h-5 rounded-lg bg-[#ECE9E2] text-[#1F1F1D] group-hover:bg-[#1F1F1D] group-hover:text-white flex items-center justify-center transition-colors">
            <Plus className="w-3.5 h-3.5" />
          </span>
          <span>Chords Preset</span>
        </DialogTrigger>

        <DialogContent className="max-w-md p-6 rounded-[28px] bg-[#FAF9F6] border border-[#DFDDD5] shadow-apple-card">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold text-[#1A1A18] flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#ECE9E2] text-[#1F1F1D] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              Progresie Rapidă de Acorduri
            </DialogTitle>
            <p className="text-xs text-[#6C6961] mt-1">
              Scrie acordurile despărțite prin spațiu sau virgulă. Se grupează automat ca să le muți ușor împreună!
            </p>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex flex-wrap gap-1.5">
              {PRESET_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setText(ex.chords)}
                  className="px-2.5 py-1 rounded-xl bg-[#ECE9E2] hover:bg-[#EFF1F4] hover:text-[#354659] text-[12px] font-bold text-[#4A4944] transition-colors"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            <textarea aria-label="Ex: Am F C G"
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-28 p-4 bg-[#F5F4F0] rounded-2xl border border-[#DFDDD5] text-[#1A1A18] outline-none focus:bg-white focus:border-[#354659] focus:ring-4 focus:ring-[#8BA5BE]/20 resize-none font-mono font-bold text-lg tracking-wide placeholder:text-[#6C6961] transition-all"
              placeholder="Ex: Am F C G..."
            />
          </div>

          <DialogFooter className="mx-0 mb-0 px-0 pb-0 pt-3 bg-transparent border-t border-[#DFDDD5] flex sm:justify-between gap-2">
            <DialogClose render={<Button variant="ghost" className="rounded-xl text-xs font-semibold text-[#6C6961]" />}>
              Anulare
            </DialogClose>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handlePlaceWithClick}
                disabled={parseList().length === 0}
                className="rounded-xl text-xs font-bold border-[#DFDDD5] bg-white"
              >
                Plasează cu click
              </Button>
              <Button
                onClick={handleAddInstantly}
                disabled={parseList().length === 0}
                className="rounded-xl bg-[#1F1F1D] hover:bg-[#32322F] text-[#FAF9F6] text-xs font-bold shadow-sm"
              >
                Adaugă instant
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function RightPanelChords() {
  const { currentSongId } = useWorkspaceStore()
  const { updateSong, customDraggables = {} } = useLibraryStore()
  const {
    boardKey,
    boardTranspose,
    boardDisplayFormat,
    setBoardMusicSettings,
    addLayer,
    stagePosition,
    stageScale,
    layers,
    setCurrentTool,
  } = useCanvasStore()

  const activeBoardId = useWorkspaceStore(selectActiveBoardId)
  const { song: currentSong, currentRow, keyTarget, addChords } = useBoardProgram()
  const [askKey, setAskKey] = useState<AskKey | null>(null)

  const display_format = currentSong?.display_format || boardDisplayFormat || 'letters'
  // A song can have no known key; the tools below still need one to start from
  const knownKey = currentSong ? currentSong.original_key : boardKey
  const originalKey = knownKey || boardKey || 'G'
  const steps = currentRow
    ? currentRow.item.transpose
    : currentSong
      ? currentSong.transpose_steps || 0
      : boardTranspose || 0
  const heardKey = transposeKeyName(originalKey, steps)

  const handleFormatChange = (fmt: 'letters' | 'nashville' | 'solfege') => {
    setBoardMusicSettings({ boardDisplayFormat: fmt })
    if (currentSongId) {
      updateSong(currentSongId, { display_format: fmt })
    }
  }

  /** The key of a song in a program belongs to its row; the library song keeps its original key */
  const handleKeyChange = (key: string) => {
    if (keyTarget) chooseKey(keyTarget, key)
    else setBoardMusicSettings({ boardKey: key, boardTranspose: 0 })
  }

  const handleTranspose = (next: number) => {
    if (!keyTarget) setBoardMusicSettings({ boardTranspose: next })
    else if (knownKey) transposeTo(keyTarget, next)
    else setAskKey({ target: keyTarget, title: currentSong!.title, delta: next - steps })
  }

  const sections = chartSections(currentSong?.chart ?? '').filter((s) => s.name)

  // A major song cannot be moved to a minor key, nor the other way round
  const keys = currentSong && knownKey ? keysFrom(knownKey) : KEY_CHOICES
  const shownKey = currentSong ? knownKey && heardKey : knownKey
  const diatonicChords = [...getDiatonicChords(heardKey), ...(customDraggables['diatonic'] || [])]
  const rootLetters = [...['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'], ...(customDraggables['rootLetters'] || [])]
  const rootNashville = [...['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'], ...(customDraggables['rootNashville'] || [])]
  const modifiers = [...['m', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', '6', '9', 'm9', '11'], ...(customDraggables['modifiers'] || [])]

  const cuesStruct = [...['Intro', 'Verse 1', 'Verse 2', 'Pre-Chorus', 'Chorus', 'Bridge', 'Tag', 'Turnaround', 'Solo', 'Instrumental', 'Vamp', 'Outro'], ...(customDraggables['cuesStruct'] || [])]
  const cuesDyn = [...['Build', 'Drop', 'Swell', 'Diamonds', 'Big', 'Soft', 'Crescendo'], ...(customDraggables['cuesDyn'] || [])]
  const cuesRhythm = [...['Hold', 'To the top', 'Repeat', 'Stops', 'Hits', 'Ritardando', 'A tempo', 'Click', '1, 2, 3, 4'], ...(customDraggables['cuesRhythm'] || [])]
  const cuesVocal = [...['A Cappella', 'Ad-lib', 'Unison', 'Armonii', 'Break', 'Call & Response', 'Descant', 'Hook', 'Vamp'], ...(customDraggables['cuesVocal'] || [])]

  const handleDragStart = (e: React.DragEvent, value: string, kind: 'chord' | 'cue' | 'section' = 'chord') => {
    e.dataTransfer.setData('text/plain', value)
    e.dataTransfer.setData('application/vnd.setlistmaster.kind', kind)
    e.dataTransfer.effectAllowed = 'copy'
  }

  const handleQuickAddItem = (value: string, kind: 'chord' | 'cue' | 'section' = 'chord') => {
    const jitterX = Math.round(Math.random() * 60 - 30)
    const jitterY = Math.round(Math.random() * 50 - 25)
    const cx = -stagePosition.x / stageScale + 220 + jitterX
    const cy = -stagePosition.y / stageScale + 180 + jitterY

    if (kind === 'chord') {
      addChords([{
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        song_id: activeBoardId,
        type: 'CHORD',
        content: {
          chord: value,
          fontSize: 22,
          fill: '#354659',
          fontFamily: 'JetBrains Mono',
          fontStyle: 'bold',
        },
        x: cx,
        y: cy,
        rotation: 0,
        z_index: layers.length + 10,
        is_locked: false,
      }])
    } else {
      addLayer({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        song_id: activeBoardId,
        type: 'TEXT',
        content: {
          text: value,
          fontSize: kind === 'section' ? 16 : 15,
          fill: kind === 'section' ? '#4A5248' : '#1F1F1D',
          fontFamily: 'Plus Jakarta Sans',
          fontStyle: 'bold',
        },
        x: cx,
        y: cy,
        rotation: 0,
        z_index: layers.length + 5,
        is_locked: false,
      })
    }
    setCurrentTool('pointer')
  }

  return (
    <div className="flex flex-col">
      <CollapsibleSection
        title="Setări Globale"
        icon={<Sliders className="w-3 h-3" />}
        iconColor="bg-[#E2DFD7] text-[#1F1F1D]"
        defaultOpen={true}
      >
        <div className="space-y-3.5 bg-[#FAF9F6] rounded-2xl p-3 border border-[#DFDDD5]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="song-key"
                className="text-[11px] text-[#6C6961] font-bold uppercase tracking-wider"
              >
                {currentRow ? 'Tonalitatea în program' : 'Tonalitatea'}
              </label>
              {steps !== 0 && knownKey && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#EFF1F4] text-[#354659] font-mono text-[11px] font-bold">
                  {originalKey} → {heardKey}
                </span>
              )}
            </div>
            <select
              id="song-key"
              value={shownKey}
              onChange={(e) => handleKeyChange(e.target.value)}
              className="w-full bg-[#F5F4F0] border border-[#DFDDD5] text-xs font-bold font-mono text-[#1A1A18] rounded-xl px-3 py-2 focus:border-[#354659] focus:bg-white outline-none transition-colors cursor-pointer"
            >
              {!knownKey && <option value="">Alege tonalitatea</option>}
              {shownKey && !keys.includes(shownKey) && <option value={shownKey}>Gama {shownKey}</option>}
              {keys.map((k) => (
                <option key={k} value={k}>
                  Gama {k}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-[#6C6961] font-bold uppercase tracking-wider">
                Transpunere (Semitonuri)
              </label>
              {steps !== 0 && knownKey && (
                <button
                  type="button"
                  onClick={() => handleTranspose(0)}
                  className="flex items-center gap-1 text-[11px] font-bold text-[#6C6961] hover:text-[#A33E2F] transition-colors"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                aria-label="Coboară cu un semiton"
                type="button"
                onClick={() => handleTranspose(steps - 1)}
                className="bg-[#F5F4F0] border border-[#DFDDD5] p-2 rounded-xl hover:bg-[#EFF1F4] hover:border-[#8BA5BE] hover:text-[#354659] text-[#1A1A18] transition-all active:scale-95"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1 text-center font-mono font-extrabold text-sm text-[#1A1A18] py-1.5 bg-[#F5F4F0] rounded-xl border border-[#DFDDD5]/80">
                {steps > 0 ? `+${steps}` : steps}
              </div>
              <button
                aria-label="Urcă cu un semiton"
                type="button"
                onClick={() => handleTranspose(steps + 1)}
                className="bg-[#F5F4F0] border border-[#DFDDD5] p-2 rounded-xl hover:bg-[#EFF1F4] hover:border-[#8BA5BE] hover:text-[#354659] text-[#1A1A18] transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] text-[#6C6961] font-bold uppercase tracking-wider">
              Afișaj Canvas
            </label>
            <div className="grid grid-cols-3 bg-[#ECE9E2] rounded-xl border border-[#DFDDD5] p-0.5 gap-0.5">
              {(
                [
                  { id: 'letters', label: 'Litere' },
                  { id: 'nashville', label: 'Nashville' },
                  { id: 'solfege', label: 'Solfegiu' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => handleFormatChange(fmt.id)}
                  className={cn(
                    'py-1.5 text-[11px] font-bold rounded-lg transition-all',
                    display_format === fmt.id
                      ? 'bg-[#FAF9F6] text-[#354659] shadow-xs'
                      : 'text-[#6C6961] hover:text-[#1A1A18]'
                  )}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <AskKeyDialog ask={askKey} onClose={() => setAskKey(null)} />
      <ChordsPresetDialog activeBoardId={activeBoardId} />

      <CollapsibleSection
        title={shownKey ? `Paletă Inteligentă (${heardKey})` : 'Paletă Inteligentă'}
        icon={<Sparkles className="w-3 h-3" />}
        iconColor="bg-[#EFF1F4] text-[#354659]"
        defaultOpen={true}
      >
        <p className="text-[11px] text-[#6C6961] leading-snug">
          Click pentru adăugare rapidă sau trage direct pe tablă.
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {diatonicChords.map((chord, i) => (
            <button
              key={`diatonic-${chord}-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(chord, 'chord')}
              onDragStart={(e) => handleDragStart(e, chord, 'chord')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl py-2.5 flex items-center justify-center font-mono font-bold text-xs text-[#354659] cursor-grab active:cursor-grabbing hover:bg-[#354659] hover:text-white hover:border-[#354659] hover:-translate-y-0.5 transition-all shadow-xs"
            >
              {chord}
            </button>
          ))}
          <AddDraggableButton category="diatonic" />
        </div>
      </CollapsibleSection>

      {sections.length > 0 && (
        <CollapsibleSection
          title="Structura Piesei Curente"
          icon={<Layers className="w-3 h-3" />}
          iconColor="bg-[#E3E7E2] text-[#4A4944]"
          defaultOpen={true}
        >
          <div className="flex flex-col gap-1.5">
            {sections.map((sec, i) => {
              const progression = sec.chords
                .map((chord) => chordLabel(chord, originalKey, steps, display_format))
                .join('  ')
              const payload = `[${sec.name}]${progression ? `\n${progression}` : ''}`
              return (
                <button
                  key={`struct-sec-${i}`}
                  type="button"
                  draggable
                  onClick={() => handleQuickAddItem(payload, 'section')}
                  onDragStart={(e) => handleDragStart(e, payload, 'section')}
                  className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl px-3 py-2 flex flex-col items-start text-left cursor-grab active:cursor-grabbing hover:border-[#3E463D] hover:bg-[#EDF0EC] transition-all shadow-xs"
                >
                  <span className="font-bold text-xs text-[#4A4944]">{sec.name}</span>
                  {progression && (
                    <span className="font-mono text-[12px] text-[#6C6961] mt-0.5">
                      {progression}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title="Note de Bază (Litere)"
        icon={<Music className="w-3 h-3" />}
        iconColor="bg-[#E3E7E2] text-[#4A4944]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {rootLetters.map((note, i) => (
            <button
              key={`root-${note}-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(note, 'chord')}
              onDragStart={(e) => handleDragStart(e, note, 'chord')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl py-1.5 font-mono font-bold text-[#4A4944] hover:bg-[#3E463D] hover:text-[#F2F1EC] hover:border-[#3E463D] transition-all shadow-xs text-xs cursor-grab"
            >
              {note}
            </button>
          ))}
          <AddDraggableButton category="rootLetters" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Note de Bază (Nashville)"
        icon={<Hash className="w-3 h-3" />}
        iconColor="bg-[#F4EFDE] text-[#6E5A28]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {rootNashville.map((note, i) => (
            <button
              key={`nash-${note}-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(note, 'chord')}
              onDragStart={(e) => handleDragStart(e, note, 'chord')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl py-1.5 font-mono font-bold text-[#6E5A28] hover:bg-[#D9CCA8] hover:text-[#1A1A18] hover:border-[#D9CCA8] transition-all shadow-xs text-xs cursor-grab"
            >
              {note}
            </button>
          ))}
          <AddDraggableButton category="rootNashville" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Modificatori / Extensii"
        icon={<Plus className="w-3 h-3" />}
        iconColor="bg-[#EFF1F4] text-[#354659]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {modifiers.map((mod, i) => (
            <button
              key={`${mod}-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(mod, 'chord')}
              onDragStart={(e) => handleDragStart(e, mod, 'chord')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl py-1.5 font-mono font-bold text-[#354659] hover:bg-[#354659] hover:text-white hover:border-[#354659] transition-all shadow-xs text-xs cursor-grab"
            >
              {mod}
            </button>
          ))}
          <AddDraggableButton category="modifiers" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Cues: Structură"
        icon={<Flag className="w-3 h-3" />}
        iconColor="bg-[#E3E7E2] text-[#4A4944]"
      >
        <div className="flex flex-wrap gap-1.5">
          {cuesStruct.map((cue, i) => (
            <button
              key={`cue-struct-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(cue, 'cue')}
              onDragStart={(e) => handleDragStart(e, cue, 'cue')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl px-2.5 py-1 font-bold text-[#1A1A18] hover:bg-[#3E463D] hover:text-[#F2F1EC] hover:border-[#3E463D] transition-all shadow-xs text-[12px] cursor-grab"
            >
              {cue}
            </button>
          ))}
          <AddDraggableButton category="cuesStruct" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Cues: Dinamică"
        icon={<Zap className="w-3 h-3" />}
        iconColor="bg-[#F7E9E5] text-[#A33E2F]"
      >
        <div className="flex flex-wrap gap-1.5">
          {cuesDyn.map((cue, i) => (
            <button
              key={`cue-dyn-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(cue, 'cue')}
              onDragStart={(e) => handleDragStart(e, cue, 'cue')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl px-2.5 py-1 font-bold text-[#1A1A18] hover:bg-[#1F1F1D] hover:text-white hover:border-[#354659] transition-all shadow-xs text-[12px] cursor-grab"
            >
              {cue}
            </button>
          ))}
          <AddDraggableButton category="cuesDyn" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Cues: Ritm & Articulații"
        icon={<Drum className="w-3 h-3" />}
        iconColor="bg-[#F4EFDE] text-[#6E5A28]"
      >
        <div className="flex flex-wrap gap-1.5">
          {cuesRhythm.map((cue, i) => (
            <button
              key={`cue-rhythm-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(cue, 'cue')}
              onDragStart={(e) => handleDragStart(e, cue, 'cue')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl px-2.5 py-1 font-bold text-[#1A1A18] hover:bg-[#D9CCA8] hover:text-[#1A1A18] hover:border-[#D9CCA8] transition-all shadow-xs text-[12px] cursor-grab"
            >
              {cue}
            </button>
          ))}
          <AddDraggableButton category="cuesRhythm" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Cues: Organizare Vocală"
        icon={<Mic2 className="w-3 h-3" />}
        iconColor="bg-[#EFF1F4] text-[#354659]"
      >
        <div className="flex flex-wrap gap-1.5">
          {cuesVocal.map((cue, i) => (
            <button
              key={`cue-vocal-${i}`}
              type="button"
              draggable
              onClick={() => handleQuickAddItem(cue, 'cue')}
              onDragStart={(e) => handleDragStart(e, cue, 'cue')}
              className="bg-[#FAF9F6] border border-[#DFDDD5] rounded-xl px-2.5 py-1 font-bold text-[#1A1A18] hover:bg-[#354659] hover:text-white hover:border-[#354659] transition-all shadow-xs text-[12px] cursor-grab"
            >
              {cue}
            </button>
          ))}
          <AddDraggableButton category="cuesVocal" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Culoare Acorduri"
        icon={<Palette className="w-3 h-3" />}
        iconColor="bg-[#ECE9E2] text-[#4A4944]"
      >
        <div className="flex items-center justify-between gap-2 bg-[#FAF9F6] p-2.5 rounded-2xl border border-[#DFDDD5]">
          {['#354659', '#1F1F1D', '#4A5248', '#8E7334', '#9E473E', '#706E67'].map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => {
                const state = useCanvasStore.getState()
                const targetIds =
                  state.selectedLayerIds.length > 0
                    ? state.selectedLayerIds
                    : state.layers
                        .filter((l) => l.song_id === activeBoardId && l.type === 'CHORD')
                        .map((l) => l.id)
                targetIds.forEach((id) => {
                  const layer = state.layers.find((l) => l.id === id)
                  if (layer && layer.type === 'CHORD') {
                    state.updateLayer(id, { content: { ...layer.content, fill: color } })
                  }
                })
              }}
              className="w-7 h-7 rounded-full border-2 border-white shadow-sm hover:scale-115 transition-transform active:scale-95"
              style={{ backgroundColor: color }}
              title="Aplică culoarea acordurilor selectate (sau tuturor acordurilor de pe tablă)"
            />
          ))}
        </div>
      </CollapsibleSection>
    </div>
  )
}
