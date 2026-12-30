import { memo, useMemo } from 'react'
import Link from 'next/link'
import { ChevronRight, FileText } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { usePrefsStore } from '@/data/usePrefsStore'
import { chartSections, isRepeat, playedRows } from '@/domain/chart'
import { chordLabel } from '@/domain/key'
import type { LibrarySong, SongItem } from '@/domain/model'
import { songHref } from '@/features/shell/routes'
import { SongSheet } from '@/features/song/SongSheet'
import { transposeKeyName } from '@/lib/chordEngine'
import { KeyHint, openHint, RowKey } from './RowKey'
import { RowTempo } from './RowTempo'
import { songRowTexts as t, threadTexts } from './texts'
import { MENU_ITEM, ThreadRow, type RowProps } from './ThreadRow'

interface SongRowProps extends RowProps {
  item: SongItem
  song: LibrarySong
  order: number
  /** The key hint of the row was written in the plan, not in an old list */
  isFromPlan: boolean
}

/** Memoized: writing in the open song changes the program and the library, but not the other rows */
export const SongRow = memo(function SongRow({ item, song, order, isFromPlan, ...row }: SongRowProps) {
  const { programId } = row
  const note = firstLine(item.note) || firstLine(song.notes)
  const hint = openHint(item, song)

  return (
    <ThreadRow
      {...row}
      item={item}
      title={song.title}
      order={order}
      line={
        <>
          {note && <RowNote text={note} />}
          {hint && (
            <p className="mt-0.5 text-[14px] font-semibold text-[#354659]">
              {isFromPlan ? t.planHint(hint) : t.oldHint(hint)}
            </p>
          )}
        </>
      }
      facts={
        <div className="flex min-w-12 shrink-0 flex-col items-end text-right sm:w-auto sm:flex-row sm:items-baseline sm:gap-4">
          <Progression song={song} steps={item.transpose} />
          <KeyFact song={song} steps={item.transpose} />
          <span className="text-[14px] tabular-nums text-[#5C5A54] sm:w-[68px]">
            {(item.bpm ?? song.tempo) && (
              <>
                {item.bpm ?? song.tempo}
                <span className="sr-only sm:not-sr-only"> {t.bpmUnit}</span>
              </>
            )}
          </span>
        </div>
      }
      menu={
        <DropdownMenuItem render={<Link href={songHref(song.id)} />} className={MENU_ITEM}>
          <FileText aria-hidden="true" /> {threadTexts.sheet}
        </DropdownMenuItem>
      }
    >
      {hint && <KeyHint programId={programId} item={item} song={song} hint={hint} isFromPlan={isFromPlan} />}
      <div className="mb-5 flex flex-wrap items-start gap-x-7 gap-y-3">
        <RowKey programId={programId} item={item} song={song} />
        <RowTempo programId={programId} item={item} song={song} />
      </div>
      <SongSheet key={song.id} songId={song.id} row={{ programId, itemId: item.id }} />
      <Link
        href={songHref(song.id)}
        className="-ml-3 mt-3 inline-flex h-11 items-center gap-1 rounded-xl pl-3 pr-2 text-[15px] font-bold text-[#354659] transition-colors hover:bg-[#ECE9E2]"
      >
        {t.fullSheet}
        <ChevronRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </ThreadRow>
  )
})

/** The chords the song starts with, for remembering how it goes without opening it */
function Progression({ song, steps }: { song: LibrarySong; steps: number }) {
  const format = usePrefsStore((s) => s.format)
  const chords = useMemo(() => {
    for (const section of chartSections(song.chart)) {
      const played = playedRows(section).flat().filter((text) => !isRepeat(text))
      if (played.length) return played.slice(0, 5).map((chord) => chordLabel(chord, song.original_key, steps, format))
    }
    return []
  }, [song.chart, song.original_key, steps, format])
  if (!chords.length) return null
  return (
    <span aria-hidden="true" className="mr-5 hidden gap-3 font-mono text-[13px] font-medium text-[#6C6961] md:flex">
      {chords.map((chord, i) => (
        <span key={i}>{chord}</span>
      ))}
    </span>
  )
}

export const firstLine = (text: string) => text.trim().split('\n')[0]

export function RowNote({ text }: { text: string }) {
  return (
    <p className="mt-0.5 truncate text-[14px] font-medium text-[#6E5A28]">
      <span className="sr-only">{threadTexts.note}: </span>
      {text}
    </p>
  )
}

export function KeyFact({ song, steps }: { song: LibrarySong; steps: number }) {
  if (!song.original_key) {
    return (
      <span className="w-[68px] text-right text-[13px] leading-tight text-[#5C5A54] sm:w-auto sm:whitespace-nowrap">{t.noKey}</span>
    )
  }
  return <span className="text-[17px] font-extrabold text-[#354659]">{transposeKeyName(song.original_key, steps)}</span>
}
