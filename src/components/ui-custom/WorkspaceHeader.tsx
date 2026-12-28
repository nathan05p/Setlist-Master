'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import {
  Folder,
  Minus,
  Plus,
  Undo2,
  Redo2,
  Download,
  PanelLeft,
  PanelRight,
  ChevronRight,
  Share2,
  MoreVertical,
  Music,
  Radio,
  Pencil,
  Volume2,
  Timer,
  Mic,
  Sparkles,
  CalendarCheck2,
  Wand2,
} from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SegmentedControl } from '@/components/ui-custom/SegmentedControl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ShareDialog } from '@/components/share/ShareDialog'
import { useBoardHistory } from '@/hooks/use-board-history'
import { useBoardProgram } from '@/hooks/use-board-program'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { PcoChordUploadModal } from '@/components/ui-custom/PcoChordUploadModal'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { useProfileStore } from '@/store/useProfileStore'
import { usePcoStore } from '@/store/usePcoStore'
import { useIsMobile } from '@/hooks/use-mobile'

const ExportPdfDialog = dynamic(() => import('@/components/export/ExportPdfDialog'), { ssr: false })

export function WorkspaceHeader() {
  const {
    currentView,
    hasEnteredStudio,
    forceDesktopCanvas,
    mode,
    setMode,
    isLeftPanelOpen,
    toggleLeftPanel,
    isRightPanelOpen,
    toggleRightPanel,
    autosaveStatus,
    showWelcome,
    isAiStudioOpen,
    setAiStudioOpen,
    isSoundPaletteOpen,
    setSoundPaletteOpen,
    setClickModalOpen,
    setSmartChordsOpen,
    openAudioStudio,
  } = useWorkspaceStore()

  const { stageScale, setStageConfig, resetView } = useCanvasStore()
  const { undo, redo, canUndo, canRedo } = useBoardHistory()
  const { updateBoardDetails, updateSetlistDetails } = useLibraryStore()
  const { board, setlist, song, title, details } = useBoardProgram()

  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isPcoDashboardOpen, setIsPcoDashboardOpen] = useState(false)
  const [isPcoChordUploadOpen, setIsPcoChordUploadOpen] = useState(false)
  const [isProfileHubOpen, setIsProfileHubOpen] = useState(false)

  const { serverConnected, appId, appSecret } = usePcoStore()
  const isPcoConnected = serverConnected || !!(appId && appSecret)
  const { name: profileName, role: profileRole } = useProfileStore()
  const isMobile = useIsMobile()
  const isSharedView = usePathname().replace(/\/$/, '') === '/s'

  if (isSharedView || currentView !== 'canvas' || mode === 'LIVE' || !hasEnteredStudio || (isMobile && !forceDesktopCanvas)) {
    return null
  }

  const zoomOut = () => setStageConfig({ scale: Math.max(0.25, stageScale - 0.1) })
  const zoomIn = () => setStageConfig({ scale: Math.min(3, stageScale + 0.1) })
  const zoomPercent = Math.round(stageScale * 100)

  const parentName = board ? 'Table' : 'Programe'
  const setDetails = (value: string) => {
    if (board) updateBoardDetails(board.id, value)
    else if (setlist) updateSetlistDetails(setlist.id, value)
  }

  return (
    <header
      className="flex flex-col w-full bg-[#FDFCFA]/95 backdrop-blur-xl border-b border-[#DFDDD5] z-30 flex-shrink-0"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      {/* Row 1: Utility & Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-12 border-b border-[#EAE8E1] overflow-hidden">
        <div className="flex items-center gap-2 text-sm min-w-0 flex-1 overflow-hidden">
          <button
            onClick={toggleLeftPanel}
            className={cn(
              'p-2 rounded-xl transition-all active:scale-95 flex-shrink-0',
              isLeftPanelOpen
                ? 'bg-[#ECE9E2] text-[#1F1F1D]'
                : 'text-[#706E67] hover:bg-[#F0EDE6] hover:text-[#1A1A18]'
            )}
            title="Arată/Ascunde panoul din stânga"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          {/* Brand Emblem */}
          <button
            onClick={showWelcome}
            className="flex items-center gap-2 px-1.5 sm:px-2 py-1 rounded-xl hover:bg-[#F0EDE6] transition-colors group flex-shrink-0"
            title="Înapoi la ecranul de bun venit"
          >
            <span className="w-6 h-6 rounded-lg bg-[#1F1F1D] text-[#FAF9F6] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <Music className="w-3.5 h-3.5" />
            </span>
            <span className="font-extrabold text-xs tracking-tight text-[#1A1A18] hidden lg:inline">
              SetlistMaster
            </span>
          </button>

          <div className="h-4 w-px bg-[#DFDDD5] hidden sm:block flex-shrink-0" />

          {/* Breadcrumb */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#706E67] min-w-0 overflow-hidden whitespace-nowrap">
            <Folder className="w-3.5 h-3.5 text-[#5C5A54] hidden md:block flex-shrink-0" />
            <span className="hidden md:inline flex-shrink-0">{parentName}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#B5B2A8] hidden md:block flex-shrink-0" />
            <span className="text-[#1A1A18] truncate max-w-[140px] lg:max-w-none">{title}</span>
            {song && !board && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#B5B2A8] hidden lg:block flex-shrink-0" />
                <span className="hidden lg:inline text-[#354659] font-bold truncate max-w-[200px]">
                  {song.title}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* Zoom Pill */}
          <div className="flex items-center bg-[#F0EDE6] rounded-xl p-0.5 border border-[#DFDDD5]">
            <button
              onClick={zoomOut}
              className="p-1.5 hover:bg-white rounded-lg transition-colors text-[#706E67] hover:text-[#1A1A18]"
              title="Micșorează"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetView}
              className="w-11 text-center font-mono font-bold text-[#1A1A18] hover:text-[#354659] text-[12px]"
              title="Click pentru reset 100%"
            >
              {zoomPercent}%
            </button>
            <button
              onClick={zoomIn}
              className="p-1.5 hover:bg-white rounded-lg transition-colors text-[#706E67] hover:text-[#1A1A18]"
              title="Mărește"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Undo / Redo */}
          <div className="hidden lg:flex items-center gap-0.5 bg-[#F0EDE6] rounded-xl p-0.5 border border-[#DFDDD5]">
            <button
              onClick={undo}
              disabled={!canUndo}
              className={cn(
                'p-1.5 rounded-lg transition-all',
                !canUndo
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:bg-white text-[#4A4944] hover:text-[#1A1A18] active:scale-95'
              )}
              title="Anulează (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className={cn(
                'p-1.5 rounded-lg transition-all',
                !canRedo
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:bg-white text-[#4A4944] hover:text-[#1A1A18] active:scale-95'
              )}
              title="Refă (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reflects real writes to this browser's storage */}
          <div
            role="status"
            title={
              autosaveStatus === 'error'
                ? 'Browserul nu mai poate salva modificările'
                : 'Tabla se salvează automat în acest browser'
            }
            className={cn(
              'hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold',
              autosaveStatus === 'error' ? 'bg-[#F7E9E5] text-[#7A2B20]' : 'text-[#5C5A54]'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                autosaveStatus === 'error' ? 'bg-[#A33E2F]' : 'bg-[#556654]'
              )}
            />
            <span className={autosaveStatus === 'error' ? undefined : 'hidden xl:inline'}>
              {autosaveStatus === 'error' ? 'Nesalvat' : 'Salvat pe acest dispozitiv'}
            </span>
          </div>

          {/* Musician Profile & Planning Center Trigger */}
          <button
            type="button"
            onClick={() => setIsProfileHubOpen(true)}
            className="group relative rounded-full p-0.5 hover:scale-105 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#1F1F1D]/30"
            title={`${profileName || 'Profil'} (${profileRole}): profil și Planning Center`}
          >
            <MusicianAvatar size="sm" className="w-8 h-8 ring-2 ring-[#DFDDD5] group-hover:ring-[#1F1F1D]" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#556654] border-[1.5px] border-[#FDFCFA]" />
          </button>

          {/* Toggle Right Panel */}
          <button
            onClick={toggleRightPanel}
            className={cn(
              'p-2 rounded-xl transition-all active:scale-95',
              isRightPanelOpen
                ? 'bg-[#ECE9E2] text-[#1F1F1D]'
                : 'text-[#706E67] hover:bg-[#F0EDE6] hover:text-[#1A1A18]'
            )}
            title="Arată/Ascunde panoul din dreapta"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <ProfileHubModal
        open={isProfileHubOpen}
        onOpenChange={setIsProfileHubOpen}
        onOpenPcoDashboard={() => setIsPcoDashboardOpen(true)}
      />
      <PlanningCenterDashboard open={isPcoDashboardOpen} onOpenChange={setIsPcoDashboardOpen} />
      <ShareDialog open={isShareOpen} onOpenChange={setIsShareOpen} />
      {isExportOpen && (
        <ExportPdfDialog
          open
          onOpenChange={setIsExportOpen}
          onOpenPcoDashboard={() => setIsPcoDashboardOpen(true)}
          onOpenChordPro={() => setIsPcoChordUploadOpen(true)}
        />
      )}
      <PcoChordUploadModal
        open={isPcoChordUploadOpen}
        onOpenChange={setIsPcoChordUploadOpen}
      />

      {/* Row 2: Mode, Active Board Title & Primary Export Actions */}
      <div className="flex items-center px-3 sm:px-4 h-16 gap-2 sm:gap-3 overflow-hidden">
        <div className="flex-1 flex items-center gap-2">
          <SegmentedControl
            options={[
              {
                label: 'Edit',
                value: 'EDIT',
                icon: <Pencil className="w-3.5 h-3.5" />,
                activeClass: 'bg-white text-[#1A1A18] shadow-sm ring-1 ring-[#1A1A18]/10',
              },
              {
                label: 'Live',
                value: 'LIVE',
                icon: <Radio className="w-3.5 h-3.5 text-[#B84A39]" />,
                activeClass: 'bg-[#1F1F1D] text-[#FAF9F6] shadow-sm',
              },
            ]}
            value={mode}
            onChange={(val) => setMode(val as 'EDIT' | 'LIVE')}
          />

          {/* Studio Tools Bar: Ascultă, Click, Audio, AI, PCO */}
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-[#F0EDE6] border border-[#DFDDD5]">
            <button
              type="button"
              onClick={() => setSoundPaletteOpen(!isSoundPaletteOpen)}
              title="Ascultă note, game și acorduri"
              className={cn(
                'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isSoundPaletteOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Ascultă</span>
            </button>

            <button
              type="button"
              onClick={() => setSmartChordsOpen(true)}
              title="Pune acorduri cu click pe cuvinte"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#354659] hover:bg-white transition-all active:scale-95"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Acorduri</span>
            </button>

            <button
              type="button"
              onClick={() => setClickModalOpen(true)}
              title="Metronom și export de click"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#4A4944] hover:text-[#1A1A18] hover:bg-white transition-all active:scale-95"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Click</span>
            </button>

            <button
              type="button"
              onClick={() => openAudioStudio('record')}
              title="Înregistrează sau încarcă audio pe tablă"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#4A4944] hover:text-[#1A1A18] hover:bg-white transition-all active:scale-95"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Audio</span>
            </button>

            <button
              type="button"
              onClick={() => setAiStudioOpen(!isAiStudioOpen)}
              title="AI Studio Co-Pilot (Acorduri, Tranziții & Ghid)"
              className={cn(
                'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isAiStudioOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPcoDashboardOpen(true)}
              title="Deschide Planning Center Services (Planuri, Echipă & Import)"
              className={cn(
                'relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isPcoDashboardOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>PCO</span>
              {isPcoConnected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#556654]" />
              )}
            </button>
          </div>
        </div>

        {/* Center Title & Editable Subtitle */}
        <div className="flex flex-col items-center justify-center min-w-0 shrink">
          <h1 className="text-base sm:text-lg lg:text-xl font-extrabold font-heading text-[#1A1A18] tracking-tight truncate max-w-[200px] sm:max-w-[260px] lg:max-w-[340px]">
            {title}
          </h1>

          {(board || setlist) && (
            <Input
              aria-label="Detalii despre program"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Adaugă detalii"
              className="hidden sm:block h-6 w-[200px] xl:w-[300px] text-xs font-medium text-center text-ellipsis text-[#5C5A54] placeholder:text-[#706E67] bg-transparent border-transparent hover:border-[#DFDDD5] focus:border-[#354659] focus:bg-white shadow-none px-2 rounded-lg transition-colors"
            />
          )}
        </div>

        {/* Right Actions: Share + Export PDF */}
        <div className="flex-1 flex items-center justify-end gap-2">
          <div className="hidden sm:flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setIsShareOpen(true)}
              className="h-10 rounded-xl px-4 font-bold text-[13px] bg-[#F0EDE6] hover:bg-[#E5E2DA] text-[#1A1A18] border border-[#DFDDD5]"
            >
              <Share2 className="text-[#4A4944]" />
              Partajează
            </Button>
            <Button
              onClick={() => setIsExportOpen(true)}
              className="h-10 rounded-xl px-4 font-bold text-[13px] bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6]"
            >
              <Download />
              Export PDF
            </Button>
          </div>

          <div className="lg:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="secondary" size="icon" className="h-9 w-9 rounded-xl bg-[#ECE9E2]">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-52 rounded-2xl border-[#DFDDD5] bg-[#FAF9F6] p-1.5">
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#354659]"
                  onClick={() => setSoundPaletteOpen(true)}
                >
                  <Volume2 className="w-4 h-4 mr-2" /> Ascultă note și acorduri
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#354659]"
                  onClick={() => setSmartChordsOpen(true)}
                >
                  <Wand2 className="w-4 h-4 mr-2" /> Smart Acorduri (Versuri)
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#4A4944]"
                  onClick={() => setClickModalOpen(true)}
                >
                  <Timer className="w-4 h-4 mr-2" /> Generator Click
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#6E5A28]"
                  onClick={() => openAudioStudio('record')}
                >
                  <Mic className="w-4 h-4 mr-2" /> Audio pe tablă
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#354659]"
                  onClick={() => setAiStudioOpen(true)}
                >
                  <Sparkles className="w-4 h-4 mr-2" /> AI Studio Co-Pilot
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#4A4944]"
                  onClick={() => setIsPcoDashboardOpen(true)}
                >
                  <CalendarCheck2 className="w-4 h-4 mr-2" /> Planning Center (PCO)
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="sm:hidden h-10 font-semibold text-xs rounded-xl"
                  onClick={() => setIsShareOpen(true)}
                >
                  <Share2 className="w-4 h-4 mr-2" /> Partajează
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="sm:hidden h-10 font-semibold text-xs rounded-xl text-[#354659]"
                  onClick={() => setIsExportOpen(true)}
                >
                  <Download className="w-4 h-4 mr-2" /> Export PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  )
}
