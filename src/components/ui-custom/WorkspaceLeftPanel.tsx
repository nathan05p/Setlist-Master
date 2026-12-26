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
  ChevronLeft,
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
import { CreateBoardModal } from './CreateBoardModal'
import { buildBoardSongDropLayers } from '@/lib/smartChords'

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
    setLeftPanelOpen,
  } = useWorkspaceStore()

  const { addLayers, stagePosition, stageScale, setCurrentTool, setPlacingSetlist } = useCanvasStore()

  const generateId = () => Math.random().toString(36).substring(2, 15)

  const [newSetlistName, setNewSetlistName] = useState('')
  const [isAddSetlistOpen, setIsAddSetlistOpen] = useState(false)
  const [targetFolderIdForSetlist, setTargetFolderIdForSetlist] = useState<string | null>(null)

  const [isSongEditorOpen, setIsSongEditorOpen] = useState(false)
  const [targetSetlistForSong, setTargetSetlistForSong] = useState<string | undefined>(undefined)
  const [editingSongId, setEditingSongId] = useState<string | undefined>(undefined)

  const [isAddBoardOpen, setIsAddBoardOpen] = useState(false)
  const [newBoardName, setNewBoardName] = useState('')

  const activeBoardId = currentBoardId || currentSetlistId || currentSongId || 'default'

  const handleStartPlaceSetlist = (setlistName: string, songIds: string[]) => {
    const resolved = songIds
      .map((id) => songs.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
    if (resolved.length === 0) return

    setPlacingSetlist({
      setlistName,
      direction: 'horizontal',
      includeFrames: true,
      includeConnectors: true,
      songs: resolved.map((s) => ({
        id: s.id,
        librarySongId: s.id,
        title: s.title,
        songKey: s.original_key,
        bpm: s.tempo,
        meter: s.time_signature || '4/4',
        lyrics: s.lyrics,
        structure: s.structure,
      })),
    })
    setCurrentTool('pointer')
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setLeftPanelOpen(false)
    }
  }

  const handleQuickDropSongToBoard = (songId: string) => {
    const song = songs.find((s) => s.id === songId)
    if (!song) return

    const existingOnBoard = useCanvasStore
      .getState()
      .layers.filter((l) => l.song_id === activeBoardId)

    const baseX = -stagePosition.x / stageScale + 120 + (existingOnBoard.length > 0 ? 40 : 0)
    const curY = -stagePosition.y / stageScale + 80

    const created = buildBoardSongDropLayers(
      {
        title: song.title,
        songKey: song.original_key,
        bpm: song.tempo,
        meter: song.time_signature,
        lyrics: song.lyrics,
        structure: song.structure,
      },
      activeBoardId,
      baseX,
      curY,
      existingOnBoard.length + 1
    )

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
    <div className="relative h-full flex-shrink-0 z-30">
      {/* Edge-Docked Directional Toggle Handle (Left Side) */}
      <button
        type="button"
        onClick={() => setLeftPanelOpen(!isOpen)}
        aria-label={isOpen ? 'Restrânge panoul Piese și Setlist' : 'Deschide panoul Piese și Setlist'}
        title={isOpen ? 'Ascunde Piese & Setlist' : 'Deschide Piese & Setlist'}
        className="absolute top-1/2 -translate-y-1/2 -right-6 z-50 w-6 h-16 rounded-r-xl border border-l-0 border-[#DFDDD5] bg-[#FAF9F6]/95 hover:bg-[#1F1F1D] text-[#5C5A54] hover:text-[#FAF9F6] shadow-[0_8px_20px_-6px_rgba(26,26,24,0.2)] flex items-center justify-center transition-all duration-300"
      >
        {isOpen ? (
          <ChevronLeft className="w-3.5 h-3.5" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5" />
        )}
      </button>

      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-[#1A1A18]/20 backdrop-blur-[1px]"
          onClick={() => setLeftPanelOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'absolute lg:static inset-y-0 left-0 z-40 h-full bg-[#ECE9E2] border-r border-[#DFDDD5] flex flex-col text-[#1A1A18] select-none overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
          isOpen
            ? 'w-[276px] max-w-[85vw] opacity-100 shadow-2xl lg:shadow-none'
            : 'w-0 border-r-0 opacity-0 pointer-events-none'
        )}
      >
      {/* Search Header */}
      <div className="p-3.5 border-b border-[#DFDDD5]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#85827A]" />
          <input
            type="text"
            placeholder="Caută piese, game, programe..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-8 text-xs font-medium bg-[#FAF9F6] border border-[#DFDDD5] text-[#1A1A18] placeholder:text-[#85827A] focus:border-[#1F1F1D] focus:ring-2 focus:ring-[#1F1F1D]/10 rounded-xl transition-all outline-none shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#85827A] hover:text-[#1A1A18] hover:bg-[#ECE9E2]"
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
            icon={<Folder className="w-3.5 h-3.5 text-[#4A4944]" />}
            iconBg="bg-[#E2DFD7]"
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

                {!searchQuery && (sl.songIds || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleStartPlaceSetlist(sl.name, sl.songIds || [])}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 mt-1.5 text-[11px] font-extrabold rounded-xl bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] shadow-xs transition-all active:scale-[0.99]"
                    title="Plasează toate piesele din acest setlist structurat pe tabla Studio (alegi direcția și poziția)"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-[#D9CCA8] shrink-0" />
                    <span className="truncate">Add Setlist Songs on Studio</span>
                  </button>
                )}

                {!searchQuery && (
                  <button
                    onClick={() => openAddSongModal(sl.id)}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 mt-1 text-xs font-semibold rounded-xl text-[#4A4944] hover:text-[#1A1A18] hover:bg-[#FAF9F6] transition-all active:scale-[0.99]"
                  >
                    <span className="w-5 h-5 rounded-lg bg-[#E2DFD7] flex items-center justify-center">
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
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-[#706E67] hover:text-[#1A1A18] hover:bg-[#FAF9F6] rounded-xl transition-all mt-1"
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
          icon={<Disc3 className="w-3.5 h-3.5 text-[#4A4944]" />}
          iconBg="bg-[#E2DFD7]"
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
          icon={<LayoutGrid className="w-3.5 h-3.5 text-[#354659]" />}
          iconBg="bg-[#E5E8EC]"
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
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-[#706E67] hover:text-[#1A1A18] hover:bg-[#FAF9F6] rounded-xl transition-all mt-0.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Creează Tablă nouă</span>
            </button>
          )}
        </TreeSection>
      </div>

      {/* Bottom Primary Action */}
      <div className="p-3 border-t border-[#DFDDD5] bg-[#F5F4F0]/85">
        <button
          onClick={() => openAddSongModal(currentSetlistId || undefined)}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#FAF9F6] bg-[#1F1F1D] hover:bg-[#30302D] rounded-2xl transition-all shadow-glow-accent hover:-translate-y-0.5 active:scale-[0.98]"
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
              className="rounded-xl bg-[#1F1F1D] hover:bg-[#32322F] text-[#FAF9F6] font-bold"
              onClick={handleAddSetlist}
              disabled={!newSetlistName.trim()}
            >
              Creează Program
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Board Modal (with optional Planning Center Smart Setlist Auto-Import) */}
      <CreateBoardModal open={isAddBoardOpen} onOpenChange={setIsAddBoardOpen} />
    </aside>
    </div>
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
                ? 'hover:bg-white/20 text-[#FAF9F6]'
                : 'hover:bg-[#EFF1F4] text-[#354659]'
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
                ? 'hover:bg-white/20 text-[#F2F1EC]'
                : 'hover:bg-[#E2DFD7] text-[#4A4944]'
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
                    ? 'hover:bg-[#9E473E] text-white'
                    : 'hover:bg-[#F5E8E6] text-[#85827A] hover:text-[#9E473E]'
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
            className="rounded-xl font-bold bg-[#9E473E] hover:bg-[#873B33] text-white"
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
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5A54] group-hover:text-[#1A1A18] truncate">
            {name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="px-1.5 py-0.5 rounded-md bg-[#E2DFD7] text-[10px] font-bold text-[#5C5A54]">
            {count}
          </span>
          <ChevronRight
            className={cn(
              'w-3.5 h-3.5 text-[#85827A] transition-transform duration-200',
              (isOpen || forceOpen) && 'rotate-90 text-[#1F1F1D]'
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
            ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-sm'
            : 'text-[#1A1A18] hover:bg-[#FAF9F6] hover:shadow-xs'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays
            className={cn('w-3.5 h-3.5 flex-shrink-0', isActive ? 'text-[#FAF9F6]' : 'text-[#4A4944]')}
          />
          <span className="truncate">{name}</span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-md text-[10px] font-bold group-hover:hidden',
              isActive ? 'bg-white/15 text-[#FAF9F6]' : 'bg-[#E2DFD7] text-[#5C5A54]'
            )}
          >
            {songCount}
          </span>
          {onDelete && <ContextMenuAction onDelete={onDelete} isActive={isActive} />}
        </div>
      </div>

      {(isOpen || forceOpen) && (
        <div className="ml-3 pl-2.5 border-l-2 border-[#D5D2C9] mt-1 space-y-0.5">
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
        useCanvasStore.getState().setDraggingSong({
          source: 'library',
          title: song.title,
          songKey: song.original_key,
          bpm: song.tempo,
          meter: song.time_signature || '4/4',
          lyrics: song.lyrics || undefined,
          structure: song.structure,
          librarySongId: song.id,
        })
      }}
      onDragEnd={() => useCanvasStore.getState().setDraggingSong(null)}
      onClick={onClick}
      className={cn(
        'group w-full flex items-center justify-between gap-1.5 px-2.5 py-2 text-xs rounded-xl transition-all duration-150 cursor-pointer',
        isActive
          ? 'bg-[#1F1F1D] text-[#FAF9F6] font-semibold shadow-sm'
          : 'text-[#1A1A18] hover:bg-[#FAF9F6] hover:shadow-xs'
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={cn(
            'w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors',
            isActive
              ? 'bg-white/15 text-[#FAF9F6]'
              : song.has_track
              ? 'bg-[#E3E7E2] text-[#4A5548]'
              : 'bg-[#EFF1F4] text-[#354659]'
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
                    ? 'bg-white/15 text-[#FAF9F6]'
                    : 'bg-[#EFF1F4] text-[#354659]'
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
          ? 'bg-[#1F1F1D] text-[#FAF9F6] font-bold shadow-sm'
          : 'text-[#1A1A18] hover:bg-[#FAF9F6] hover:shadow-xs font-medium'
      )}
    >
      <div className="flex items-center gap-2 truncate">
        <LayoutGrid
          className={cn('w-3.5 h-3.5 flex-shrink-0', isActive ? 'text-[#FAF9F6]' : 'text-[#354659]')}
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
              isActive ? 'hover:bg-white/20 text-white' : 'hover:bg-[#E2DFD7] text-[#4A4944]'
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
