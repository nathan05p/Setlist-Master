'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import type Konva from 'konva'
import { Layer, Stage } from 'react-konva'
import { Download, FileText, LayoutGrid, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { BoardLayerNode } from '@/components/canvas/BoardLayerNode'
import { useBoardProgram } from '@/hooks/use-board-program'
import { useCanvasStore } from '@/store/useCanvasStore'
import { usePcoStore } from '@/store/usePcoStore'
import { createBoardPdf, type PdfOptions } from '@/lib/boardPdf'
import { isOnPages } from '@/lib/boardPages'
import { createChordLabeler, type LiveProgram } from '@/lib/boardSongs'
import { downloadBlob, toFileName } from '@/lib/fileName'
import { uploadToPco } from '@/lib/pcoApi'
import { cn } from '@/lib/utils'

interface ExportPdfDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenPcoDashboard: () => void
  onOpenChordPro: () => void
}

interface Result {
  blob: Blob
  url: string
  pages: number
}

const PAGES = {
  id: 'pages' as const,
  label: 'Foile de pe tablă',
  hint: 'Exact foile A4 pe care le vezi pe tablă',
  icon: LayoutGrid,
}
const LAYOUTS = [
  {
    id: 'songs' as const,
    label: 'Piesă cu piesă',
    hint: 'Fiecare piesă începe pe pagina ei, în ordinea din program',
    icon: FileText,
  },
  {
    id: 'board' as const,
    label: 'Toată tabla',
    hint: 'O singură pagină cu așezarea de pe tablă',
    icon: LayoutGrid,
  },
]

