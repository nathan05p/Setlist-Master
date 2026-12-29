import { memo, useId, useState } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import { minutesOf, parseMinutes } from '@/domain/duration'
import type { MomentItem } from '@/domain/model'
import { FIELD, LABEL } from '@/features/song/field'
import { useDraft } from '@/features/song/useDraft'
import { cn } from '@/lib/utils'
import { firstLine, RowNote } from './SongRow'
import { momentTexts as t } from './texts'
import { ThreadRow, type RowProps } from './ThreadRow'

interface MomentRowProps extends RowProps {
  item: MomentItem
}

/** A part of the service that is not a song, like the sermon: a thin row on the thread. */
export const MomentRow = memo(function MomentRow({ item, ...row }: MomentRowProps) {
  const note = firstLine(item.note)
  return (
    <ThreadRow
      {...row}
      item={item}
      title={item.title}
      line={note && <RowNote text={note} />}
      facts={
        item.durationSec !== null && (
          <span className="shrink-0 whitespace-nowrap text-[14px] tabular-nums text-[#5C5A54]">
            {t.duration(minutesOf(item.durationSec))}
          </span>
        )
      }
    >
      <MomentFields programId={row.programId} item={item} />
    </ThreadRow>
  )
})

function MomentFields({ programId, item }: { programId: string; item: MomentItem }) {
  const id = useId()
  const [title, setTitle] = useState<string | null>(null)
  const write = (patch: Partial<Pick<MomentItem, 'title' | 'durationSec' | 'note'>>) =>
    useProgramStore.getState().updateItem(programId, item.id, patch)
  const saved = item.durationSec === null ? '' : String(minutesOf(item.durationSec))
  const minutes = useDraft(saved, (text) => {
    const durationSec = parseMinutes(text)
    if (durationSec !== undefined) write({ durationSec })
    return durationSec !== undefined
  })

  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
      <div>
        <label htmlFor={`${id}-title`} className={LABEL}>
          {t.title}
        </label>
        <input
          id={`${id}-title`}
          autoComplete="off"
          value={title ?? item.title}
          onChange={(e) => {
            setTitle(e.target.value)
            // Without a title the row could not be told from the others
            if (e.target.value.trim()) write({ title: e.target.value.trim() })
          }}
          onBlur={() => setTitle(null)}
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${id}-minutes`} className={LABEL}>
          {t.minutes}
        </label>
        <input
          id={`${id}-minutes`}
          inputMode="numeric"
          autoComplete="off"
          value={minutes.text}
          onChange={(e) => minutes.write(e.target.value)}
          onBlur={minutes.leave}
          aria-invalid={minutes.isWrong}
          aria-describedby={minutes.isWrong ? `${id}-wrong` : undefined}
          className={cn(FIELD, 'tabular-nums', minutes.isWrong && 'border-[#A33E2F]')}
        />
        {minutes.isWrong && (
          <p id={`${id}-wrong`} role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
            {t.minutesWrong}
          </p>
        )}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-note`} className="mb-1.5 block text-[15px] font-extrabold text-[#6E5A28]">
          {t.note}
        </label>
        <textarea
          id={`${id}-note`}
          rows={1}
          value={item.note}
          onChange={(e) => write({ note: e.target.value })}
          placeholder={t.noteExample}
          className="block min-h-[50px] w-full resize-y rounded-2xl border border-[#D9CCA8] bg-[#F9F4E6] px-4 py-3 text-[16px] leading-relaxed [field-sizing:content] placeholder:text-[#6E6240]"
        />
      </div>
    </div>
  )
}
