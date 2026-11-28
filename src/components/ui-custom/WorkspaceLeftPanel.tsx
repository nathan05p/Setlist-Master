'use client'

import React, { useState } from 'react'
import { Search, Folder, FileMusic, Plus, Edit2, Trash2, LayoutTemplate, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SongEditorModal } from './SongEditorModal'

export function WorkspaceLeftPanel({ isOpen }: { isOpen: boolean }) {
  const [searchQuery, setSearchQuery] = useState('')
  
  const { folders, addSetlistToFolder, removeSongFromSetlist, boards, addBoard, removeBoard } = useLibraryStore()
  const { currentSongId, setCurrentSongId, setCurrentSetlistId, currentSetlistId, setSongPreviewOpen, currentBoardId, setCurrentBoardId } = useWorkspaceStore()
  const generateId = () => Math.random().toString(36).substring(2, 15)

  const [newSetlistName, setNewSetlistName] = useState('')
  const [isAddSetlistOpen, setIsAddSetlistOpen] = useState(false)
  const [targetFolderIdForSetlist, setTargetFolderIdForSetlist] = useState<string | null>(null)

  const [isSongEditorOpen, setIsSongEditorOpen] = useState(false)
  const [targetSetlistForSong, setTargetSetlistForSong] = useState<string | undefined>(undefined)
  const [editingSongId, setEditingSongId] = useState<string | undefined>(undefined)

  const [isAddBoardOpen, setIsAddBoardOpen] = useState(false)
  const [newBoardName, setNewBoardName] = useState('')

  if (!isOpen) return null

  const handleAddBoardToSetlist = (boardId: string) => {
    if (!currentSetlistId) return
    const { useCanvasStore } = require('@/store/useCanvasStore')
    const allLayers = useCanvasStore.getState().layers
    const boardLayers = allLayers.filter((l: any) => l.song_id === boardId)
    
    const clonedLayers = boardLayers.map((l: any) => ({
      ...l,
      id: generateId(),
      song_id: currentSetlistId,
      x: l.x + 50,
      y: l.y + 50
    }))
    
    useCanvasStore.setState((state: any) => ({
      layers: [...state.layers, ...clonedLayers]
    }))
  }

  const handleAddBoard = () => {
    if (newBoardName.trim()) {
      addBoard(newBoardName.trim())
      setNewBoardName('')
      setIsAddBoardOpen(false)
    }
  }

  const handleAddSetlist = () => {
    if (newSetlistName.trim() && targetFolderIdForSetlist) {
      addSetlistToFolder(targetFolderIdForSetlist, newSetlistName.trim())
      setNewSetlistName('')
      setIsAddSetlistOpen(false)
    }
  }

  const openNewSetlistModal = (folderId: string) => {
    setTargetFolderIdForSetlist(folderId)
    setIsAddSetlistOpen(true)
  }

  const openAddSongModal = (setlistId?: string) => {
    setTargetSetlistForSong(setlistId)
    setEditingSongId(undefined)
    setIsSongEditorOpen(true)
  }

  const openEditSongModal = (songId: string) => {
    setEditingSongId(songId)
    setTargetSetlistForSong(undefined)
    setIsSongEditorOpen(true)
  }

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border h-full flex flex-col text-sidebar-foreground transition-all duration-300">
      {/* Search */}
      <div className="p-3 border-b border-sidebar-border">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Caută piese, tag-uri..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-9 pr-3 text-sm bg-background border border-sidebar-border text-foreground placeholder:text-muted-foreground focus:border-brand-accent focus:ring-1 focus:ring-brand-accent focus:ring-opacity-20 rounded-md transition-all outline-none"
          />
        </div>
      </div>

      {/* Tree View */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {folders.map((folder, fIdx) => (
          <TreeFolder 
            key={folder.id} 
            name={folder.name} 
            defaultOpen={fIdx === 0} 
            query={searchQuery}
          >
            {folder?.setlists?.map((sl, slIdx) => (
              <TreeSetlist 
                key={sl.id} 
                id={sl.id}
                name={sl.name} 
                defaultOpen={fIdx === 0 && slIdx === 0} 
                query={searchQuery}
              >
                {sl?.songIds?.map((songId) => (
                  <TreeSong 
                    key={songId} 
                    songId={songId}
                    isActive={songId === currentSongId} 
                    query={searchQuery} 
                    onClick={() => {
                      setCurrentSongId(songId)
                      setSongPreviewOpen(true)
                    }}
                    onEdit={() => openEditSongModal(songId)}
                    onDelete={() => removeSongFromSetlist(sl.id, songId)}
                  />
                ))}
                
                {/* Add Song Button for this setlist */}
                {!searchQuery && (
                  <button 
                    onClick={() => openAddSongModal(sl.id)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md text-brand-accent hover:bg-background transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adaugă piesă</span>
                  </button>
                )}
              </TreeSetlist>
            ))}
            
            {/* Add Setlist button for this folder */}
            {!searchQuery && (
              <button 
                onClick={() => openNewSetlistModal(folder.id)}
                className="w-full flex items-center gap-2 px-6 py-1.5 text-sm text-sidebar-foreground opacity-70 hover:opacity-100 hover:bg-background rounded-md transition-colors mt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adaugă setlist</span>
              </button>
            )}
          </TreeFolder>
        ))}

        {/* All Songs Section */}
        <TreeFolder name="Toate Piesele" defaultOpen={false} query={searchQuery}>
          {useLibraryStore(state => state.songs).map(song => (
            <TreeSong 
              key={`global-${song.id}`} 
              songId={song.id}
              isActive={song.id === currentSongId} 
              query={searchQuery} 
              onClick={() => {
                setCurrentSongId(song.id)
                setSongPreviewOpen(true)
              }}
              onEdit={() => openEditSongModal(song.id)}
              onDelete={() => {
                // Implement a delete global song if needed, or just let them edit
              }}
            />
          ))}
        </TreeFolder>

        {/* Boards Section */}
        <TreeFolder name="Table (Boards)" defaultOpen={true} query={searchQuery}>
          {boards.map(board => (
            <TreeBoard 
               key={board.id} 
               id={board.id} 
               name={board.name} 
               query={searchQuery}
               onDelete={() => removeBoard(board.id)} 
               onAddToSetlist={currentSetlistId ? () => handleAddBoardToSetlist(board.id) : undefined}
            />
          ))}
          {!searchQuery && (
            <button 
              onClick={() => setIsAddBoardOpen(true)}
              className="w-full flex items-center gap-2 px-6 py-1.5 text-sm text-sidebar-foreground opacity-70 hover:opacity-100 hover:bg-background rounded-md transition-colors mt-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Creează Tablă nouă</span>
            </button>
          )}
        </TreeFolder>
      </div>

      {/* Global Add Song Action */}
      <div className="p-3 border-t border-sidebar-border">
        <button 
          onClick={() => openAddSongModal()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand-accent hover:opacity-90 rounded-lg transition-all shadow-sm hover:shadow-md"
        >
          <Plus className="w-4 h-4" />
          Piesă Nouă
        </button>
      </div>

      {/* Modals */}
      <SongEditorModal 
        isOpen={isSongEditorOpen} 
        onClose={() => setIsSongEditorOpen(false)} 
        songId={editingSongId} 
        targetSetlistId={targetSetlistForSong} 
      />

      {/* New Setlist Modal */}
      <Dialog open={isAddSetlistOpen} onOpenChange={setIsAddSetlistOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Creează setlist nou</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nume setlist</Label>
              <Input 
                placeholder="ex: Duminică, 17 aug" 
                value={newSetlistName} 
                onChange={(e) => setNewSetlistName(e.target.value)} 
                onKeyDown={(e) => e.key === 'Enter' && handleAddSetlist()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddSetlistOpen(false)}>Anulează</Button>
            <Button onClick={handleAddSetlist} disabled={!newSetlistName.trim()}>Creează</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Board Modal */}
      <Dialog open={isAddBoardOpen} onOpenChange={setIsAddBoardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Creează Tablă nouă</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nume Tablă</Label>
              <Input 
                placeholder="ex: Structură default" 
                value={newBoardName} 
                onChange={(e) => setNewBoardName(e.target.value)} 
                onKeyDown={(e) => e.key === 'Enter' && handleAddBoard()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddBoardOpen(false)}>Anulează</Button>
            <Button onClick={handleAddBoard} disabled={!newBoardName.trim()}>Creează</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ContextMenuAction({ onEdit, onDelete }: { onEdit?: () => void, onDelete?: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
        {onEdit && (
          <div 
            onClick={(e) => { e.stopPropagation(); onEdit() }}
            className="p-1 hover:bg-background rounded text-sidebar-foreground opacity-70 hover:opacity-100 cursor-pointer"
            title="Editează"
          >
            <Edit2 className="w-3 h-3" />
          </div>
        )}
        {onDelete && (
          <DialogTrigger render={
            <div 
              onClick={(e) => { e.stopPropagation(); setIsOpen(true) }}
              className="p-1 hover:bg-destructive hover:text-white rounded text-sidebar-foreground opacity-70 hover:opacity-100 cursor-pointer"
              title="Șterge"
            />
          }>
            <Trash2 className="w-3 h-3" />
          </DialogTrigger>
        )}
      </div>
      <DialogContent onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Confirmare</DialogTitle>
        </DialogHeader>
        <div className="py-2 text-sm text-muted-foreground">
          Ești sigur că vrei să elimini acest element din listă?
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={(e) => { e.stopPropagation(); setIsOpen(false) }}>Anulează</Button>
          <Button variant="destructive" onClick={(e) => { e.stopPropagation(); setIsOpen(false); if (onDelete) onDelete() }}>Șterge</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TreeFolder({ name, defaultOpen = false, query = '', children, onDelete }: { name: string, defaultOpen?: boolean, query?: string, children?: React.ReactNode, onDelete?: () => void }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  
  if (query && !name.toLowerCase().includes(query.toLowerCase()) && !children) {
    return null
  }

  const forceOpen = query.length > 0

  return (
    <div>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="group w-full flex items-center justify-between gap-2 px-2 py-1.5 text-sm font-semibold text-sidebar-foreground opacity-80 hover:opacity-100 hover:bg-background rounded-md transition-colors cursor-pointer uppercase tracking-wider text-[11px]"
      >
        <div className="flex items-center gap-2">
          <Folder className="w-3.5 h-3.5 opacity-70" />
          {name}
        </div>
        {onDelete && <ContextMenuAction onDelete={onDelete} />}
      </div>
      {(isOpen || forceOpen) && (
        <div className="ml-2 pl-2 border-l border-sidebar-border mt-0.5 space-y-0.5">
          {children}
        </div>
      )}
    </div>
  )
}

function TreeSetlist({ id, name, defaultOpen = false, query = '', children, onDelete }: { id: string, name: string, defaultOpen?: boolean, query?: string, children?: React.ReactNode, onDelete?: () => void }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const currentSetlistId = useWorkspaceStore(state => state.currentSetlistId)

  if (query && !name.toLowerCase().includes(query.toLowerCase()) && !children) {
    return null
  }

  const forceOpen = query.length > 0

  return (
    <div>
      <div 
        onClick={() => {
          setIsOpen(!isOpen)
          useWorkspaceStore.getState().setCurrentSetlistId(id)
        }}
        className={cn(
          "group w-full flex items-center justify-between gap-2 px-2 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer",
          currentSetlistId === id
            ? "bg-brand-accent text-white" 
            : "text-sidebar-foreground opacity-80 hover:opacity-100 hover:bg-background"
        )}
      >
        <div className="flex items-center gap-2">
          <div className={cn("w-1.5 h-1.5 rounded-full ml-1", currentSetlistId === id ? "bg-white" : "bg-brand-accent opacity-50")} />
          {name}
        </div>
        {onDelete && <ContextMenuAction onDelete={onDelete} />}
      </div>
      {(isOpen || forceOpen) && (
        <div className="ml-2 mt-0.5 space-y-0">
          {children}
        </div>
      )}
    </div>
  )
}

function TreeSong({ songId, isActive = false, query = '', onClick, onEdit, onDelete }: { songId: string, isActive?: boolean, query?: string, onClick: () => void, onEdit: () => void, onDelete: () => void }) {
  const song = useLibraryStore(state => state.songs.find(s => s.id === songId))
  
  if (!song) return null
  
  if (query && !song.title.toLowerCase().includes(query.toLowerCase())) {
    return null
  }

  return (
    <div 
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/vnd.setlistmaster.song', songId)
      }}
      onClick={onClick}
      className={cn(
        "group w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm rounded-md transition-colors cursor-pointer",
        isActive 
          ? "bg-brand-accent text-white font-medium shadow-sm" 
          : "text-sidebar-foreground opacity-80 hover:opacity-100 hover:bg-background"
      )}
    >
      <div className="flex items-center gap-2 truncate">
        <FileMusic className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
        <span className="truncate">{song.title}</span>
      </div>
      <ContextMenuAction onEdit={onEdit} onDelete={onDelete} />
    </div>
  )
}

function TreeBoard({ id, name, query = '', onDelete, onAddToSetlist }: { id: string, name: string, query?: string, onDelete: () => void, onAddToSetlist?: () => void }) {
  const currentBoardId = useWorkspaceStore(state => state.currentBoardId)
  
  if (query && !name.toLowerCase().includes(query.toLowerCase())) return null
  
  return (
    <div 
      onClick={() => useWorkspaceStore.getState().setCurrentBoardId(id)}
      className={cn(
        "group w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm rounded-md transition-colors cursor-pointer",
        currentBoardId === id 
          ? "bg-brand-success text-sidebar-foreground font-medium shadow-sm" 
          : "text-sidebar-foreground opacity-80 hover:opacity-100 hover:bg-background"
      )}
    >
      <div className="flex items-center gap-2 truncate">
        <LayoutTemplate className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
        <span className="truncate">{name}</span>
      </div>
      <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
        {onAddToSetlist && (
           <div onClick={(e) => { e.stopPropagation(); onAddToSetlist() }} className="p-1 hover:bg-gray-200 rounded text-gray-500 cursor-pointer" title="Copiază în Setlist-ul curent">
             <Copy className="w-3 h-3" />
           </div>
        )}
        {onDelete && <ContextMenuAction onDelete={onDelete} />}
      </div>
    </div>
  )
}