export default function ExportPdfDialog({
  open,
  onOpenChange,
  onOpenPcoDashboard,
  onOpenChordPro,
}: ExportPdfDialogProps) {
  const { boardId, title, songs, labelContext, buildProgram } = useBoardProgram()
  const isPages = useCanvasStore((s) => isOnPages(s.layers.filter((l) => l.song_id === boardId)))
  const layouts = isPages ? [PAGES, LAYOUTS[0]] : LAYOUTS
  const currentPlanId = usePcoStore((s) => s.currentPlanId)

  const [chosen, setOptions] = useState<Partial<Pick<PdfOptions, 'layout'>> & Omit<PdfOptions, 'layout'>>({
    includeNotes: true,
    includeChords: true,
  })
  const options: PdfOptions = { ...chosen, layout: (layouts.find((l) => l.id === chosen.layout) ?? layouts[0]).id }
  const [printing, setPrinting] = useState<LiveProgram | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [upload, setUpload] = useState<{ status: 'sending' | 'done' | 'failed'; message: string } | null>(null)
  const printLayerRef = useRef<Konva.Layer>(null)
  const fileName = toFileName(title, 'pdf')

  const reset = () => {
    setResult((r) => {
      if (r) URL.revokeObjectURL(r.url)
      return null
    })
    setError(null)
    setUpload(null)
  }

  const close = () => {
    onOpenChange(false)
    setPrinting(null)
    reset()
  }

  const labelOf = useMemo(
    () => printing && createChordLabeler(printing.layers, labelContext),
    [printing, labelContext]
  )

  // Runs once the off-screen copy of the board below has been drawn
  useEffect(() => {
    if (!printing || !printLayerRef.current) return
    let cancelled = false
    createBoardPdf(printLayerRef.current, title, printing, songs, options)
      .then(({ blob, pages }) => {
        if (!cancelled) setResult({ blob, pages, url: URL.createObjectURL(blob) })
      })
      .catch((e: unknown) => {
        console.error('Exportul PDF a eșuat', e)
        if (!cancelled) setError(e instanceof Error ? e.message : 'PDF-ul nu a putut fi creat.')
      })
      .finally(() => {
        if (!cancelled) setPrinting(null)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printing])

  const handleGenerate = () => {
    reset()
    setPrinting(buildProgram(options.layout === 'pages' ? 'pages' : 'free'))
  }

  const handleUpload = async () => {
    if (!result) return
    if (!currentPlanId) {
      onOpenPcoDashboard()
      return
    }
    setUpload({ status: 'sending', message: 'Se trimite…' })
    try {
      await uploadToPco(result.blob, fileName, currentPlanId)
      setUpload({ status: 'done', message: `„${fileName}” a ajuns în Planning Center.` })
    } catch (e) {
      setUpload({
        status: 'failed',
        message: e instanceof Error ? e.message : 'Trimiterea către Planning Center a eșuat.',
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        className={cn(
          'max-h-[calc(100dvh-24px)] max-sm:w-[calc(100vw-24px)]',
          result ? 'h-[88dvh] w-[92vw] max-w-4xl grid-rows-[auto_1fr_auto]' : 'max-w-lg overflow-y-auto'
        )}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="text-lg font-extrabold">
            {result ? fileName : 'Exportă în PDF'}
          </DialogTitle>
          <DialogDescription>
            {result
              ? `${result.pages} ${result.pages === 1 ? 'pagină' : 'pagini'} A4`
              : `„${title}”, pe foaie albă A4, gata de tipărit.`}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="flex min-h-0 flex-col gap-3">
            <iframe
              src={result.url}
              title={`Previzualizare ${fileName}`}
              className="min-h-0 w-full flex-1 rounded-2xl border border-border bg-[#E9E7E0]"
            />
            {upload && (
              <p
                role={upload.status === 'failed' ? 'alert' : 'status'}
                className={cn(
                  'rounded-xl px-4 py-3 text-[13px] font-medium',
                  upload.status === 'failed'
                    ? 'bg-[#F7E9E5] text-[#7A2B20]'
                    : 'bg-[#EAEFE9] text-[#36432F]'
                )}
              >
                {upload.message}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <fieldset disabled={!!printing}>
              <legend className="mb-2 text-sm font-bold">Așezare în pagină</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {layouts.map(({ id, label, hint, icon: Icon }) => (
                  <label
                    key={id}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                      options.layout === id
                        ? 'border-[#1F1F1D] bg-secondary'
                        : 'border-border hover:bg-secondary/60'
                    )}
                  >
                    <input
                      type="radio"
                      name="pdf-layout"
                      className="sr-only"
                      checked={options.layout === id}
                      onChange={() => setOptions((o) => ({ ...o, layout: id }))}
                    />
                    <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <span className="block text-sm font-bold">{label}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                        {hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={!!printing} className="space-y-1">
              <legend className="mb-1 text-sm font-bold">Conținut</legend>
              {(
                [
                  ['includeChords', 'Acorduri'],
                  ['includeNotes', 'Notițe, forme și desene de pe tablă'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={options[key]}
                    onChange={(e) => setOptions((o) => ({ ...o, [key]: e.target.checked }))}
                    className="h-5 w-5 accent-[#1F1F1D]"
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            {error && (
              <p role="alert" className="rounded-xl bg-[#F7E9E5] px-4 py-3 text-[13px] font-medium text-[#7A2B20]">
                {error}
              </p>
            )}

            <p className="text-[13px] text-muted-foreground">
              Ai nevoie de versuri și acorduri ca text?{' '}
              <button
                type="button"
                className="font-bold text-foreground underline underline-offset-4"
                onClick={() => {
                  close()
                  onOpenChordPro()
                }}
              >
                Trimite ChordPro în Planning Center
              </button>
            </p>
          </div>
        )}

        <DialogFooter>
          {result ? (
            <>
              <Button variant="ghost" className="h-11 rounded-xl px-4 font-bold" onClick={reset}>
                Schimbă opțiunile
              </Button>
              <Button
                variant="outline"
                className="h-11 rounded-xl px-4 font-bold"
                disabled={upload?.status === 'sending' || upload?.status === 'done'}
                onClick={handleUpload}
              >
                Trimite în Planning Center
              </Button>
              <Button
                className="h-11 rounded-xl px-5 font-bold"
                onClick={() => downloadBlob(result.blob, fileName)}
              >
                <Download /> Descarcă
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" className="h-11 rounded-xl px-4 font-bold" onClick={close}>
                Renunță
              </Button>
              <Button
                className="h-11 min-w-[148px] rounded-xl px-5 font-bold"
                disabled={!!printing}
                onClick={handleGenerate}
              >
                {printing ? <Loader2 className="animate-spin" /> : null}
                {printing ? 'Se creează…' : 'Creează PDF-ul'}
              </Button>
            </>
          )}
        </DialogFooter>

        {printing && labelOf && (
          <div aria-hidden="true" className="absolute h-px w-px overflow-hidden opacity-0">
            <Stage width={1} height={1} listening={false}>
              <Layer ref={printLayerRef}>
                {printing.layers.map((layer) => (
                  <BoardLayerNode
                    key={layer.id}
                    layer={layer}
                    isDark={false}
                    isPrint
                    label={layer.type === 'CHORD' || layer.type === 'TEXT' ? labelOf(layer) : undefined}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
