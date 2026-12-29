import { useId, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { newSongRow } from '@/data/songRows'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong, Program } from '@/domain/model'
import { normalizeTitle } from '@/domain/program'
import { findSongs } from '@/domain/songSearch'
import { FIELD, LABEL } from '@/features/song/field'
import { cn } from '@/lib/utils'
import { newSong, useLibraryStore } from '@/store/useLibraryStore'
import { KeyFact } from './SongRow'
import { addTexts as t } from './texts'

interface AddSongDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  program: Program
  onAdded: (itemId: string, isNew: boolean) => void
}

export function AddSongDialog({ open, onOpenChange, ...rest }: AddSongDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // At the top, so that the keyboard of a phone does not cover the list
        className="top-4 flex max-h-[min(620px,calc(100dvh-2rem))] w-[calc(100%-1.5rem)] max-w-[480px] translate-y-0 flex-col gap-4 bg-[#FAF9F6] p-5 sm:top-[10dvh] sm:p-6"
        closeButtonClassName="right-3 top-3 size-11 rounded-xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em]">
            {t.songTitle}
          </DialogTitle>
        </DialogHeader>
        <SongChoice {...rest} />
      </DialogContent>
    </Dialog>
  )
}

/** A field with the songs that match under it; the arrows choose one and Enter adds it. */
function SongChoice({ program, onAdded }: Pick<AddSongDialogProps, 'program' | 'onAdded'>) {
  const id = useId()
  const songs = useLibraryStore((s) => s.songs)
  const programs = useProgramStore((s) => s.programs)
  const [query, setQuery] = useState('')
  // None until something is written, so that Enter does not add the first song by accident
  const [active, setActive] = useState(-1)
  const isAdded = useRef(false)

  const written = query.trim()
  const found = useMemo(() => findSongs(songs, programs, query), [songs, programs, query])
  // The key each one would be added in
  const rows = useMemo(() => new Map(found.map((s) => [s.id, newSongRow(s)])), [found])
  const present = new Set(program.items.map((i) => (i.kind === 'song' ? i.songId : '')))
  const canCreate = !!written && !songs.some((s) => normalizeTitle(s.title) === normalizeTitle(written))
  const count = found.length + (canCreate ? 1 : 0)
  const optionId = (i: number) => `${id}-option-${i}`

  const add = (song: LibrarySong, isNew = false) => {
    // The list is still there while the window closes, and can be pressed again
    if (isAdded.current) return
    isAdded.current = true
    const row = newSongRow(song)
    useProgramStore.getState().addItems(program.id, [row])
    onAdded(row.id, isNew)
  }
  const create = () => {
    if (isAdded.current) return
    const { addSong } = useLibraryStore.getState()
    const songId = addSong(newSong({ title: written }))
    add(useLibraryStore.getState().songs.find((s) => s.id === songId)!, true)
  }
  const choose = (i: number) => {
    if (found[i]) add(found[i])
    else if (canCreate && i === found.length) create()
  }
  const highlight = (i: number) => {
    setActive(i)
    document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' })
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (count) highlight(e.key === 'ArrowDown' ? (active + 1) % count : (Math.max(active, 0) - 1 + count) % count)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(active)
    }
  }

  return (
    <>
      <div>
        <label htmlFor={`${id}-search`} className={LABEL}>
          {t.search}
        </label>
        <input
          id={`${id}-search`}
          autoFocus
          autoComplete="off"
          role="combobox"
          aria-expanded={count > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={active >= 0 && count ? optionId(active) : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(e.target.value.trim() ? 0 : -1)
          }}
          onKeyDown={onKeyDown}
          className={FIELD}
        />
      </div>
      {count === 0 ? (
        <p className="pb-2 text-[15px] text-[#5C5A54]">{t.noSongs}</p>
      ) : (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={t.results}
          className="-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {found.map((song, i) => (
            <Option key={song.id} id={optionId(i)} isActive={i === active} onChoose={() => choose(i)} onPoint={() => setActive(i)}>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{song.title}</span>
                {(song.arrangement || present.has(song.id)) && (
                  <span className="block text-[14px] text-[#5C5A54] [overflow-wrap:anywhere]">
                    {[song.arrangement, present.has(song.id) && t.already].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              <KeyFact song={song} steps={rows.get(song.id)!.transpose} />
            </Option>
          ))}
          {canCreate && (
            <Option
              id={optionId(found.length)}
              isActive={active === found.length}
              onChoose={create}
              onPoint={() => setActive(found.length)}
            >
              <Plus aria-hidden="true" className="h-5 w-5 shrink-0 text-[#354659]" />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{t.create(written)}</span>
                <span className="block text-[14px] text-[#5C5A54]">{t.createHint}</span>
              </span>
            </Option>
          )}
        </ul>
      )}
    </>
  )
}

interface OptionProps {
  id: string
  isActive: boolean
  onChoose: () => void
  onPoint: () => void
  children: React.ReactNode
}

/** The focus stays in the field, so the keyboard works there and not here */
function Option({ id, isActive, onChoose, onPoint, children }: OptionProps) {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <li
      id={id}
      role="option"
      aria-selected={isActive}
      onClick={onChoose}
      onMouseMove={onPoint}
      className={cn(
        'flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2',
        isActive && 'bg-[#E4E9EF]'
      )}
    >
      {children}
    </li>
  )
}
