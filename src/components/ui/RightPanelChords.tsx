'use client'

import React, { useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { getDiatonicChords } from '@/lib/chordEngine'
import { cn } from '@/lib/utils'
import { Plus, Minus, ChevronRight } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
function CollapsibleSection({ title, children, defaultOpen = false }: { title: string, children: React.ReactNode, defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="border-b border-sidebar-border last:border-0">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between py-3 text-left group outline-none"
      >
        <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider group-hover:text-foreground transition-colors">{title}</span>
        <ChevronRight className={cn("w-4 h-4 text-muted-foreground transition-transform duration-300", isOpen && "rotate-90")} />
      </button>
      <div 
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          isOpen ? "grid-rows-[1fr] opacity-100 pb-4" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden space-y-4">
          {children}
        </div>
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSave()
    if (e.key === 'Escape') setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div className="col-span-full mb-1">
        <input 
          autoFocus
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleSave}
          placeholder="Scrie și apasă Enter..."
          className="w-full bg-background border border-sidebar-border text-sm text-foreground rounded-md px-2 py-1.5 focus:border-brand-accent outline-none shadow-sm"
        />
      </div>
    )
  }

  return (
    <div 
      onClick={() => setIsEditing(true)}
      className="bg-background border border-dashed border-sidebar-border rounded-md px-3 py-1.5 flex items-center justify-center text-muted-foreground hover:bg-sidebar-border hover:text-foreground cursor-pointer transition-colors shadow-sm"
      title="Adaugă manual"
    >
      <Plus className="w-4 h-4 opacity-70" />
    </div>
  )
}

