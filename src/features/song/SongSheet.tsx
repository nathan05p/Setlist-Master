'use client'

import { useId } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong } from '@/domain/model'
import { useLibraryStore } from '@/store/useLibraryStore'
import { SongChart } from './SongChart'
import { SongBasics, SongDetails } from './SongDetails'
import { SongUses } from './SongUses'
import { saveSong } from './saveSong'
import { sheetTexts as t } from './texts'

interface SongSheetProps {
  songId: string
  /** The row it is opened in. The row shows its own title, key and tempo, so the sheet leaves them out. */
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
    return (
      <div>
        <SongNotes song={song} label={t.songNotes} />
        <SongChart song={song} steps={item?.kind === 'song' ? item.transpose : 0} />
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

function SongNotes({ song, label }: { song: LibrarySong; label: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-extrabold text-[#6E5A28]">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={song.notes}
        onChange={(e) => saveSong(song.id, { notes: e.target.value })}
        placeholder={t.notesExample}
        className="block min-h-[92px] w-full resize-y rounded-2xl border border-[#D9CCA8] bg-[#F9F4E6] px-4 py-3 text-[16px] leading-relaxed [field-sizing:content] placeholder:text-[#6E6240]"
      />
    </div>
  )
}
