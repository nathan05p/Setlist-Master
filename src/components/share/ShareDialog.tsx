'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Share2, TriangleAlert } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBoardProgram } from '@/hooks/use-board-program'
import { useCanvasStore } from '@/store/useCanvasStore'
import { downloadBlob, toFileName } from '@/lib/fileName'
import { encodeShared, getShareOrigin, LONG_LINK } from '@/lib/shareLink'

interface ShareDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type State =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error' }
  | { status: 'ready'; code: string; url: string; isReachable: boolean; songCount: number; hasAudio: boolean }

export function ShareDialog({ open, onOpenChange }: ShareDialogProps) {
  const { program: ofProgram, title, details, songs, song, currentRow, keyRows, buildProgram } = useBoardProgram()
  const { boardKey, boardTranspose, boardDisplayFormat } = useCanvasStore()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // The link is a snapshot, taken again every time the dialog opens
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setState({ status: 'loading' })
    setCopied(null)
    const program = buildProgram('free')
    if (program.layers.length === 0) {
      setState({ status: 'empty' })
      return
    }
    encodeShared({
      title,
      details,
      program,
      rows: keyRows,
      songs,
      // As they read here now, with the chosen song
      loose: {
        key: song ? song.original_key : boardKey,
        steps: currentRow?.item.transpose ?? (song ? song.transpose_steps : boardTranspose) ?? 0,
      },
      format: song?.display_format || boardDisplayFormat,
    })
      .then((code) => {
        if (cancelled) return
        const { origin, isReachable } = getShareOrigin()
        setState({
          status: 'ready',
          code,
          url: `${origin}/s#${code}`,
          isReachable,
          songCount: program.songs.length,
          hasAudio: program.layers.some((l) => l.type === 'AUDIO'),
        })
      })
      .catch((error) => {
        console.error('Linkul de partajare nu a putut fi creat', error)
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied('yes')
    } catch {
      // Clipboard access can be blocked; leave the link selected so Ctrl+C works
      inputRef.current?.select()
      setCopied('failed')
    }
  }

  const canUseSystemShare = typeof navigator !== 'undefined' && !!navigator.share

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-sm:w-[calc(100vw-24px)]">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-lg font-extrabold">Partajează „{title}”</DialogTitle>
          <DialogDescription>
            Cine primește linkul vede în Modul Live piesele, cu versuri și acorduri, și ce ai așezat pe
            tablă, fără cont și fără să poată modifica {ofProgram ? 'programul' : 'piesa'}. Notițele scrise la
            piese nu se trimit{ofProgram && ', nici momentele și tranzițiile'}.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4">
          {state.status === 'loading' && <p role="status">Se pregătește linkul…</p>}
          {state.status === 'empty' && (
            <p className="rounded-2xl bg-secondary p-4 leading-relaxed">
              {ofProgram
                ? 'Programul nu are încă nimic de partajat. Adaugă piese în program sau conținut pe tablă.'
                : 'Tabla piesei nu are încă nimic de partajat. Așază ceva pe ea.'}
            </p>
          )}
          {state.status === 'error' && (
            <p role="alert" className="rounded-2xl bg-[#F7E9E5] p-4 leading-relaxed text-[#7A2B20]">
              Linkul nu a putut fi creat în acest browser. Actualizează browserul sau trimite un
              PDF.
            </p>
          )}

          {state.status === 'ready' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="share-link">
                  Link ({state.songCount} {state.songCount === 1 ? 'piesă' : 'piese'})
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="share-link"
                    ref={inputRef}
                    readOnly
                    value={state.url}
                    onFocus={(e) => e.target.select()}
                    className="h-11 rounded-xl text-[13px]"
                  />
                  <Button className="h-11 min-w-[104px] rounded-xl font-bold" onClick={() => copy(state.url)}>
                    {copied === 'yes' ? <Check /> : <Copy />}
                    {copied === 'yes' ? 'Copiat' : 'Copiază'}
                  </Button>
                </div>
                <p role="status" className="text-[13px] text-muted-foreground empty:hidden">
                  {copied === 'failed' &&
                    'Browserul a blocat copierea. Linkul este selectat: apasă Ctrl+C.'}
                </p>
              </div>

              {!state.isReachable && (
                <p className="flex gap-3 rounded-2xl bg-[#F4EFDE] p-4 text-[13px] leading-relaxed text-[#5A4814]">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  Aplicația rulează local, deci linkul se deschide doar pe acest calculator. Pentru
                  echipă, folosește versiunea publicată a aplicației.
                </p>
              )}
              {state.url.length > LONG_LINK && (
                <p className="flex gap-3 rounded-2xl bg-[#F4EFDE] p-4 text-[13px] leading-relaxed text-[#5A4814]">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  Linkul este lung și unele aplicații de mesagerie îl pot tăia. Fișierul de mai jos
                  este mai sigur.
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {canUseSystemShare && (
                  <Button
                    variant="secondary"
                    className="h-11 rounded-xl px-4 font-bold"
                    onClick={() => navigator.share({ title, url: state.url }).catch(() => {})}
                  >
                    <Share2 /> Trimite prin…
                  </Button>
                )}
                <Button
                  variant="secondary"
                  className="h-11 rounded-xl px-4 font-bold"
                  onClick={() =>
                    downloadBlob(
                      new Blob([state.code], { type: 'text/plain' }),
                      toFileName(title, 'setlist')
                    )
                  }
                >
                  <Download /> Descarcă fișierul
                </Button>
              </div>

              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Linkul conține {ofProgram ? 'programul' : 'piesa'} așa cum arată acum. După modificări, trimite unul nou.
                {state.hasAudio && ' Înregistrările audio nu sunt incluse.'}
                {' '}Fișierul se deschide la {getShareOrigin().origin.replace(/^https?:\/\//, '')}/s.
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
