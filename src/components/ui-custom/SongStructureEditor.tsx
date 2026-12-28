'use client'

import React, { useState } from 'react'
import { Song, SongSection } from '@/types/database'
import { useLibraryStore } from '@/store/useLibraryStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, GripVertical, Trash2 } from 'lucide-react'

interface SongStructureEditorProps {
  songId: string
}

export function SongStructureEditor({ songId }: SongStructureEditorProps) {
  const { songs, updateSong } = useLibraryStore()
  const song = songs.find(s => s.id === songId)
  
  const [newSectionName, setNewSectionName] = useState('')
  
  if (!song) return null

  const structure: SongSection[] = song.structure || []

  const handleAddSection = () => {
    if (!newSectionName.trim()) return
    
    const newSection: SongSection = {
      id: Math.random().toString(36).substring(2, 9),
      name: newSectionName.trim(),
      progression: '',
      lyrics: ''
    }
    
    updateSong(songId, { structure: [...structure, newSection] })
    setNewSectionName('')
  }

  const handleUpdateProgression = (id: string, progression: string) => {
    const updatedStructure = structure.map(sec => 
      sec.id === id ? { ...sec, progression } : sec
    )
    updateSong(songId, { structure: updatedStructure })
  }

  const handleRemoveSection = (id: string) => {
    const updatedStructure = structure.filter(sec => sec.id !== id)
    updateSong(songId, { structure: updatedStructure })
  }

  // Predefinite presets options (demo)
  const applyPreset = (presetName: string) => {
    let sections: SongSection[] = []
    const generateId = () => Math.random().toString(36).substring(2, 9)
    
    if (presetName === 'Standard Pop') {
      const names = ['Vers 1', 'Pre-Chorus', 'Chorus', 'Vers 2', 'Pre-Chorus', 'Chorus', 'Bridge', 'Chorus']
      sections = names.map(n => ({ id: generateId(), name: n, progression: '', lyrics: '' }))
    } else if (presetName === 'Worship Standard') {
      const names = ['Vers 1', 'Vers 2', 'Chorus', 'Vers 3', 'Chorus', 'Bridge', 'Bridge', 'Chorus']
      sections = names.map(n => ({ id: generateId(), name: n, progression: '', lyrics: '' }))
    }
    
    updateSong(songId, { structure: sections })
  }

  return (
    <div className="space-y-4 mt-6 border-t pt-4">
      <div className="flex items-center justify-between">
        <Label className="text-base font-semibold">Structură Piesă (Rapidă)</Label>
        <div className="space-x-2">
          <Button variant="outline" size="sm" onClick={() => applyPreset('Standard Pop')}>Preset: Pop</Button>
          <Button variant="outline" size="sm" onClick={() => applyPreset('Worship Standard')}>Preset: Worship</Button>
        </div>
      </div>

      <div className="space-y-2">
        {structure.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Nicio structură definită. Adaugă o secțiune mai jos sau folosește un preset.</p>
        ) : (
          structure.map((section, index) => (
            <div key={section.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-md border border-gray-100 group">
              <GripVertical className="w-4 h-4 text-gray-400 cursor-grab" />
              <div className="w-24 font-medium text-sm truncate" title={section.name}>
                {section.name}
              </div>
              <Input 
                placeholder="Progresie (ex: 1 4 6 5 sau C G Am F)" 
                value={section.progression || ''} 
                onChange={(e) => handleUpdateProgression(section.id, e.target.value)}
                className="flex-1 h-8 text-sm font-mono"
              />
              <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-within:opacity-100 transition-opacity" onClick={() => handleRemoveSection(section.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <Input 
          placeholder="Nume secțiune (ex: Vers 1)" 
          value={newSectionName}
          onChange={(e) => setNewSectionName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddSection()}
          className="h-9"
        />
        <Button onClick={handleAddSection} size="sm" className="h-9">
          <Plus className="w-4 h-4 mr-1" /> Adaugă
        </Button>
      </div>
      
      <p className="text-xs text-gray-400">
        Aceste secțiuni vor fi afișate în panoul lateral din dreapta și le vei putea trage (drag & drop) direct pe tablă.
      </p>
    </div>
  )
}
