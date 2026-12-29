import { useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { chooseKey, transposeTo } from '@/data/songKey'
import { useProgramStore } from '@/data/useProgramStore'
import { isKey, keysFrom, semitonesBetween } from '@/domain/key'
import type { LibrarySong, SongItem } from '@/domain/model'
import { KeyPicker } from '@/features/song/KeyPicker'
import { transposeKeyName } from '@/lib/chordEngine'
import { songRowTexts as t } from './texts'

const STEP =
  'flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECE9E2] text-[#1F1F1D] transition-colors hover:bg-[#DFDDD5]'

interface RowKeyProps {
  programId: string
  item: SongItem
  song: LibrarySong
}

/** The key the song is sung in here. The original one is only shown: it belongs to the song. */
export function RowKey({ programId, item, song }: RowKeyProps) {
  const original = song.original_key
  const target = { songId: song.id, programId, itemId: item.id }
  const pick = (key: string) => chooseKey(target, key)

  if (!original) return <KeyPicker label={t.key} value="" onPick={pick} />

  const keys = keysFrom(original)
  if (!keys.length) return <p className="py-2.5 text-[15px] text-[#5C5A54]">{t.unknownKey(original)}</p>

  return (
    <div role="group" aria-label={t.key} className="flex items-center gap-1.5">
      <button type="button" aria-label={t.down} onClick={() => transposeTo(target, item.transpose - 1)} className={STEP}>
        <Minus aria-hidden="true" className="h-4 w-4" />
      </button>
      <KeyPicker label={t.key} value={transposeKeyName(original, item.transpose)} keys={keys} onPick={pick} />
      <button type="button" aria-label={t.up} onClick={() => transposeTo(target, item.transpose + 1)} className={STEP}>
        <Plus aria-hidden="true" className="h-4 w-4" />
      </button>
      <span className="pl-1.5 text-[14px] text-[#5C5A54]">{t.original(original)}</span>
    </div>
  )
}

interface KeyHintProps extends RowKeyProps {
  hint: string
  isFromPlan: boolean
}

/** The hint of a row, while the row is not heard in that key already */
export function openHint(item: SongItem, song: LibrarySong): string | undefined {
  const { keyHint, transpose } = item
  if (!keyHint) return undefined
  const isHeard = isKey(keyHint) && semitonesBetween(transposeKeyName(song.original_key, transpose), keyHint) === 0
  return isHeard ? undefined : keyHint
}

/** The key the row will show once the hint is used, or null when it cannot be: the same note can have two names */
function keyAfter(hint: string, item: SongItem, song: LibrarySong): string | null {
  if (!isKey(hint)) return null
  // A song without a key takes the hint for its own, however the row is moved
  if (!song.original_key) return transposeKeyName(transposeKeyName(hint, -item.transpose), item.transpose)
  const steps = semitonesBetween(song.original_key, hint)
  return steps === null ? null : transposeKeyName(song.original_key, steps)
}

/** A key found in the old list or in the plan, which is not the one the song is in. Answered once. */
export function KeyHint({ programId, item, song, hint, isFromPlan }: KeyHintProps) {
  const says = isFromPlan ? t.planHint(hint) : t.oldHint(hint)
  const after = keyAfter(hint, item, song)
  const why = isKey(hint) ? t.otherMode(hint, song.original_key) : t.noSuchKey
  const ref = useRef<HTMLDivElement>(null)
  const answer = () => {
    // The pressed button goes away with the question
    ref.current?.closest('[data-row]')?.querySelector<HTMLElement>('[data-open-row]')?.focus({ preventScroll: true })
    useProgramStore.getState().updateItem(programId, item.id, { keyHint: undefined, keyHintFrom: undefined })
  }
  const button = 'h-11 rounded-full px-4 text-[14px] font-bold transition-colors'

  return (
    <div ref={ref} className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[#E4E9EF] py-2.5 pl-4 pr-2.5 text-[#28384A]">
      <p className="min-w-[200px] flex-1 text-[15px] font-semibold leading-snug">
        {says} {after ? t.useAsk(after) : why}
      </p>
      <div className="flex gap-1.5">
        {after && (
          <button
            type="button"
            onClick={() => {
              chooseKey({ songId: song.id, programId, itemId: item.id }, hint)
              answer()
            }}
            className={`${button} bg-[#354659] text-[#FAF9F6] hover:bg-[#28384A]`}
          >
            {t.use(after)}
          </button>
        )}
        <button type="button" onClick={answer} className={`${button} hover:bg-[#D3DBE4]`}>
          {after ? t.no : t.understood}
        </button>
      </div>
    </div>
  )
}
