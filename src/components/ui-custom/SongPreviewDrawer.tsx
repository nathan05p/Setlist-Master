'use client'

import React from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { X, LayoutTemplate, Save } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SongPreviewDrawer() {
  const { currentSongId, isSongPreviewOpen, setSongPreviewOpen, currentSetlistId } = useWorkspaceStore()
  const { songs, updateSong } = useLibraryStore()
  const setPlacingLyrics = useCanvasStore(state => state.setPlacingLyrics)

  const song = songs.find(s => s.id === currentSongId)

  if (!isSongPreviewOpen || !song) return null

  const handleLyricsChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    updateSong(song.id, { lyrics: e.target.value })
  }

  const handleAddToBoard = () => {
    if (!currentSetlistId) {
      alert("Selectează întâi un Program (Setlist) din stânga pentru a avea o tablă pe care să adaugi!")
      return
    }

    setPlacingLyrics({
      text: song.lyrics || 'Versuri goale',
      songId: song.id,
      title: song.title
    })
    setSongPreviewOpen(false)
  }

  return (
    <div className={cn(
      "absolute top-0 left-0 h-full w-[400px] bg-background border-r border-sidebar-border shadow-2xl z-40 flex flex-col transition-transform duration-300",
      isSongPreviewOpen ? "translate-x-0" : "-translate-x-full"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
        <div>
          <h2 className="text-lg font-bold text-foreground">{song.title}</h2>
          <p className="text-xs text-muted-foreground">Preview & Editare Rapidă</p>
        </div>
        <button 
          onClick={() => setSongPreviewOpen(false)}
          className="p-2 hover:bg-sidebar-border rounded-md text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden flex flex-col p-4 gap-4">
        <textarea
          className="flex-1 w-full bg-sidebar border border-sidebar-border rounded-md p-4 text-foreground opacity-90 text-sm font-mono resize-none focus:outline-none focus:border-blue-500/50"
          value={song.lyrics || ''}
          onChange={handleLyricsChange}
          placeholder="Adaugă versurile aici..."
        />

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Save className="w-3.5 h-3.5" />
          Se salvează automat
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t border-sidebar-border bg-sidebar/50">
        <button
          onClick={handleAddToBoard}
          className="w-full flex items-center justify-center gap-2 bg-brand-accent hover:bg-blue-600 text-white font-medium py-2.5 px-4 rounded-md transition-colors"
        >
          <LayoutTemplate className="w-4 h-4" />
          Adaugă pe Tablă (Drag)
        </button>
        {!currentSetlistId && (
          <p className="text-xs text-red-400 text-center mt-2">
            * Selectează un Setlist pentru a activa tabla.
          </p>
        )}
      </div>
    </div>
  )
}
