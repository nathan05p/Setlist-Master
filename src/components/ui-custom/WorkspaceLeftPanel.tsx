'use client'

import React, { useState } from 'react'
import {
  Search,
  Folder,
  Music2,
  Plus,
  Edit2,
  Trash2,
  LayoutGrid,
  Copy,
  CalendarDays,
  ChevronRight,
  Disc3,
  AudioWaveform,
  ArrowRightToLine,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { SongEditorModal } from './SongEditorModal'

export function WorkspaceLeftPanel({ isOpen }: { isOpen: boolean }) {
  const [searchQuery, setSearchQuery] = useState('')

  const {
    songs,
    folders,
    addSetlistToFolder,
    removeSetlist,
    removeSongFromSetlist,
    removeSong,
    boards,
    addBoard,
    removeBoard,
  } = useLibraryStore()

  const {
    currentSongId,
    setCurrentSongId,
    setCurrentSetlistId,
    currentSetlistId,
    setSongPreviewOpen,
    currentBoardId,
    setCurrentBoardId,
  } = useWorkspaceStore()

  const { addLayers, stagePosition, stageScale, setCurrentTool } = useCanvasStore()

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

  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const handleQuickDropSongToBoard = (songId: string) => {
    const song = songs.find((s) => s.id === songId)
    if (!song) return

    const existingOnBoard = useCanvasStore
      .getState()
      .layers.filter((l) => l.song_id === activeBoardId)

    const baseX = -stagePosition.x / stageScale + 120 + (existingOnBoard.length > 0 ? 40 : 0)
    let curY = -stagePosition.y / stageScale + 80

    const rawLyrics = (song.lyrics || '').trim()
    const blocks = rawLyrics
      ? rawLyrics
          .split(/\n\n+/)
          .map((b) => b.trim())
          .filter(Boolean)
      : ['(Fără versuri — dublu-click pentru a scrie)']

    const created: any[] = [
      {
        id: `${Date.now()}-${generateId()}-title`,
        song_id: activeBoardId,
        type: 'TEXT',
        content: {
          text: `${song.title}${song.original_key ? `  (${song.original_key})` : ''}${song.tempo ? `  •  ${song.tempo} BPM` : ''}`,
          fontSize: 24,
          fill: '#2F312E',
          fontFamily: 'Plus Jakarta Sans',
          fontStyle: 'bold',
        },
        x: baseX,
        y: curY,
        rotation: 0,
        z_index: existingOnBoard.length + 1,
        is_locked: false,
      },
    ]

    curY += 48
    blocks.forEach((block, idx) => {
      created.push({
        id: `${Date.now()}-${generateId()}-${idx}`,
        song_id: activeBoardId,
        type: 'TEXT',
        content: {
          text: block,
          fontSize: 17,
          fill: '#2F312E',
          fontFamily: 'Plus Jakarta Sans',
          lineHeight: 1.6,
        },
        x: baseX,
        y: curY,
        rotation: 0,
        z_index: existingOnBoard.length + idx + 2,
        is_locked: false,
      })
      curY += block.split('\n').length * 28 + 38
    })

    addLayers(created)
    setCurrentSongId(song.id)
    setCurrentTool('pointer')
  }

  const handleAddBoardToSetlist = (boardId: string) => {
    if (!currentSetlistId) return
    const allLayers = useCanvasStore.getState().layers
    const boardLayers = allLayers.filter((l) => l.song_id === boardId)
    if (boardLayers.length === 0) return

    const clonedLayers = boardLayers.map((l) => ({
      ...l,
      id: generateId(),
      song_id: currentSetlistId,
      x: l.x + 40,
      y: l.y + 40,
    }))
    addLayers(clonedLayers)
  }

  const handleAddBoard = () => {
    if (newBoardName.trim()) {
      const id = addBoard(newBoardName.trim())
      setCurrentBoardId(id)
      setNewBoardName('')
      setIsAddBoardOpen(false)
    }
  }

  const handleAddSetlist = () => {
    if (newSetlistName.trim() && targetFolderIdForSetlist) {
      const id = addSetlistToFolder(targetFolderIdForSetlist, newSetlistName.trim())
      setCurrentSetlistId(id)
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
    <aside className="w-[276px] flex-shrink-0 bg-[#ECECE4] border-r border-[#D8DAD3] h-full flex flex-col text-[#2F312E] select-none transition-all duration-300">
      {/* Search Header */}
      <div className="p-3.5 border-b border-[#D8DAD3]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#878E88]" />
          <input
            type="text"
            placeholder="Caută piese, game, programe..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-8 text-xs font-medium bg-[#FAF9F6] border border-[#D8DAD3] text-[#2F312E] placeholder:text-[#878E88] focus:border-[#E85A3C] focus:ring-4 focus:ring-[#E85A3C]/12 rounded-xl transition-all outline-none shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#878E88] hover:text-[#2F312E] hover:bg-[#ECECE4]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Library Tree */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
        {folders.map((folder, fIdx) => (
          <TreeSection
            key={folder.id}
            name={folder.name}
            count={(folder.setlists || []).length}
            icon={<Folder className="w-3.5 h-3.5 text-[#566246]" />}
            iconBg="bg-[#DDE7DD]"
            defaultOpen={fIdx === 0}
            query={searchQuery}
          >
            {folder?.setlists?.map((sl, slIdx) => (
              <TreeSetlist
                key={sl.id}
                id={sl.id}
                name={sl.name}
                songCount={(sl.songIds || []).length}
                defaultOpen={fIdx === 0 && slIdx === 0}
                query={searchQuery}
                onDelete={() => removeSetlist(sl.id)}
              >
                {sl?.songIds?.map((songId) => (
                  <TreeSong
                    key={songId}
                    songId={songId}
                    isActive={songId === currentSongId}
                    query={searchQuery}
                    onClick={() => {
                      setCurrentSetlistId(sl.id)
                      setCurrentSongId(songId)
                      setSongPreviewOpen(true)
                    }}
                    onQuickAdd={() => handleQuickDropSongToBoard(songId)}
                    onEdit={() => openEditSongModal(songId)}
                    onDelete={() => removeSongFromSetlist(sl.id, songId)}
                  />
                ))}

                {!searchQuery && (
                  <button
                    onClick={() => openAddSongModal(sl.id)}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 mt-1 text-xs font-semibold rounded-xl text-[#E85A3C] hover:bg-[#F55D3E]/10 transition-all active:scale-[0.99]"
                  >
                    <span className="w-5 h-5 rounded-lg bg-[#F55D3E]/15 flex items-center justify-center">
                      <Plus className="w-3 h-3" />
                    </span>
                    <span>Adaugă piesă în program</span>
                  </button>
                )}
              </TreeSetlist>
            ))}

            {!searchQuery && (
              <button
                onClick={() => openNewSetlistModal(folder.id)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-[#747A74] hover:text-[#566246] hover:bg-[#FAF9F6] rounded-xl transition-all mt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Program (Setlist) nou</span>
              </button>
            )}
          </TreeSection>
        ))}

        {/* All Songs Library */}
        <TreeSection
          name="Toate Piesele"
          count={songs.length}
          icon={<Disc3 className="w-3.5 h-3.5 text-[#9B7A07]" />}
          iconBg="bg-[#FBF1C3]"
          defaultOpen={true}
          query={searchQuery}
        >
          {songs.map((song) => (
            <TreeSong
              key={`global-${song.id}`}
              songId={song.id}
              isActive={song.id === currentSongId}
              query={searchQuery}
              onClick={() => {
                setCurrentSongId(song.id)
                setSongPreviewOpen(true)
              }}
              onQuickAdd={() => handleQuickDropSongToBoard(song.id)}
              onEdit={() => openEditSongModal(song.id)}
              onDelete={() => removeSong(song.id)}
            />
          ))}
        </TreeSection>

        {/* Custom Boards Section */}
        <TreeSection
          name="Table (Boards)"
          count={boards.length}
          icon={<LayoutGrid className="w-3.5 h-3.5 text-[#23748A]" />}
          iconBg="bg-[#DFF1F6]"
          defaultOpen={true}
          query={searchQuery}
        >
          {boards.map((board) => (
            <TreeBoard
              key={board.id}
              id={board.id}
              name={board.name}
              query={searchQuery}
              onDelete={() => removeBoard(board.id)}
              onAddToSetlist={
                currentSetlistId ? () => handleAddBoardToSetlist(board.id) : undefined
              }
            />
          ))}
          {!searchQuery && (
            <button
              onClick={() => setIsAddBoardOpen(true)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-[#747A74] hover:text-[#2E8FA8] hover:bg-[#FAF9F6] rounded-xl transition-all mt-0.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Creează Tablă nouă</span>
            </button>
          )}
        </TreeSection>
      </div>

      {/* Bottom Primary Action */}
      <div className="p-3 border-t border-[#D8DAD3] bg-[#F4F3EE]/80">
        <button
          onClick={() => openAddSongModal(currentSetlistId || undefined)}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#F55D3E] to-[#E24B2C] hover:from-[#F76A4E] hover:to-[#E85A3C] rounded-2xl transition-all shadow-glow-accent hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Piesă Nouă
        </button>
      </div>

      <SongEditorModal
        isOpen={isSongEditorOpen}
        onClose={() => setIsSongEditorOpen(false)}
        songId={editingSongId}
        targetSetlistId={targetSetlistForSong}
      />

      {/* New Setlist Modal */}
      <Dialog open={isAddSetlistOpen} onOpenChange={setIsAddSetlistOpen}>
        <DialogContent className="max-w-md bg-[#FAF9F6] border-[#D8DAD3]">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold text-[#2F312E]">
              Program (Setlist) nou
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#566246]">Numele programului</Label>
              <Input
                autoFocus
                placeholder="ex: Duminică, 17 aug • Seara"
                value={newSetlistName}
                onChange={(e) => setNewSetlistName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddSetlist()}
                className="h-11 rounded-xl bg-white border-[#D8DAD3]"
              />
            </div>
          </div>
          <DialogFooter className="rounded-b-3xl bg-[#ECECE4]/60">
            <Button variant="outline" className="rounded-xl" onClick={() => setIsAddSetlistOpen(false)}>
              Anulează
            </Button>
            <Button
              className="rounded-xl bg-[#E85A3C] hover:bg-[#D94D2F] text-white font-bold"
              onClick={handleAddSetlist}
              disabled={!newSetlistName.trim()}
            >
              Creează Program
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Board Modal */}
      <Dialog open={isAddBoardOpen} onOpenChange={setIsAddBoardOpen}>
        <DialogContent className="max-w-md bg-[#FAF9F6] border-[#D8DAD3]">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold text-[#2F312E]">
              Tablă (Board) nouă
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#566246]">Numele tablei</Label>
              <Input
                autoFocus
                placeholder="ex: Repetiție Joi • Idei aranjament"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddBoard()}
                className="h-11 rounded-xl bg-white border-[#D8DAD3]"
              />
            </div>
          </div>
          <DialogFooter className="rounded-b-3xl bg-[#ECECE4]/60">
            <Button variant="outline" className="rounded-xl" onClick={() => setIsAddBoardOpen(false)}>
              Anulează
            </Button>
            <Button
              className="rounded-xl bg-[#2E8FA8] hover:bg-[#23748A] text-white font-bold"
              onClick={handleAddBoard}
              disabled={!newBoardName.trim()}
            >
              Creează Tablă
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  )
}

function ContextMenuAction({
  onQuickAdd,
  onEdit,
  onDelete,
  isActive,
}: {
  onQuickAdd?: () => void
  onEdit?: () => void
  onDelete?: () => void
  isActive?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        {onQuickAdd && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onQuickAdd()
            }}
            className={cn(
              'p-1 rounded-lg transition-colors',
              isActive
                ? 'hover:bg-white/20 text-[#F7CB15]'
                : 'hover:bg-[#E6F3F7] text-[#2E8FA8]'
            )}
            title="Pune direct pe tablă"
          >
            <ArrowRightToLine className="w-3.5 h-3.5" />
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onEdit()
            }}
            className={cn(
              'p-1 rounded-lg transition-colors',
              isActive
                ? 'hover:bg-white/20 text-[#F1F2EB]'
                : 'hover:bg-[#E2E3DA] text-[#566246]'
            )}
            title="Editează detalii piesă"
          >
            <Edit2 className="w-3 h-3" />
          </button>
        )}
        {onDelete && (
          <DialogTrigger
            render={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsOpen(true)
                }}
                className={cn(
                  'p-1 rounded-lg transition-colors',
                  isActive
                    ? 'hover:bg-[#E85A3C] text-white'
                    : 'hover:bg-[#FDECE8] text-[#878E88] hover:text-[#E85A3C]'
                )}
                title="Șterge"
              />
            }
          >
            <Trash2 className="w-3 h-3" />
          </DialogTrigger>
        )}
      </div>

      <DialogContent onClick={(e) => e.stopPropagation()} className="max-w-sm bg-[#FAF9F6] border-[#D8DAD3]">
        <DialogHeader>
          <DialogTitle className="font-extrabold text-[#2F312E]">Confirmare ștergere</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-[#747A74]">
          Ești sigur că vrei să elimini acest element din listă?
        </p>
        <DialogFooter className="rounded-b-3xl bg-[#ECECE4]/60">
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={(e) => {
              e.stopPropagation()
              setIsOpen(false)
            }}
          >
            Anulează
          </Button>
          <Button
            className="rounded-xl font-bold bg-[#E85A3C] hover:bg-[#D94D2F] text-white"
            onClick={(e) => {
              e.stopPropagation()
              setIsOpen(false)
              if (onDelete) onDelete()
            }}
          >
            Șterge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TreeSection({
  name,
  count,
  icon,
  iconBg,
  defaultOpen = false,
  query = '',
  children,
}: {
  name: string
  count: number
  icon: React.ReactNode
  iconBg: string
  defaultOpen?: boolean
  query?: string
  children?: React.ReactNode
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const forceOpen = query.length > 0

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-[#FAF9F6]/75 transition-colors group"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn('w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0', iconBg)}>
            {icon}
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#566246] group-hover:text-[#2F312E] truncate">
            {name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="px-1.5 py-0.5 rounded-md bg-[#E0E2D9] text-[10px] font-bold text-[#566246]">
            {count}
          </span>
          <ChevronRight
            className={cn(
              'w-3.5 h-3.5 text-[#878E88] transition-transform duration-200',
              (isOpen || forceOpen) && 'rotate-90 text-[#566246]'
            )}
          />
        </div>
      </button>

      <div
        className={cn(
          'grid transition-all duration-200 ease-out',
          isOpen || forceOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden pl-2 space-y-1">{children}</div>
      </div>
    </div>
  )
}

function TreeSetlist({
  id,
  name,
  songCount,
  defaultOpen = false,
  query = '',
  children,
  onDelete,
}: {
  id: string
  name: string
  songCount: number
  defaultOpen?: boolean
  query?: string
  children?: React.ReactNode
  onDelete?: () => void
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const currentSetlistId = useWorkspaceStore((state) => state.currentSetlistId)
  const isActive = currentSetlistId === id
  const forceOpen = query.length > 0

  return (
    <div className="space-y-0.5">
      <div
        onClick={() => {
          setIsOpen(!isOpen)
          useWorkspaceStore.getState().setCurrentSetlistId(id)
        }}
        className={cn(
          'group w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer',
          isActive
            ? 'bg-[#566246] text-[#F1F2EB] shadow-sm'
            : 'text-[#2F312E] hover:bg-[#FAF9F6] hover:shadow-xs'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays
            className={cn('w-3.5 h-3.5 flex-shrink-0', isActive ? 'text-[#F7CB15]' : 'text-[#566246]')}
          />
          <span className="truncate">{name}</span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-md text-[10px] font-bold group-hover:hidden',
              isActive ? 'bg-white/15 text-[#F1F2EB]' : 'bg-[#E0E2D9] text-[#566246]'
            )}
          >
            {songCount}
          </span>
          {onDelete && <ContextMenuAction onDelete={onDelete} isActive={isActive} />}
        </div>
      </div>

      {(isOpen || forceOpen) && (
        <div className="ml-3 pl-2.5 border-l-2 border-[#A4C2A5]/60 mt-1 space-y-0.5">
          {children}
        </div>
      )}
    </div>
  )
}

function TreeSong({
  songId,
  isActive = false,
  query = '',
  onClick,
  onQuickAdd,
  onEdit,
  onDelete,
}: {
  songId: string
  isActive?: boolean
  query?: string
  onClick: () => void
  onQuickAdd: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const song = useLibraryStore((state) => state.songs.find((s) => s.id === songId))
  if (!song) return null

  const q = query.toLowerCase()
  if (
    q &&
    !song.title.toLowerCase().includes(q) &&
    !(song.original_key || '').toLowerCase().includes(q) &&
    !(song.theme || '').toLowerCase().includes(q)
  ) {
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
        'group w-full flex items-center justify-between gap-1.5 px-2.5 py-2 text-xs rounded-xl transition-all duration-150 cursor-pointer',
        isActive
          ? 'bg-[#2F312E] text-[#FAF9F6] font-semibold shadow-sm'
          : 'text-[#2F312E] hover:bg-[#FAF9F6] hover:shadow-xs'
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={cn(
            'w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors',
            isActive
              ? 'bg-white/12 text-[#76BED0]'
              : song.has_track
              ? 'bg-[#DDE7DD] text-[#566246]'
              : 'bg-[#E6F3F7] text-[#2E8FA8]'
          )}
        >
          {song.has_track ? (
            <AudioWaveform className="w-3.5 h-3.5" />
          ) : (
            <Music2 className="w-3.5 h-3.5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-tight">{song.title}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            {song.original_key && (
              <span
                className={cn(
                  'px-1.5 py-0 rounded text-[9px] font-mono font-bold',
                  isActive
                    ? 'bg-[#76BED0]/25 text-[#76BED0]'
                    : 'bg-[#E6F3F7] text-[#23748A]'
                )}
              >
                {song.original_key}
              </span>
            )}
            {song.tempo && (
              <span className={cn('text-[10px] font-medium', isActive ? 'text-[#D8DAD3]' : 'text-[#878E88]')}>
                {song.tempo} bpm
              </span>
            )}
          </div>
        </div>
      </div>

      <ContextMenuAction
        onQuickAdd={onQuickAdd}
        onEdit={onEdit}
        onDelete={onDelete}
        isActive={isActive}
      />
    </div>
  )
}

function TreeBoard({
  id,
  name,
  query = '',
  onDelete,
  onAddToSetlist,
}: {
  id: string
  name: string
  query?: string
  onDelete: () => void
  onAddToSetlist?: () => void
}) {
  const currentBoardId = useWorkspaceStore((state) => state.currentBoardId)
  const isActive = currentBoardId === id

  if (query && !name.toLowerCase().includes(query.toLowerCase())) return null

  return (
    <div
      onClick={() => useWorkspaceStore.getState().setCurrentBoardId(id)}
      className={cn(
        'group w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-xl transition-all cursor-pointer',
        isActive
          ? 'bg-[#2E8FA8] text-white font-bold shadow-sm'
          : 'text-[#2F312E] hover:bg-[#FAF9F6] hover:shadow-xs font-medium'
      )}
    >
      <div className="flex items-center gap-2 truncate">
        <LayoutGrid
          className={cn('w-3.5 h-3.5 flex-shrink-0', isActive ? 'text-[#FAF9F6]' : 'text-[#2E8FA8]')}
        />
        <span className="truncate">{name}</span>
      </div>
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {onAddToSetlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAddToSetlist()
            }}
            className={cn(
              'p-1 rounded-lg transition-colors',
              isActive ? 'hover:bg-white/20 text-white' : 'hover:bg-[#E2E3DA] text-[#566246]'
            )}
            title="Copiază elementele în Setlist-ul curent"
          >
            <Copy className="w-3 h-3" />
          </button>
        )}
        <ContextMenuAction onDelete={onDelete} isActive={isActive} />
      </div>
    </div>
  )
}
