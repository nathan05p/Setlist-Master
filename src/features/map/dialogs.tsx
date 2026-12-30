'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Link2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { showToast } from '@/components/ui/feedback'
import { newId, useProgramStore } from '@/data/useProgramStore'
import type { Hub, Wire } from '@/domain/map'
import type { LibrarySong, Program } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { programHref } from '@/features/shell/routes'
import { cn } from '@/lib/utils'
import { useMapStore } from '@/store/useMapStore'
import { mapTexts as t } from './texts'

const SHEET = 'max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[460px] gap-4 overflow-y-auto bg-[#FAF9F6]'
const TITLE = 'pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]'
const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] font-bold transition-colors hover:bg-[#ECE9E2] disabled:cursor-default disabled:hover:bg-transparent'

interface LinkDialogProps {
  program: Program
  hubs: Hub[]
  wires: Wire[]
  nameOf: (hub: Hub) => string
  onClose: () => void
}

/** The same as pulling wires, for a keyboard or a crowded map. */
export function LinkDialog({ program, hubs, wires, nameOf, onClose }: LinkDialogProps) {
  const { link, unlink } = useMapStore.getState()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={SHEET} closeButtonClassName="right-3 top-3 size-11 rounded-xl">
        <DialogHeader>
          <DialogTitle className={TITLE}>{t.linkTitle(program.title)}</DialogTitle>
          <DialogDescription className="text-[14px] text-[#5C5A54]">{t.linkText}</DialogDescription>
        </DialogHeader>
        <ul>
          {hubs
            .filter((hub) => hub.kind !== 'undated')
            .map((hub) => {
              const wire = wires.find((w) => w.from === hub.id && w.to === program.id)
              return (
                <li key={hub.id}>
                  <button
                    type="button"
                    aria-pressed={!!wire}
                    disabled={!!wire && !wire.isOwn}
                    onClick={() => (wire ? unlink : link)(hub.id, program.id)}
                    className={ROW}
                  >
                    <Link2 aria-hidden="true" className={cn('h-4 w-4', wire ? 'text-[#354659]' : 'text-[#A9A69B]')} />
                    <span className="min-w-0 flex-1 truncate">{nameOf(hub)}</span>
                    {wire && !wire.isOwn && <span className="text-[13px] font-medium text-[#5C5A54]">{t.byDate}</span>}
                    {wire && <Check aria-hidden="true" className="h-4 w-4 text-[#354659]" />}
                  </button>
                </li>
              )
            })}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

interface SongsDialogProps {
  from: Program
  /** Chosen already when a wire was pulled to it */
  to: Program | null
  programs: Program[]
  songs: LibrarySong[]
  onClose: () => void
}

/** Takes songs of a program into another one, as they are played in the first. */
export function SongsDialog({ from, to, programs, songs, onClose }: SongsDialogProps) {
  const router = useRouter()
  const others = programs.filter((p) => p.id !== from.id)
  const [toId, setToId] = useState(to?.id ?? others[0]?.id ?? '')
  const target = others.find((p) => p.id === toId)
  const rows = songsForProgram(from, songs)
  const isThere = (songId: string) => !!target?.items.some((i) => i.kind === 'song' && i.songId === songId)
  const [chosen, setChosen] = useState<string[]>([])

  const send = () => {
    if (!target) return
    const items = rows
      .filter(({ item }) => chosen.includes(item.id))
      .map(({ item }) => {
        const copy = { ...item, id: newId() }
        delete copy.pcoItemId
        return copy
      })
    useProgramStore.getState().addItems(target.id, items)
    showToast(t.sent(items.length, target.title), {
      action: { label: t.open, onClick: () => router.push(programHref(target.id, target.lastView)) },
    })
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={SHEET} closeButtonClassName="right-3 top-3 size-11 rounded-xl">
        <DialogHeader>
          <DialogTitle className={TITLE}>{t.songsTitle(from.title)}</DialogTitle>
          <DialogDescription className="text-[14px] text-[#5C5A54]">
            {rows.length ? t.songsNote : t.noSongs(from.title)}
          </DialogDescription>
        </DialogHeader>
        {rows.length > 0 && (
          <>
            <label className="block text-[14px] font-bold">
              {t.songsTo}
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#C9C6BC] bg-white px-3 text-[15px] font-semibold"
              >
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <ul>
              {rows.map(({ item, song, key }) => {
                const isOn = chosen.includes(item.id)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isOn}
                      onClick={() => setChosen(isOn ? chosen.filter((id) => id !== item.id) : [...chosen, item.id])}
                      className={ROW}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2',
                          isOn ? 'border-[#354659] bg-[#354659] text-[#FAF9F6]' : 'border-[#8A877E]'
                        )}
                      >
                        {isOn && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{song.title}</span>
                      {isThere(song.id) && <span className="text-[13px] font-medium text-[#5C5A54]">{t.inThere}</span>}
                      <span className="w-8 text-right text-[#354659]">{key || '–'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button
              disabled={!chosen.length || !target}
              onClick={send}
              className="h-12 rounded-full px-6 text-[15px] font-bold hover:bg-[#354659]"
            >
              {t.send(chosen.length)}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
