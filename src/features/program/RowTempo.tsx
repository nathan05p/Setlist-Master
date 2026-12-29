import { useId } from 'react'
import { Metronome } from 'lucide-react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong, SongItem } from '@/domain/model'
import { BPM_MAX, BPM_MIN, parseBpm } from '@/domain/tempo'
import { useStageClick } from '@/features/live/useStageClick'
import { FIELD } from '@/features/song/field'
import { sheetTexts } from '@/features/song/texts'
import { useDraft } from '@/features/song/useDraft'
import { parseMeter } from '@/lib/click/songClick'
import { cn } from '@/lib/utils'
import { songRowTexts as t } from './texts'

interface RowTempoProps {
  programId: string
  item: SongItem
  song: LibrarySong
}

/** The tempo of the song in this program; an empty field goes back to the one of the song. */
export function RowTempo({ programId, item, song }: RowTempoProps) {
  const id = useId()
  const bpm = item.bpm ?? song.tempo
  const { text, isWrong, write, leave } = useDraft(bpm?.toString() ?? '', (written) => {
    const tempo = parseBpm(written)
    if (tempo === undefined) return false
    useProgramStore.getState().updateItem(programId, item.id, { bpm: tempo === song.tempo ? null : tempo })
    return true
  })

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <label htmlFor={id} className="sr-only">
          {t.bpm}
        </label>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="–"
          value={text}
          onChange={(e) => write(e.target.value)}
          onBlur={leave}
          aria-invalid={isWrong}
          aria-describedby={isWrong ? `${id}-wrong` : undefined}
          className={cn(FIELD, 'w-[68px] text-center text-[17px] font-bold tabular-nums', isWrong && 'border-[#A33E2F]')}
        />
        <span className="text-[14px] text-[#5C5A54]">
          {t.bpmUnit}
          {item.bpm !== null && song.tempo && `, ${t.songBpm(song.tempo)}`}
        </span>
        <RowClick bpm={bpm} meter={song.time_signature || '4/4'} />
      </div>
      {isWrong && (
        <p id={`${id}-wrong`} role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
          {sheetTexts.bpmWrong}
        </p>
      )}
      {!bpm && !isWrong && (
        <p id="click-off" className="mt-1.5 text-[14px] text-[#5C5A54]">
          {t.clickNeedsBpm}
        </p>
      )}
    </div>
  )
}

/** On its own, because it is drawn again on every beat */
function RowClick({ bpm, meter }: { bpm: number | null; meter: string }) {
  const { isPlaying, beat, toggle } = useStageClick({ bpm, meter, sound: true })
  const canPlay = !!bpm && bpm >= BPM_MIN && bpm <= BPM_MAX

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={!canPlay}
        aria-pressed={isPlaying}
        aria-describedby={bpm ? undefined : 'click-off'}
        className={cn(
          'ml-1 inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-bold transition-colors',
          isPlaying ? 'bg-[#354659] text-[#FAF9F6]' : 'bg-[#ECE9E2] hover:bg-[#DFDDD5]',
          !canPlay && 'cursor-not-allowed text-[#6C6961] hover:bg-[#ECE9E2]'
        )}
      >
        <Metronome aria-hidden="true" className="h-4 w-4" />
        {t.click}
      </button>
      {isPlaying && (
        <span aria-hidden="true" data-testid="beats" className="flex items-center gap-1.5 pl-1">
          {parseMeter(meter).accents.map((accent, i) => (
            <span
              key={i}
              className={cn(
                'h-2.5 w-2.5 rounded-full transition-[transform,opacity] duration-200 motion-reduce:transition-none',
                accent === 3 ? 'bg-[#354659]' : 'bg-[#6F8296]',
                i === beat ? 'scale-125' : 'opacity-30'
              )}
            />
          ))}
        </span>
      )}
    </>
  )
}
