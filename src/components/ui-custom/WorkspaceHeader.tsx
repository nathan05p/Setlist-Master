'use client'

import React, { useState } from 'react'
import { Folder, Minus, Plus, Undo, Redo, Download, Sidebar as SidebarIcon, ChevronRight, Share, MoreVertical, Music } from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SegmentedControl } from '@/components/ui-custom/SegmentedControl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toPng } from 'html-to-image'
import jsPDF from 'jspdf'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { usePcoStore } from '@/store/usePcoStore'
import { uploadToPco } from '@/lib/pcoApi'

export function WorkspaceHeader() {
  const { mode, setMode, toggleLeftPanel, currentSongId, currentSetlistId, currentBoardId, autosaveStatus } = useWorkspaceStore()
  const { stageScale, setStageConfig, undo, redo, past, future } = useCanvasStore()
  const { songs, folders, boards, updateBoardDetails, updateSetlistDetails } = useLibraryStore()

  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null)
  const [generatedPdf, setGeneratedPdf] = useState<jsPDF | null>(null)
  const [isPcoDashboardOpen, setIsPcoDashboardOpen] = useState(false)
  const [isUploadingToPco, setIsUploadingToPco] = useState(false)
  
  const { currentPlanId } = usePcoStore()

  if (mode === 'LIVE') {
    return null
  }

  const zoomOut = () => setStageConfig({ scale: Math.max(0.25, stageScale - 0.1) })
  const zoomIn = () => setStageConfig({ scale: Math.min(3, stageScale + 0.1) })
  const zoomPercent = Math.round(stageScale * 100)

  const currentSong = songs.find(s => s.id === currentSongId)
  const currentSetlist = folders.flatMap(f => f.setlists).find(sl => sl?.id === currentSetlistId)
  const currentBoard = boards.find(b => b.id === currentBoardId)

  // Găsim setlist-ul și folderul piesei curente (dacă există)
  let parentFolderName = currentBoard ? 'Table (Boards)' : 'Programe'
  let parentSetlistName = currentBoard ? currentBoard.name : (currentSetlist ? currentSetlist.name : 'Global')

  if (currentSongId && !currentSetlistId) {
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
        alert('Nu s-a putut găsi zona pentru export.')
        setIsExporting(false)
        return
      }

      const elementsToHide = document.querySelectorAll('.z-50')
      elementsToHide.forEach((el) => {
        (el as HTMLElement).style.display = 'none'
      })

      const imgData = await toPng(element, {
        quality: 1.0,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      })

      elementsToHide.forEach((el) => {
        (el as HTMLElement).style.display = ''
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
        : (currentSong ? `Piesa_${currentSong.title}` : 'SetlistMaster_Export')
      
      pdf.setProperties({ title: fileName })
      setGeneratedPdf(pdf)
      
      const blob = pdf.output('blob')
      const blobUrl = URL.createObjectURL(blob)
      setPdfPreviewUrl(blobUrl)

    } catch (error) {
      console.error('Eroare la export:', error)
      alert('A apărut o eroare la generarea PDF-ului: ' + (error as Error).message)
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadPDF = () => {
    if (generatedPdf) {
      const fileName = currentBoard 
        ? `Tabla_${currentBoard.name}` 
        : (currentSong ? `Piesa_${currentSong.title}` : 'SetlistMaster_Export')
      
      generatedPdf.save(`${fileName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`)
      setIsExportOpen(false)
      setPdfPreviewUrl(null)
      setGeneratedPdf(null)
    }
  }

  const handleUploadToPco = async () => {
    if (generatedPdf && currentPlanId) {
      try {
        setIsUploadingToPco(true)
        const fileName = currentBoard ? `Tabla_${currentBoard.name}.pdf` : 'SetlistMaster_Export.pdf'
        const blob = generatedPdf.output('blob')
        await uploadToPco(blob, fileName, currentPlanId)
        alert('Documentul a fost încărcat cu succes în Planning Center!')
        setIsExportOpen(false)
        setPdfPreviewUrl(null)
        setGeneratedPdf(null)
      } catch (err: any) {
        alert('Eroare la încărcare: ' + err.message)
      } finally {
        setIsUploadingToPco(false)
      }
    } else if (!currentPlanId) {
      alert('Nu ești conectat sau nu ai selectat un plan din Planning Center. Mergi la profilul tău (MD) pentru a te conecta.')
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

  return (
    <div className="flex flex-col w-full bg-background border-b border-border shadow-sm">
      {/* Breadcrumb Bar - Optimized for Touch */}
      <div className="flex items-center justify-between px-6 h-14 border-b border-border">
        <div className="flex items-center gap-3 text-base text-muted-foreground">
          <button 
            onClick={toggleLeftPanel}
            className="p-2.5 hover:bg-muted rounded-xl transition-all text-muted-foreground hover:text-foreground hover:scale-105 active:scale-95"
            aria-label="Toggle Sidebar"
          >
            <SidebarIcon className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-2 font-medium text-muted-foreground/80 hidden sm:flex">
            <Folder className="w-4 h-4 text-brand-accent" />
            <span className="hover:text-foreground cursor-pointer transition-colors">{parentFolderName}</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground/50" />
            <span className="hover:text-foreground cursor-pointer transition-colors">{parentSetlistName}</span>
            {currentSong && (
              <>
                <ChevronRight className="w-4 h-4 text-muted-foreground/50" />
                <span className="text-foreground">{currentSong.title}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5 text-sm text-foreground">
          {/* Zoom controls - Larger tap targets */}
          <div className="flex items-center bg-muted/30 rounded-full p-1 border border-border/50">
            <button onClick={zoomOut} className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground hover:text-foreground">
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-12 text-center font-semibold text-muted-foreground text-xs">{zoomPercent}%</span>
            <button onClick={zoomIn} className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground hover:text-foreground">
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="w-px h-6 bg-border" />

          {/* Undo/Redo */}
          <div className="flex items-center gap-1 bg-muted/30 rounded-full p-1 border border-border/50">
            <button onClick={undo} disabled={past.length === 0} className={cn("p-2 rounded-full transition-all", past.length === 0 ? "opacity-30 cursor-not-allowed" : "hover:bg-muted hover:text-foreground active:scale-95")}>
              <Undo className="w-4 h-4" />
            </button>
            <button onClick={redo} disabled={future.length === 0} className={cn("p-2 rounded-full transition-all", future.length === 0 ? "opacity-30 cursor-not-allowed" : "hover:bg-muted hover:text-foreground active:scale-95")}>
              <Redo className="w-4 h-4" />
            </button>
          </div>

          <div className="w-px h-6 bg-border" />

          <div className="flex items-center gap-2">
            {autosaveStatus === 'saving' && <span className="text-muted-foreground/80 italic text-xs animate-pulse">Se salvează...</span>}
            {autosaveStatus === 'saved' && <span className="text-brand-success font-semibold text-xs">Salvat</span>}
          </div>

          <div className="w-px h-6 bg-border" />

          {/* User Avatar / Planning Center Trigger */}
          <button 
            onClick={() => setIsPcoDashboardOpen(true)}
            className="w-8 h-8 rounded-full bg-brand-accent/20 text-brand-accent flex items-center justify-center font-bold text-xs ring-1 ring-brand-accent/30 shadow-glow-accent hover:bg-brand-accent hover:text-white transition-all outline-none"
            title="Deschide Integrare Planning Center"
          >
            MD
          </button>
        </div>
      </div>

      <PlanningCenterDashboard open={isPcoDashboardOpen} onOpenChange={setIsPcoDashboardOpen} />

      {/* Title Bar */}
      <div className="flex items-center px-6 h-20 relative">
        <div className="flex-1 flex items-center gap-3">
          <SegmentedControl 
            options={[{ label: 'Edit', value: 'EDIT' }, { label: 'Live', value: 'LIVE' }]}
            value={mode}
            onChange={(val) => setMode(val as 'EDIT' | 'LIVE')}
          />
        </div>

        <div className="flex flex-col items-center justify-center">
          <h1 className="text-2xl font-bold font-heading text-foreground tracking-tight">
            {currentBoard ? currentBoard.name : (currentSetlist ? currentSetlist.name : (currentSong ? currentSong.title : 'SetlistMaster'))}
          </h1>
          
          {/* Board or Setlist Subtitle / Details (Editable) */}
          {(currentBoard || currentSetlist) && (
            <div className="mt-1 flex justify-center w-full max-w-[400px]">
              <Input
                value={currentBoard ? (currentBoard.details || '') : (currentSetlist?.details || '')}
                onChange={(e) => {
                  if (currentBoard) {
                    updateBoardDetails(currentBoard.id, e.target.value)
                  } else if (currentSetlist) {
                    updateSetlistDetails(currentSetlist.id, e.target.value)
                  }
                }}
                placeholder="Adaugă detalii..."
                className="h-6 text-[11px] font-semibold text-center text-muted-foreground bg-transparent border-transparent hover:border-border focus:border-brand-accent/50 focus:bg-background shadow-none px-2 rounded-full transition-all"
              />
            </div>
          )}

          {/* Song Info - Only show if not on a Board and not on a Setlist */}
          {currentSong && !currentSetlist && !currentBoard && (
            <div className="flex items-center gap-2 mt-1.5 pointer-events-none">
              {(currentSong.original_key || currentSong.tempo || currentSong.time_signature) && (
                <span className="px-2.5 py-0.5 bg-muted/40 text-muted-foreground rounded-full text-[11px] font-semibold tracking-wide border border-border/50 uppercase">
                  {[currentSong.original_key, currentSong.tempo ? `${currentSong.tempo} bpm` : '', currentSong.time_signature].filter(Boolean).join(' • ')}
                </span>
              )}
              {currentSong.theme && (
                <span className="px-2.5 py-0.5 bg-brand-accent/15 text-brand-accent rounded-full text-[11px] font-semibold border border-brand-accent/30">
                  {currentSong.theme}
                </span>
              )}
              {currentSong.has_track && (
                <span className="px-2.5 py-0.5 bg-brand-success/15 text-brand-success rounded-full text-[11px] font-semibold border border-brand-success/30 flex items-center gap-1">
                  <Music className="w-3 h-3" /> Track
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 flex items-center justify-end gap-3">
          
          <div className="hidden sm:flex gap-3">
            <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
              <DialogTrigger render={
                <Button variant="secondary" size="lg" className="h-10 rounded-xl px-5 font-semibold text-sm hover:scale-105 transition-transform active:scale-95 shadow-sm">
                  Partajează
                </Button>
              } />
              <DialogContent className="sm:max-w-md rounded-panel border-border bg-background">
                <DialogHeader>
                  <DialogTitle className="font-heading text-xl">Partajează Setlist-ul</DialogTitle>
                </DialogHeader>
                <div className="py-4 space-y-4">
                  <div className="space-y-2">
                    <Label className="text-muted-foreground font-medium">Link partajare (View-Only)</Label>
                    <div className="flex gap-2">
                      <Input readOnly value="https://setlistmaster.app/s/8f92a1b" className="bg-muted border-border text-foreground h-12 rounded-lg" />
                      <Button variant="secondary" className="h-12 px-6 rounded-lg font-bold" onClick={() => { alert('Copiat!'); setIsShareOpen(false); }}>Copiază</Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-brand-accent/10 text-brand-accent rounded-xl text-sm font-medium border border-brand-accent/20">
                    <Share className="w-5 h-5 flex-shrink-0" />
                    Orice membru al echipei cu acest link va putea vizualiza acest program în Modul Live.
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={isExportOpen} onOpenChange={(open) => { if(!open) handleCloseExport(); else setIsExportOpen(true); }}>
              <DialogTrigger render={
                <Button variant="default" size="lg" className="h-10 rounded-xl px-5 font-bold text-sm bg-brand-accent text-white hover:bg-brand-accent/90 hover:shadow-glow-accent hover:-translate-y-0.5 transition-all active:scale-95">
                  <Download className="w-4 h-4 mr-2" />
                  Export PDF
                </Button>
              } />
              <DialogContent className={cn("rounded-panel border-border bg-background", pdfPreviewUrl ? "max-w-4xl w-[90vw] h-[90vh] flex flex-col" : "")}>
                <DialogHeader>
                  <DialogTitle className="font-heading text-xl">{pdfPreviewUrl ? 'Previzualizare Document PDF' : 'Exportă Setlist în PDF'}</DialogTitle>
                </DialogHeader>
                
                {!pdfPreviewUrl ? (
                  <>
                    <div className="py-6 space-y-4">
                      <Label className="flex items-center gap-3 cursor-pointer p-4 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                        <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-border text-brand-accent bg-background focus:ring-brand-accent" />
                        <span className="font-medium text-base">Include Notițele și Straturile Desenate (Whiteboard)</span>
                      </Label>
                      <Label className="flex items-center gap-3 cursor-pointer p-4 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                        <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-border text-brand-accent bg-background focus:ring-brand-accent" />
                        <span className="font-medium text-base">Include Acordurile Peste Versuri</span>
                      </Label>
                    </div>
                    <DialogFooter className="gap-2">
                      <Button variant="ghost" className="h-12 rounded-xl px-6" onClick={handleCloseExport} disabled={isExporting}>
                        Anulează
                      </Button>
                      <Button className="h-12 rounded-xl px-8 bg-foreground text-background hover:bg-foreground/90 font-bold text-base" onClick={handleExportPDF} disabled={isExporting}>
                        {isExporting ? 'Se generează...' : 'Generează Previzualizare'}
                      </Button>
                    </DialogFooter>
                  </>
                ) : (
                  <>
                    <div className="flex-1 w-full bg-black rounded-xl border border-border overflow-hidden my-4 relative shadow-inner">
                      <iframe 
                        src={pdfPreviewUrl} 
                        className="w-full h-full border-none"
                        title="PDF Preview"
                      />
                    </div>
                    <DialogFooter>
                      <Button variant="ghost" className="h-12 rounded-xl" onClick={() => setPdfPreviewUrl(null)}>
                        Înapoi
                      </Button>
                      <Button 
                        onClick={handleUploadToPco} 
                        disabled={isUploadingToPco}
                        className="h-12 rounded-xl px-6 bg-[#161616] hover:bg-[#2a2a2a] text-white border border-[#333] font-bold shadow-sm transition-colors"
                      >
                        {isUploadingToPco ? 'Se Trimite...' : 'Trimite către PCO'}
                      </Button>
                      <Button onClick={handleDownloadPDF} className="h-12 rounded-xl px-8 bg-brand-success hover:bg-brand-success/90 text-white font-bold shadow-glow-accent">
                        Descarcă Local (.pdf)
                      </Button>
                    </DialogFooter>
                  </>
                )}
              </DialogContent>
            </Dialog>
          </div>

          {/* Mobile More Actions Menu */}
          <div className="sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger render={
                <Button variant="secondary" size="icon" className="h-10 w-10 rounded-xl">
                  <MoreVertical className="w-5 h-5" />
                </Button>
              } />
              <DropdownMenuContent align="end" className="w-48 rounded-xl border-border bg-background p-2">
                <DropdownMenuItem className="h-12 font-medium rounded-lg" onSelect={() => setIsShareOpen(true)}>
                  <Share className="w-4 h-4 mr-2" /> Partajează
                </DropdownMenuItem>
                <DropdownMenuItem className="h-12 font-medium rounded-lg text-brand-accent" onSelect={() => setIsExportOpen(true)}>
                  <Download className="w-4 h-4 mr-2" /> Export PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

        </div>
      </div>
    </div>
  )
}
