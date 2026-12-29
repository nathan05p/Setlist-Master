'use client'

import { useId, useRef, useState } from 'react'
import { FileAudio } from 'lucide-react'
import { useProgramStore } from '@/data/useProgramStore'
import type { LibrarySong } from '@/domain/model'
import { programsUsing } from '@/domain/program'
import { bpmOfTaps, parseBpm } from '@/domain/tempo'
import { cn } from '@/lib/utils'
import { FIELD, LABEL, QUIET_BUTTON } from './field'
import { KeyPicker } from './KeyPicker'
import { saveSong } from './saveSong'
import { sheetTexts as t } from './texts'

const METERS = ['4/4', '3/4', '6/8', '2/4', '12/8', '5/4', '7/8']
const THEMES = ['Închinare', 'Laudă', 'Adorație', 'Imn', 'Acustic', 'Ritm']

/** Key, tempo and meter: what is asked first about a song */
export function SongBasics({ song }: { song: LibrarySong }) {
  const id = useId()
  const meter = song.time_signature ?? ''
  const isUsed = useProgramStore((s) => programsUsing(s.programs, song.id).length > 0)
  const hasChart = !!song.chart.trim()

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-4">
        <div className="w-full sm:w-auto">
          <span aria-hidden="true" className={LABEL}>
            {t.key}
          </span>
          <KeyPicker
            label={t.key}
            value={song.original_key}
            onPick={(original_key) => saveSong(song.id, { original_key })}
          />
        </div>
        <Tempo song={song} />
        <div>
          <label htmlFor={`${id}-meter`} className={LABEL}>
            {t.meter}
          </label>
          <select
            id={`${id}-meter`}
            value={meter}
            onChange={(e) => saveSong(song.id, { time_signature: e.target.value })}
            className={cn(FIELD, 'w-[92px] font-bold')}
          >
            {!meter && <option value="">{t.noMeter}</option>}
            {(METERS.includes(meter) || !meter ? METERS : [meter, ...METERS]).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>
      {(hasChart || isUsed) && (
        <p className="mt-2.5 text-[14px] text-[#5C5A54]">
          {hasChart && t.keyNote} {isUsed && t.keyInPrograms}
        </p>
      )}
    </>
  )
}

function Tempo({ song }: { song: LibrarySong }) {
  const id = useId()
  // What is written, while it differs from what is saved: a tempo is typed digit by digit
  const [draft, setDraft] = useState<string | null>(null)
  const [isLeft, setIsLeft] = useState(false)
  const taps = useRef<number[]>([])
  const saved = song.tempo?.toString() ?? ''
  const isWrong = isLeft && draft !== null && parseBpm(draft) === undefined

  const write = (text: string) => {
    const tempo = parseBpm(text)
    setDraft(text)
    setIsLeft(false)
    if (tempo !== undefined) saveSong(song.id, { tempo })
  }
  const leave = () => {
    setIsLeft(true)
    if (draft !== null && parseBpm(draft) !== undefined) setDraft(null)
  }
  const tap = () => {
    const now = performance.now()
    const last = taps.current[taps.current.length - 1] ?? 0
    // After a pause the taps belong to another count
    taps.current = [...(now - last < 3000 ? taps.current : []), now].slice(-8)
    const tempo = bpmOfTaps(taps.current)
    if (!tempo) return
    setDraft(null)
    saveSong(song.id, { tempo })
  }

  return (
    <div>
      <label htmlFor={`${id}-bpm`} className={LABEL}>
        {t.bpm}
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-bpm`}
          inputMode="numeric"
          autoComplete="off"
          value={draft ?? saved}
          onChange={(e) => write(e.target.value)}
          onBlur={leave}
          aria-invalid={isWrong}
          aria-describedby={isWrong ? `${id}-wrong` : undefined}
          className={cn(FIELD, 'w-[76px] font-bold tabular-nums', isWrong && 'border-[#A33E2F]')}
        />
        <button type="button" onClick={tap} title={t.tapHint} className={cn(QUIET_BUTTON, 'touch-manipulation px-4')}>
          {t.tap}
        </button>
      </div>
      {isWrong && (
        <p id={`${id}-wrong`} role="alert" className="mt-1.5 text-[14px] font-semibold text-[#A33E2F]">
          {t.bpmWrong}
        </p>
      )}
    </div>
  )
}

/** What is changed rarely: names, theme and the backing track */
export function SongDetails({ song }: { song: LibrarySong }) {
  const id = useId()
  const [title, setTitle] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const writeTitle = (text: string) => {
    setTitle(text)
    // A song without a title could not be found again
    if (text.trim()) saveSong(song.id, { title: text.trim() })
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="mt-9">
      <h2 id={`${id}-heading`} className="mb-3 text-[17px] font-extrabold">
        {t.details}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-title`} className={LABEL}>
            {t.title}
          </label>
          <input
            id={`${id}-title`}
            autoComplete="off"
            value={title ?? song.title}
            onChange={(e) => writeTitle(e.target.value)}
            onBlur={() => setTitle(null)}
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor={`${id}-arrangement`} className={LABEL}>
            {t.arrangement}
          </label>
          <input
            id={`${id}-arrangement`}
            autoComplete="off"
            placeholder={t.arrangementExample}
            value={song.arrangement ?? ''}
            onChange={(e) => saveSong(song.id, { arrangement: e.target.value })}
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor={`${id}-theme`} className={LABEL}>
            {t.theme}
          </label>
          <input
            id={`${id}-theme`}
            list={`${id}-themes`}
            autoComplete="off"
            placeholder={t.themeExample}
            value={song.theme ?? ''}
            onChange={(e) => saveSong(song.id, { theme: e.target.value })}
            className={FIELD}
          />
          <datalist id={`${id}-themes`}>
            {THEMES.map((theme) => (
              <option key={theme} value={theme} />
            ))}
          </datalist>
        </div>
      </div>

      <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold">
        <input
          type="checkbox"
          checked={song.has_track}
          onChange={(e) => saveSong(song.id, { has_track: e.target.checked })}
          className="h-5 w-5 accent-[#354659]"
        />
        {t.hasTrack}
      </label>
      {song.has_track && (
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <input
            ref={fileRef}
            type="file"
            accept=".mp3,.wav,.m4a"
            hidden
            onChange={(e) => {
              const [file] = e.target.files ?? []
              if (file) saveSong(song.id, { track_url: file.name })
              e.target.value = ''
            }}
          />
          {song.track_url && (
            <span className="inline-flex min-w-0 items-center gap-2 text-[15px] font-semibold">
              <FileAudio aria-hidden="true" className="h-4 w-4 shrink-0 text-[#354659]" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{song.track_url}</span>
            </span>
          )}
          <button type="button" onClick={() => fileRef.current?.click()} className={QUIET_BUTTON}>
            {song.track_url ? t.changeTrack : t.chooseTrack}
          </button>
          <p className="basis-full text-[14px] text-[#5C5A54]">{t.trackHint}</p>
        </div>
      )}
    </section>
  )
}
