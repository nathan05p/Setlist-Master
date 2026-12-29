'use client'

import { useId, useState } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong, SongItem } from '@/domain/model'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SongChart } from './SongChart'
import { SongBasics, SongDetails } from './SongDetails'
import { SongUses } from './SongUses'
import { saveSong } from './saveSong'
import { sheetTexts as t } from './texts'

interface SongSheetProps {
  songId: string
  /**
   * The row it is opened in. The row shows its own title, key and tempo, and links to this sheet for
   * the rest, so only the notes and the chart are left here. Needs `key={songId}`.
   */
  row?: { programId: string; itemId: string }
  onDelete?: () => void
}

/** Everything about one song, the same in Piese and in a program. */
export function SongSheet({ songId, row, onDelete = () => {} }: SongSheetProps) {
  const song = useLibraryStore((s) => s.songs.find((x) => x.id === songId))
  const item = useProgramStore((s) =>
    s.programs.find((p) => p.id === row?.programId)?.items.find((i) => i.id === row?.itemId)
  )
  if (!song) return null

  if (row) {
    if (item?.kind !== 'song') return null
    return (
      <div className="space-y-5">
        <div>
          <SongNotes song={song} label={t.songNotes} isShort />
          <DayNote programId={row.programId} item={item} />
        </div>
        <SongChart song={song} steps={item.transpose} isInRow />
      </div>
    )
  }

  return (
    <article className="rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-5 sm:p-8">
      <h1
        tabIndex={-1}
        className="text-balance text-[26px] font-extrabold leading-tight tracking-[-0.03em] outline-none [overflow-wrap:anywhere] sm:text-[30px]"
      >
        {song.title}
      </h1>
      {song.arrangement && (
        <p className="mt-1 text-[15px] text-[#5C5A54] [overflow-wrap:anywhere]">{song.arrangement}</p>
      )}
      <SongBasics song={song} />
      <div className="mt-7">
        <SongNotes song={song} label={t.myNotes} />
      </div>
      <SongChart song={song} steps={0} />
      <SongDetails song={song} />
      <SongUses song={song} onDelete={onDelete} />
    </article>
  )
}

const NOTE =
  'block w-full resize-y rounded-2xl px-4 py-3 text-[16px] leading-relaxed [field-sizing:content] placeholder:text-[#6E6240]'
const NOTE_LABEL = 'mb-1.5 block text-[15px] font-extrabold text-[#6E5A28]'

/** What is true only for the program the song is opened in; the field is there once it is asked for */
function DayNote({ programId, item }: { programId: string; item: SongItem }) {
  const id = useId()
  const [isAsked, setIsAsked] = useState(false)
  const write = (note: string) => useProgramStore.getState().updateItem(programId, item.id, { note })

  if (!item.note && !isAsked) {
    return (
      <button
        type="button"
        onClick={() => setIsAsked(true)}
        className="-ml-3 mt-0.5 h-11 rounded-xl px-3 text-[15px] font-bold text-[#6E5A28] transition-colors hover:bg-[#F1EAD6]"
      >
        {t.addDayNote}
      </button>
    )
  }
  return (
    <div className="mt-4">
      <label htmlFor={id} className={NOTE_LABEL}>
        {t.dayNote}
      </label>
      <textarea
        id={id}
        autoFocus={isAsked}
        rows={1}
        value={item.note}
        onChange={(e) => {
          // Emptied, it stays open for as long as the song does
          setIsAsked(true)
          write(e.target.value)
        }}
        placeholder={t.dayNoteExample}
        className={cn(NOTE, 'min-h-[50px] border border-dashed border-[#B59B5C] bg-[#FDFBF4]')}
      />
    </div>
  )
}

interface SongNotesProps {
  song: LibrarySong
  label: string
  isShort?: boolean
}

function SongNotes({ song, label, isShort = false }: SongNotesProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={NOTE_LABEL}>
        {label}
      </label>
      <textarea
        id={id}
        rows={isShort ? 1 : 3}
        value={song.notes}
        onChange={(e) => saveSong(song.id, { notes: e.target.value })}
        placeholder={t.notesExample}
        className={cn(NOTE, 'border border-[#D9CCA8] bg-[#F9F4E6]', isShort ? 'min-h-[50px]' : 'min-h-[92px]')}
      />
    </div>
  )
}
