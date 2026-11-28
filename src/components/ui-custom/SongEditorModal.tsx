'use client'

import React, { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SongStructureEditor } from './SongStructureEditor'
import { Song } from '@/types/database'
import { UploadCloud, Music } from 'lucide-react'

interface SongEditorModalProps {
  isOpen: boolean
  onClose: () => void
  songId?: string // if provided, we are editing. if undefined, adding.
  targetSetlistId?: string // if adding, where does it go?
}

export function SongEditorModal({ isOpen, onClose, songId, targetSetlistId }: SongEditorModalProps) {
  const { songs, addSong, updateSong } = useLibraryStore()
  
  const [title, setTitle] = useState('')
  const [bpm, setBpm] = useState('')
  const [timeSignature, setTimeSignature] = useState('')
  const [hasTrack, setHasTrack] = useState(false)
  const [key, setKey] = useState('')
  const [theme, setTheme] = useState('')
  const [lyrics, setLyrics] = useState('')

  useEffect(() => {
    if (isOpen) {
      if (songId) {
        const song = songs.find(s => s.id === songId)
        if (song) {
          setTitle(song.title)
          setBpm(song.tempo?.toString() || '')
          setTimeSignature(song.time_signature || '')
          setHasTrack(song.has_track)
          setKey(song.original_key || '')
          setLyrics(song.lyrics || '')
        }
      } else {
        setTitle('')
        setBpm('')
        setTimeSignature('')
        setHasTrack(false)
        setKey('')
        setLyrics('')
      }
    }
  }, [isOpen, songId, songs])

  const handleSave = () => {
    if (!title.trim()) return

    const songData = {
      title: title.trim(),
      tempo: bpm.trim() ? parseInt(bpm.trim(), 10) : null,
      time_signature: timeSignature.trim(),
      has_track: hasTrack,
      original_key: key.trim(),
      lyrics: lyrics.trim(),
      structure: null,
      track_url: null,
      updated_at: new Date().toISOString()
    } as unknown as Partial<Song> // temporarily cast for state

    if (songId) {
      updateSong(songId, songData)
    } else {
      // @ts-ignore
      addSong({ ...songData, created_at: new Date().toISOString(), user_id: 'local' }, targetSetlistId)
    }
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {/* We don't use DialogTrigger here because this modal is controlled from parent */}
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{songId ? 'Editează piesa' : 'Adaugă piesă nouă'}</DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4 max-h-[70vh] overflow-y-auto">
          {/* Left Column: Metadata */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nume piesă *</Label>
              <Input 
                placeholder="ex: Cântă suflet al meu" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)} 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Gamă</Label>
                <Input 
                  placeholder="ex: C" 
                  value={key} 
                  onChange={(e) => setKey(e.target.value)} 
                />
              </div>
              <div className="space-y-2">
                <Label>BPM</Label>
                <Input 
                  placeholder="ex: 72" 
                  value={bpm} 
                  onChange={(e) => setBpm(e.target.value)} 
                  type="number"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Măsură</Label>
                <Input 
                  placeholder="ex: 4/4" 
                  value={timeSignature} 
                  onChange={(e) => setTimeSignature(e.target.value)} 
                />
              </div>
              {/* Removed Theme to match database schema, or can add back if needed */}
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="hasTrack" 
                  checked={hasTrack}
                  onChange={(e) => setHasTrack(e.target.checked)}
                  className="rounded border-gray-300 text-brand-accent focus:ring-brand-accent"
                />
                <Label htmlFor="hasTrack" className="cursor-pointer font-medium">Are Multi-Track?</Label>
              </div>
              
              {hasTrack && (
                <div className="border-2 border-dashed border-gray-200 rounded-lg p-4 flex flex-col items-center justify-center gap-2 bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors cursor-pointer">
                  <UploadCloud className="w-6 h-6 text-gray-400" />
                  <span className="text-sm font-medium">Click pentru a încărca fișierul audio</span>
                  <span className="text-xs">.mp3, .wav, .m4a</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Lyrics / PDF */}
          <div className="space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <Label>Versuri</Label>
              <Button variant="ghost" size="sm" className="h-6 text-xs text-brand-accent font-medium">
                <UploadCloud className="w-3 h-3 mr-1" /> PDF Upload
              </Button>
            </div>
            <textarea 
              className="flex-1 min-h-[250px] w-full p-3 text-sm border rounded-md border-gray-200 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent outline-none transition-all resize-none bg-gray-50/50 font-mono"
              placeholder="Dă Paste la versurile piesei aici...&#10;&#10;[Strofa 1]&#10;Tu ești Domn al creației...&#10;&#10;[Refren]&#10;Te laud..."
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
            />
            <p className="text-xs text-gray-400">Versurile adăugate aici vor putea fi transferate automat pe Whiteboard (Canvas).</p>
            
            {/* Song Structure Editor (apare doar dacă piesa e salvată) */}
            {songId ? (
              <div className="mt-4">
                <SongStructureEditor songId={songId} />
              </div>
            ) : (
              <p className="text-xs text-brand-accent mt-4 bg-blue-50 p-2 rounded">
                Salvează piesa mai întâi pentru a defini structura și progresiile rapide.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="pt-4 border-t">
          <Button variant="outline" onClick={onClose}>Anulează</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>{songId ? 'Salvează Modificări' : 'Adaugă Piesă'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