function ChordsPresetDialog() {
  const [text, setText] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  
  const handleAdd = () => {
    if (!text.trim()) return
    
    // Parse the text into an array of chords
    const chords = text.split(/[\s,]+/).filter(c => c.trim().length > 0)
    
    if (chords.length === 0) return
    
    // Switch to placing mode so the user can click where to drop them
    useCanvasStore.getState().setPlacingChords(chords)
    
    setText('')
    setIsOpen(false)
  }
  
  return (
    <div className="mb-4">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger>
          <button className="w-full bg-background border border-sidebar-border text-foreground text-[11px] uppercase tracking-widest font-bold py-3 rounded-lg hover:border-brand-accent hover:text-brand-accent transition-all shadow-sm flex items-center justify-center gap-2 outline-none group">
            <Plus className="w-4 h-4 text-muted-foreground group-hover:text-brand-accent transition-colors" />
            Chords Preset
          </button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px] bg-[#1a1b1e] text-white border border-[#2c2d33] shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-white">Chords Preset</DialogTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Scrieți acordurile despărțite de spațiu sau virgulă. Apăsați adaugă, apoi dați click pe tablă unde doriți să le plasați.
            </p>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-32 p-4 bg-[#111113] rounded-xl border-2 border-[#2a2b2f] text-white outline-none focus:border-brand-accent resize-none font-bold text-xl tracking-wider placeholder:text-muted-foreground/50 transition-colors shadow-inner"
              placeholder="Ex: Am F C G..."
            />
          </div>
          <DialogFooter className="bg-transparent border-t border-[#2c2d33] sm:justify-end gap-2 pt-4">
            <DialogClose>
              <Button variant="ghost" className="text-xs text-muted-foreground hover:text-white hover:bg-[#2c2d33]">Anulare</Button>
            </DialogClose>
            <Button onClick={handleAdd} className="bg-brand-accent text-white hover:bg-brand-accent/90 text-xs">
              Spre Tablă
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function RightPanelChords() {
  const { currentSongId } = useWorkspaceStore()
  const { songs, updateSong, customDraggables = {} } = useLibraryStore()
  const currentSong = songs.find(s => s.id === currentSongId)

  const display_format = currentSong?.display_format || 'letters'
  const originalKey = currentSong?.original_key || 'C'
  const transpose_steps = currentSong?.transpose_steps || 0

  const handleFormatChange = (fmt: 'letters' | 'nashville' | 'solfege') => {
    if (currentSongId) {
      updateSong(currentSongId, { display_format: fmt })
    }
  }

  const handleKeyChange = (key: string) => {
    if (currentSongId) {
      updateSong(currentSongId, { original_key: key, transpose_steps: 0 })
    }
  }

  const handleTranspose = (steps: number) => {
    if (currentSongId) {
      updateSong(currentSongId, { transpose_steps: steps })
    }
  }

  const keys = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'Am', 'Bm', 'Cm', 'Dm', 'Em', 'Fm', 'Gm']
  const diatonicChords = [...getDiatonicChords(originalKey), ...(customDraggables['diatonic'] || [])]
  const rootLetters = [...['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'], ...(customDraggables['rootLetters'] || [])]
  const rootNashville = [...['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'], ...(customDraggables['rootNashville'] || [])]
  const modifiers = [...['m', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', '6', '9', 'm9', '11'], ...(customDraggables['modifiers'] || [])]
  
  const cuesStruct = [...['Intro', 'Verse 1', 'Verse 2', 'Verse 3', 'Pre-Chorus', 'Chorus', 'Bridge', 'Tag', 'Turnaround', 'Solo', 'Instrumental', 'Vamp', 'Outro', 'Ending on 1'], ...(customDraggables['cuesStruct'] || [])]
  const cuesDyn = [...['Build', 'Drop', 'Swell', 'Diamonds', 'Big', 'Soft'], ...(customDraggables['cuesDyn'] || [])]
  const cuesRhythm = [...['Hold', 'To the top', 'Repeat', 'Stops', 'Hits', 'Ritardando', 'A tempo', 'Click', '1, 2, 3, 4'], ...(customDraggables['cuesRhythm'] || [])]
  const cuesVocal = [...['A Cappella', 'Ad-lib', 'Antistrophe', 'B-Section', 'Break', 'Bridge', 'C-Section', 'Call', 'Chant', 'Chorus', 'Climb', 'Coda', 'Counter-melody', 'Descant', 'Ending', 'Epode', 'Hook', 'Intro', 'Middle Eight', 'Outro', 'Post-Chorus', 'Pre-Chorus', 'Pre-Verse', 'Rap', 'Refrain', 'Response', 'Spoken Word', 'Stanza', 'Strophe', 'Tag', 'Vamp', 'Verse'], ...(customDraggables['cuesVocal'] || [])]

  const handleDragStart = (e: React.DragEvent, chordString: string) => {
    e.dataTransfer.setData('text/plain', chordString)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div className="flex flex-col -mx-5 px-5">
      <CollapsibleSection title="Setări Globale" defaultOpen={true}>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Tonalitate Originală</label>
            <select 
              value={originalKey}
              onChange={(e) => handleKeyChange(e.target.value)}
              className="w-full bg-background border border-sidebar-border text-sm text-foreground rounded-md px-2 py-1.5 focus:border-brand-accent outline-none"
            >
              {keys.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Transpunere</label>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => handleTranspose(transpose_steps - 1)}
                className="bg-background border border-sidebar-border p-1.5 rounded-md hover:bg-sidebar-border text-foreground opacity-80 hover:opacity-100 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="flex-1 text-center font-medium text-sm text-foreground">
                {transpose_steps > 0 ? `+${transpose_steps}` : transpose_steps}
              </div>
              <button 
                onClick={() => handleTranspose(transpose_steps + 1)}
                className="bg-background border border-sidebar-border p-1.5 rounded-md hover:bg-sidebar-border text-foreground opacity-80 hover:opacity-100 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Afișaj Canvas</label>
            <div className="flex bg-sidebar rounded-lg border border-sidebar-border p-1 gap-1">
              <button 
                onClick={() => handleFormatChange('letters')}
                className={cn("flex-1 py-1.5 text-[10px] font-semibold rounded-md shadow-sm transition-colors", display_format === 'letters' ? "bg-slate-200 text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                Litere
              </button>
              <button 
                onClick={() => handleFormatChange('nashville')}
                className={cn("flex-1 py-1.5 text-[10px] font-semibold rounded-md transition-colors", display_format === 'nashville' ? "bg-slate-200 text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                Nashville
              </button>
              <button 
                onClick={() => handleFormatChange('solfege')}
                className={cn("flex-1 py-1.5 text-[10px] font-semibold rounded-md transition-colors", display_format === 'solfege' ? "bg-slate-200 text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                Solfegiu
              </button>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <ChordsPresetDialog />

      <CollapsibleSection title="Paletă Inteligentă">
        <p className="text-[10px] text-muted-foreground -mt-2 mb-2">Trage un acord (Drag) și lasă-l pe canvas deasupra unui vers.</p>
        <div className="grid grid-cols-3 gap-2">
          {diatonicChords.map((chord, i) => (
            <div 
              key={`diatonic-${chord}-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, chord)}
              className="bg-background border border-sidebar-border rounded-md py-3 flex items-center justify-center font-bold text-brand-accent cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-brand-accent transition-colors shadow-sm"
            >
              {chord}
            </div>
          ))}
          <AddDraggableButton category="diatonic" />
        </div>
      </CollapsibleSection>

      {/* SECȚIUNEA NOUĂ PENTRU STRUCTURA PIESEI */}
      {currentSong?.structure && currentSong.structure.length > 0 && (
        <CollapsibleSection title="Structura Piesei Curente" defaultOpen={true}>
          <p className="text-[10px] text-muted-foreground -mt-2 mb-2">Trage părțile definite în setări pentru a le adăuga pe tablă.</p>
          <div className="flex flex-col gap-2">
            {currentSong.structure.map((sec, i) => (
              <div 
                key={`struct-sec-${sec.id || i}`}
                draggable
                onDragStart={(e) => handleDragStart(e, `[${sec.name}]\n${sec.progression || ''}`)}
                className="bg-background border border-sidebar-border rounded-md px-3 py-2 flex flex-col justify-center cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-brand-accent transition-colors shadow-sm text-sm"
              >
                <span className="font-bold text-brand-accent">{sec.name}</span>
                {sec.progression && <span className="font-mono text-xs text-muted-foreground">{sec.progression}</span>}
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection title="Note de Bază (Litere)">
        <div className="grid grid-cols-4 gap-2">
          {rootLetters.map((note, i) => (
            <div 
              key={`root-${note}-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, note)}
              className="bg-background border border-sidebar-border rounded-md py-2 flex items-center justify-center font-bold text-brand-success cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-emerald-500 transition-colors shadow-sm text-sm"
            >
              {note}
            </div>
          ))}
          <AddDraggableButton category="rootLetters" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Note de Bază (Nashville)">
        <div className="grid grid-cols-4 gap-2">
          {rootNashville.map((note, i) => (
            <div 
              key={`nash-${note}-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, note)}
              className="bg-background border border-sidebar-border rounded-md py-2 flex items-center justify-center font-bold text-brand-warning cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-orange-500 transition-colors shadow-sm text-sm"
            >
              {note}
            </div>
          ))}
          <AddDraggableButton category="rootNashville" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Modificatori / Extensii">
        <div className="grid grid-cols-4 gap-2">
          {modifiers.map((mod, i) => (
            <div 
              key={`${mod}-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, mod)}
              className="bg-background border border-sidebar-border rounded-md py-2 flex items-center justify-center font-bold text-indigo-400 cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-indigo-500 transition-colors shadow-sm text-sm"
            >
              {mod}
            </div>
          ))}
          <AddDraggableButton category="modifiers" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Cues: Structură">
        <div className="flex flex-wrap gap-2">
          {cuesStruct.map((cue, i) => (
            <div 
              key={`cue-struct-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, cue)}
              className="bg-background border border-sidebar-border rounded-md px-3 py-1.5 flex items-center justify-center font-bold text-slate-700 cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-slate-500 transition-colors shadow-sm text-xs"
            >
              {cue}
            </div>
          ))}
          <AddDraggableButton category="cuesStruct" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Cues: Dinamică">
        <div className="flex flex-wrap gap-2">
          {cuesDyn.map((cue, i) => (
            <div 
              key={`cue-dyn-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, cue)}
              className="bg-background border border-sidebar-border rounded-md px-3 py-1.5 flex items-center justify-center font-bold text-slate-700 cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-slate-500 transition-colors shadow-sm text-xs"
            >
              {cue}
            </div>
          ))}
          <AddDraggableButton category="cuesDyn" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Cues: Ritm & Articulații">
        <div className="flex flex-wrap gap-2">
          {cuesRhythm.map((cue, i) => (
            <div 
              key={`cue-rhythm-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, cue)}
              className="bg-background border border-sidebar-border rounded-md px-3 py-1.5 flex items-center justify-center font-bold text-slate-700 cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-slate-500 transition-colors shadow-sm text-xs"
            >
              {cue}
            </div>
          ))}
          <AddDraggableButton category="cuesRhythm" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Cues: Organizare Vocală">
        <div className="flex flex-wrap gap-2">
          {cuesVocal.map((cue, i) => (
            <div 
              key={`cue-vocal-${i}`}
              draggable
              onDragStart={(e) => handleDragStart(e, cue)}
              className="bg-background border border-sidebar-border rounded-md px-3 py-1.5 flex items-center justify-center font-bold text-slate-700 cursor-grab active:cursor-grabbing hover:bg-sidebar-border hover:border-slate-500 transition-colors shadow-sm text-xs"
            >
              {cue}
            </div>
          ))}
          <AddDraggableButton category="cuesVocal" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Culoare Acorduri">
        <div className="flex gap-2.5">
          {['#60a5fa', '#34d399', '#f87171', '#fbbf24', '#e879f9', '#FEF08A'].map(color => (
            <button
              key={color}
              onClick={() => {
                useCanvasStore.getState().selectedLayerIds.forEach(id => {
                  const layers = useCanvasStore.getState().layers
                  const layer = layers.find(l => l.id === id)
                  if (layer && layer.type === 'CHORD') {
                    useCanvasStore.getState().updateLayer(id, { content: { ...layer.content, fill: color } })
                  }
                })
              }}
              className="w-6 h-6 rounded-full border-2 border-transparent hover:scale-110 transition-transform shadow-md"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </CollapsibleSection>
    </div>
  )
}
