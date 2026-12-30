'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { normalizeTitle } from '@/domain/program'
import { songHref } from '@/features/shell/routes'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import { FIELD, LABEL } from './field'
import { useSongSearch } from './songSearchStore'
import { songsTexts as t } from './texts'

interface NewSongDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where to go with the new song; without it, to its sheet */
  onCreated?: (songId: string) => void
}

export function NewSongDialog({ open, onOpenChange, onCreated }: NewSongDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-[420px] gap-5 bg-[#FAF9F6]"
        closeButtonClassName="right-3 top-3 size-11 rounded-xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em]">
            {t.addTitle}
          </DialogTitle>
        </DialogHeader>
        <NewSongForm onClose={() => onOpenChange(false)} onCreated={onCreated} />
      </DialogContent>
    </Dialog>
  )
}

function NewSongForm({ onClose, onCreated }: { onClose: () => void } & Pick<NewSongDialogProps, 'onCreated'>) {
  const router = useRouter()
  const songs = useLibraryStore((s) => s.songs)
  const [title, setTitle] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const isCreated = useRef(false)

  const written = title.trim()
  const showError = isMissing && !written
  const isTaken = !!written && songs.some((s) => normalizeTitle(s.title) === normalizeTitle(written))

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    // The form is still there while the window closes, and can be sent again
    if (isCreated.current) return
    if (!written) {
      setIsMissing(true)
      inputRef.current?.focus()
      return
    }
    isCreated.current = true
    const id = useLibraryStore.getState().addSong(newSong({ title: written }))
    // The new song may not match what was searched for
    useSongSearch.setState({ query: '' })
    if (onCreated) onCreated(id)
    else router.push(songHref(id))
    onClose()
  }

  return (
    <form onSubmit={create} className="space-y-5">
      <div>
        <label htmlFor="song-title" className={LABEL}>
          {t.name}
        </label>
        <input
          ref={inputRef}
          id="song-title"
          autoFocus
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={showError}
          aria-describedby="song-title-note"
          className={FIELD}
        />
        <p
          id="song-title-note"
          role="status"
          className={showError ? 'mt-1.5 text-[14px] font-semibold text-[#A33E2F]' : 'mt-1.5 text-[14px] text-[#5C5A54]'}
        >
          {showError ? t.needsTitle : isTaken && t.sameTitle}
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" className="h-11 rounded-xl px-4 font-bold" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button type="submit" className="h-11 rounded-xl px-6 font-bold hover:bg-[#354659]">
          {t.create}
        </Button>
      </div>
    </form>
  )
}
