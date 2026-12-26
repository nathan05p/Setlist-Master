'use client'

import React, { useState } from 'react'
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
  Check,
  Copy,
  Volume2,
  Timer,
  Mic,
  Sparkles,
  CalendarCheck2,
  Wand2,
  PlaySquare,
} from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useYouTubeStore } from '@/store/useYouTubeStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SegmentedControl } from '@/components/ui-custom/SegmentedControl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toPng } from 'html-to-image'
import jsPDF from 'jspdf'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { PcoChordUploadModal } from '@/components/ui-custom/PcoChordUploadModal'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { ROLE_LABELS_EN, useProfileStore } from '@/store/useProfileStore'
import { usePcoStore } from '@/store/usePcoStore'
import { uploadToPco } from '@/lib/pcoApi'
import { useIsMobile } from '@/hooks/use-mobile'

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
    currentSongId,
    currentSetlistId,
    currentBoardId,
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

  const { stageScale, setStageConfig, resetView, undo, redo, past, future, backgroundStyle } =
    useCanvasStore()
  const { songs, folders, boards, updateBoardDetails, updateSetlistDetails } = useLibraryStore()

  const [isShareOpen, setIsShareOpen] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null)
  const [generatedPdf, setGeneratedPdf] = useState<jsPDF | null>(null)
  const [isPcoDashboardOpen, setIsPcoDashboardOpen] = useState(false)
  const [isPcoChordUploadOpen, setIsPcoChordUploadOpen] = useState(false)
  const [isProfileHubOpen, setIsProfileHubOpen] = useState(false)
  const [isUploadingToPco, setIsUploadingToPco] = useState(false)
  const [pcoUploadMessage, setPcoUploadMessage] = useState<string | null>(null)

  const { currentPlanId, serverConnected, appId, appSecret } = usePcoStore()
  const isPcoConnected = serverConnected || !!(appId && appSecret)
  const { name: profileName, role: profileRole } = useProfileStore()
  const { isOpen: isYouTubeOpen, activeVideo: activeYouTubeVideo, togglePlayer: toggleYouTubePlayer } =
    useYouTubeStore()
  const isMobile = useIsMobile()

  if (currentView !== 'canvas' || mode === 'LIVE' || !hasEnteredStudio || (isMobile && !forceDesktopCanvas)) {
    return null
  }

  const zoomOut = () => setStageConfig({ scale: Math.max(0.25, stageScale - 0.1) })
  const zoomIn = () => setStageConfig({ scale: Math.min(3, stageScale + 0.1) })
  const zoomPercent = Math.round(stageScale * 100)

  const currentSong = songs.find((s) => s.id === currentSongId)
  const currentSetlist = folders
    .flatMap((f) => f.setlists || [])
    .find((sl) => sl?.id === currentSetlistId)
  const currentBoard = boards.find((b) => b.id === currentBoardId)

  let parentFolderName = currentBoard ? 'Table (Boards)' : 'Programe'
  let parentSetlistName = currentBoard
    ? currentBoard.name
    : currentSetlist
    ? currentSetlist.name
    : 'Global'

  if (currentSongId && !currentSetlistId && !currentBoard) {
    for (const folder of folders) {
      for (const sl of folder?.setlists || []) {
        if (sl?.songIds?.includes(currentSongId)) {
          parentFolderName = folder.name
          parentSetlistName = sl.name
          break
        }
      }
    }
  }

  const handleExportPDF = async () => {
    try {
      setIsExporting(true)
      const element = document.getElementById('exportable-board-area')
      if (!element) {
        setIsExporting(false)
        return
      }

      const elementsToHide = element.querySelectorAll('.z-40, .z-30, .z-50')
      elementsToHide.forEach((el) => {
        ;(el as HTMLElement).style.visibility = 'hidden'
      })

      const bgColor =
        backgroundStyle === 'dark'
          ? '#1C1D1A'
          : backgroundStyle === 'blueprint'
          ? '#1A2B36'
          : '#F4F3EE'

      const imgData = await toPng(element, {
        quality: 1.0,
        pixelRatio: 2,
        backgroundColor: bgColor,
      })

      elementsToHide.forEach((el) => {
        ;(el as HTMLElement).style.visibility = ''
      })

      const elWidth = element.offsetWidth
      const elHeight = element.offsetHeight

      const pdf = new jsPDF({
        orientation: elWidth > elHeight ? 'landscape' : 'portrait',
        unit: 'mm',
      })

      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (elHeight * pdfWidth) / elWidth

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)

      const fileName = currentBoard
        ? `Tabla_${currentBoard.name}`
        : currentSong
        ? `Piesa_${currentSong.title}`
        : 'SetlistMaster_Export'

      pdf.setProperties({ title: fileName })
      setGeneratedPdf(pdf)

      const blob = pdf.output('blob')
      const blobUrl = URL.createObjectURL(blob)
      setPdfPreviewUrl(blobUrl)
    } catch (error) {
      console.error('Eroare la export:', error)
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadPDF = () => {
    if (generatedPdf) {
      const fileName = currentBoard
        ? `Tabla_${currentBoard.name}`
        : currentSong
        ? `Piesa_${currentSong.title}`
        : 'SetlistMaster_Export'

      generatedPdf.save(`${fileName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`)
      handleCloseExport()
    }
  }

  const handleUploadToPco = async () => {
    if (generatedPdf && currentPlanId) {
      try {
        setIsUploadingToPco(true)
        setPcoUploadMessage(null)
        const fileName = currentBoard
          ? `Tabla_${currentBoard.name.replace(/[^a-z0-9]/gi, '_')}.pdf`
          : 'SetlistMaster_Export.pdf'
        const blob = generatedPdf.output('blob')
        await uploadToPco(blob, fileName, currentPlanId)
        setPcoUploadMessage(`PDF-ul „${fileName}” a fost încărcat în Planning Center!`)
        setTimeout(() => handleCloseExport(), 1200)
      } catch (err: any) {
        setPcoUploadMessage(err?.message || 'Eroare la trimiterea către PCO.')
      } finally {
        setIsUploadingToPco(false)
      }
    } else if (!currentPlanId) {
      setIsPcoDashboardOpen(true)
    }
  }

  const handleCloseExport = () => {
    setIsExportOpen(false)
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl)
    }
    setPdfPreviewUrl(null)
    setGeneratedPdf(null)
  }

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText('https://setlistmaster.app/s/8f92a1b').catch(() => {})
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 1800)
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
            <span className="hidden md:inline flex-shrink-0">{parentFolderName}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#B5B2A8] hidden md:block flex-shrink-0" />
            <span className="text-[#1A1A18] truncate max-w-[140px] lg:max-w-none">{parentSetlistName}</span>
            {currentSong && !currentBoard && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#B5B2A8] hidden lg:block flex-shrink-0" />
                <span className="hidden lg:inline text-[#354659] font-bold truncate max-w-[200px]">
                  {currentSong.title}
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
              className="w-11 text-center font-mono font-bold text-[#1A1A18] hover:text-[#354659] text-[11px]"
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
              disabled={past.length === 0}
              className={cn(
                'p-1.5 rounded-lg transition-all',
                past.length === 0
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:bg-white text-[#4A4944] hover:text-[#1A1A18] active:scale-95'
              )}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={future.length === 0}
              className={cn(
                'p-1.5 rounded-lg transition-all',
                future.length === 0
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:bg-white text-[#4A4944] hover:text-[#1A1A18] active:scale-95'
              )}
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Autosave status */}
          <div
            className="hidden sm:flex items-center gap-1.5 px-2 lg:px-2.5 py-1 rounded-full bg-[#F4F2EC] border border-[#DFDDD5] text-[11px] font-semibold"
            title={autosaveStatus === 'saving' ? 'Se salvează...' : 'Salvat'}
          >
            {autosaveStatus === 'saving' ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#8E7334] animate-pulse" />
                <span className="hidden lg:inline text-[#706E67]">Se salvează...</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#556654]" />
                <span className="hidden lg:inline text-[#5C5A54]">Salvat</span>
              </>
            )}
          </div>

          {/* Musician Profile & Planning Center Trigger */}
          <button
            type="button"
            onClick={() => setIsProfileHubOpen(true)}
            className="group relative rounded-full p-0.5 hover:scale-105 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#1F1F1D]/30"
            title={`${profileName || 'Profile'} (${ROLE_LABELS_EN[profileRole] || profileRole}) — Profile & Planning Center`}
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

          {/* Studio Tools Bar: Ascultă, Acorduri, Click, Audio, YouTube, AI, PCO */}
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-[#F0EDE6] border border-[#DFDDD5] shrink-0">
            <button
              type="button"
              onClick={() => setSoundPaletteOpen(!isSoundPaletteOpen)}
              title="Sound Palette — Ascultă note, game și acorduri"
              className={cn(
                'flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isSoundPaletteOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Ascultă</span>
            </button>

            <button
              type="button"
              onClick={() => setSmartChordsOpen(true)}
              title="Smart Chord Studio — Pune acorduri rapid cu click pe cuvinte (PCO + Tablă)"
              className="flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#354659] hover:bg-white transition-all active:scale-95"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Acorduri</span>
            </button>

            <button
              type="button"
              onClick={() => setClickModalOpen(true)}
              title="Generator de Click & Metronom (Live + Export WAV/MP4)"
              className="flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#4A4944] hover:text-[#1A1A18] hover:bg-white transition-all active:scale-95"
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Click</span>
            </button>

            <button
              type="button"
              onClick={() => openAudioStudio('record')}
              title="Înregistrează sau încarcă audio pe tablă"
              className="flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#4A4944] hover:text-[#1A1A18] hover:bg-white transition-all active:scale-95"
            >
              <Mic className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Audio</span>
            </button>

            <button
              type="button"
              onClick={toggleYouTubePlayer}
              title="YouTube Player — Caută și ascultă clipuri video direct pe tabletă"
              className={cn(
                'relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isYouTubeOpen
                  ? 'bg-[#9E473E] text-white shadow-xs'
                  : 'text-[#4A4944] hover:text-[#9E473E] hover:bg-white'
              )}
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">YouTube</span>
              {activeYouTubeVideo && !isYouTubeOpen && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#9E473E]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAiStudioOpen(!isAiStudioOpen)}
              title="AI Studio Co-Pilot (Acorduri, Tranziții & Ghid)"
              className={cn(
                'flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isAiStudioOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">AI</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPcoDashboardOpen(true)}
              title="Deschide Planning Center Services (Planuri, Echipă & Import)"
              className={cn(
                'relative flex items-center gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95',
                isPcoDashboardOpen
                  ? 'bg-[#1F1F1D] text-[#FAF9F6] shadow-xs'
                  : 'text-[#4A4944] hover:text-[#1A1A18] hover:bg-white'
              )}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">PCO</span>
              {isPcoConnected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#556654]" />
              )}
            </button>
          </div>
        </div>

        {/* Center Title & Editable Subtitle */}
        <div className="flex flex-col items-center justify-center min-w-0 shrink">
          <h1 className="text-base sm:text-lg lg:text-xl font-extrabold font-heading text-[#2F312E] tracking-tight truncate max-w-[200px] sm:max-w-[260px] lg:max-w-[340px]">
            {currentBoard
              ? currentBoard.name
              : currentSetlist
              ? currentSetlist.name
              : currentSong
              ? currentSong.title
              : 'SetlistMaster'}
          </h1>

          {(currentBoard || currentSetlist) && (
            <div className="flex justify-center w-full max-w-[320px]">
              <Input
                value={currentBoard ? currentBoard.details || '' : currentSetlist?.details || ''}
                onChange={(e) => {
                  if (currentBoard) {
                    updateBoardDetails(currentBoard.id, e.target.value)
                  } else if (currentSetlist) {
                    updateSetlistDetails(currentSetlist.id, e.target.value)
                  }
                }}
                placeholder="Adaugă detalii despre program..."
                className="h-5 text-[11px] font-semibold text-center text-[#878E88] hover:text-[#4A4A48] bg-transparent border-transparent hover:border-[#D8DAD3] focus:border-[#76BED0] focus:bg-[#F4F3EE] shadow-none px-2 rounded-full transition-all"
              />
            </div>
          )}

          {currentSong && !currentSetlist && !currentBoard && (
            <div className="flex items-center gap-1.5 mt-0.5">
              {currentSong.original_key && (
                <span className="px-2 py-0.5 bg-[#E6F3F7] text-[#23748A] rounded-lg text-[10px] font-mono font-bold">
                  {currentSong.original_key}
                </span>
              )}
              {currentSong.tempo && (
                <span className="px-2 py-0.5 bg-[#FEF7D6] text-[#8F6E05] rounded-lg text-[10px] font-bold">
                  {currentSong.tempo} BPM
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Actions: Share + Export PDF */}
        <div className="flex-1 flex items-center justify-end gap-2">
          <div className="hidden sm:flex items-center gap-2">
            <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
              <DialogTrigger
                render={
                  <Button
                    variant="secondary"
                    className="h-9 rounded-xl px-4 font-bold text-xs bg-[#F0EDE6] hover:bg-[#E5E2DA] text-[#1A1A18] border border-[#DFDDD5] transition-all active:scale-95 flex items-center gap-1.5"
                  />
                }
              >
                <Share2 className="w-3.5 h-3.5 text-[#4A4944]" />
                Partajează
              </DialogTrigger>

              <DialogContent className="max-w-md rounded-[28px] border-[#D8DAD3] bg-[#FAF9F6]">
                <DialogHeader>
                  <DialogTitle className="font-heading text-lg font-extrabold text-[#2F312E]">
                    Partajează Programul
                  </DialogTitle>
                </DialogHeader>
                <div className="py-3 space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#566246]">
                      Link partajare (View-Only / Live)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value="https://setlistmaster.app/s/8f92a1b"
                        className="bg-[#F1F2EB] border-[#D8DAD3] text-[#2F312E] h-10 rounded-xl font-mono text-xs"
                      />
                      <Button
                        className="h-10 px-4 rounded-xl font-bold bg-[#2F312E] hover:bg-[#4A4A48] text-[#FAF9F6] text-xs flex items-center gap-1.5"
                        onClick={handleCopyShareLink}
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#A4C2A5]" /> Copiat
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiază
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3.5 bg-[#E6F3F7] text-[#23748A] rounded-2xl text-xs font-medium border border-[#76BED0]/40">
                    <Share2 className="w-4 h-4 flex-shrink-0" />
                    Orice membru al echipei cu acest link va putea vizualiza programul direct în Modul Live.
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog
              open={isExportOpen}
              onOpenChange={(open) => {
                if (!open) handleCloseExport()
                else setIsExportOpen(true)
              }}
            >
              <DialogTrigger
                render={
                  <Button
                    variant="default"
                    className="h-9 rounded-xl px-4 font-bold text-xs bg-[#1F1F1D] hover:bg-[#32322F] text-[#FAF9F6] shadow-sm hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-1.5"
                  />
                }
              >
                <Download className="w-3.5 h-3.5 text-[#FAF9F6]" />
                Export PDF
              </DialogTrigger>

              <DialogContent
                className={cn(
                  'rounded-[28px] border-[#D8DAD3] bg-[#FAF9F6]',
                  pdfPreviewUrl ? 'max-w-4xl w-[90vw] h-[88vh] flex flex-col' : 'max-w-md'
                )}
              >
                <DialogHeader>
                  <DialogTitle className="font-heading text-lg font-extrabold text-[#2F312E]">
                    {pdfPreviewUrl ? 'Previzualizare Document PDF' : 'Exportă Tabla în PDF'}
                  </DialogTitle>
                </DialogHeader>

                {!pdfPreviewUrl ? (
                  <>
                    <div className="py-4 space-y-3">
                      <Label className="flex items-center gap-3 cursor-pointer p-3.5 rounded-2xl border border-[#D8DAD3] bg-white/70 hover:bg-white transition-colors">
                        <input
                          type="checkbox"
                          defaultChecked
                          className="w-4 h-4 rounded accent-[#E85A3C]"
                        />
                        <span className="font-semibold text-xs text-[#2F312E]">
                          Include Notițele și Straturile Desenate (Whiteboard)
                        </span>
                      </Label>
                      <Label className="flex items-center gap-3 cursor-pointer p-3.5 rounded-2xl border border-[#D8DAD3] bg-white/70 hover:bg-white transition-colors">
                        <input
                          type="checkbox"
                          defaultChecked
                          className="w-4 h-4 rounded accent-[#E85A3C]"
                        />
                        <span className="font-semibold text-xs text-[#2F312E]">
                          Include Acordurile Peste Versuri
                        </span>
                      </Label>
                    </div>
                    <DialogFooter className="rounded-b-[28px] gap-2 bg-[#ECECE4]/60">
                      <Button
                        variant="ghost"
                        className="rounded-xl"
                        onClick={handleCloseExport}
                        disabled={isExporting}
                      >
                        Anulează
                      </Button>
                      <Button
                        variant="outline"
                        className="rounded-xl border-[#A4C2A5] text-[#465138] bg-[#EEF4EE] hover:bg-[#E1ECE1] font-bold text-xs"
                        onClick={() => {
                          handleCloseExport()
                          setIsPcoChordUploadOpen(true)
                        }}
                      >
                        Versuri PCO (ChordPro)
                      </Button>
                      <Button
                        className="rounded-xl bg-[#1F1F1D] hover:bg-[#32322F] text-[#FAF9F6] font-bold px-6"
                        onClick={handleExportPDF}
                        disabled={isExporting}
                      >
                        {isExporting ? 'Se generează...' : 'Generează Previzualizare'}
                      </Button>
                    </DialogFooter>
                  </>
                ) : (
                  <>
                    <div className="flex-1 w-full bg-[#1C1D1A] rounded-2xl border border-[#D8DAD3] overflow-hidden my-3 relative shadow-inner">
                      <iframe
                        src={pdfPreviewUrl}
                        className="w-full h-full border-none"
                        title="PDF Preview"
                      />
                    </div>
                    {pcoUploadMessage && (
                      <div className="mb-2 px-3 py-2 rounded-xl bg-[#EEF4EE] border border-[#A4C2A5] text-[#465138] text-xs font-bold">
                        {pcoUploadMessage}
                      </div>
                    )}
                    <DialogFooter className="rounded-b-[28px] bg-[#ECECE4]/60">
                      <Button
                        variant="ghost"
                        className="rounded-xl"
                        onClick={() => setPdfPreviewUrl(null)}
                      >
                        Înapoi
                      </Button>
                      <Button
                        onClick={handleUploadToPco}
                        disabled={isUploadingToPco}
                        className="rounded-xl px-5 bg-[#2F312E] hover:bg-[#4A4A48] text-[#FAF9F6] font-bold"
                      >
                        {isUploadingToPco ? 'Se Trimite...' : 'Trimite către PCO'}
                      </Button>
                      <Button
                        onClick={handleDownloadPDF}
                        className="rounded-xl px-6 bg-[#566246] hover:bg-[#465138] text-white font-bold"
                      >
                        Descarcă Local (.pdf)
                      </Button>
                    </DialogFooter>
                  </>
                )}
              </DialogContent>
            </Dialog>
          </div>

          <div className="lg:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="secondary" size="icon" className="h-9 w-9 rounded-xl bg-[#ECECE4]">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-52 rounded-2xl border-[#D8DAD3] bg-[#FAF9F6] p-1.5">
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#23748A]"
                  onSelect={() => setSoundPaletteOpen(true)}
                >
                  <Volume2 className="w-4 h-4 mr-2" /> Sound Palette (Ascultă)
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#2E8FA8]"
                  onSelect={() => setSmartChordsOpen(true)}
                >
                  <Wand2 className="w-4 h-4 mr-2" /> Smart Acorduri (Versuri)
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#566246]"
                  onSelect={() => setClickModalOpen(true)}
                >
                  <Timer className="w-4 h-4 mr-2" /> Generator Click
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#9B7A07]"
                  onSelect={() => openAudioStudio('record')}
                >
                  <Mic className="w-4 h-4 mr-2" /> Audio pe Tablă
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#9E473E]"
                  onSelect={() => toggleYouTubePlayer()}
                >
                  <PlaySquare className="w-4 h-4 mr-2" /> YouTube Player
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#E85A3C]"
                  onSelect={() => setAiStudioOpen(true)}
                >
                  <Sparkles className="w-4 h-4 mr-2" /> AI Studio Co-Pilot
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10 font-semibold text-xs rounded-xl text-[#566246]"
                  onSelect={() => setIsPcoDashboardOpen(true)}
                >
                  <CalendarCheck2 className="w-4 h-4 mr-2" /> Planning Center (PCO)
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="sm:hidden h-10 font-semibold text-xs rounded-xl"
                  onSelect={() => setIsShareOpen(true)}
                >
                  <Share2 className="w-4 h-4 mr-2" /> Partajează
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="sm:hidden h-10 font-semibold text-xs rounded-xl text-[#E85A3C]"
                  onSelect={() => setIsExportOpen(true)}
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
