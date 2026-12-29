'use client'

import { useEffect, useId, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { FileUp, PencilLine } from 'lucide-react'
import { confirmChange, showToast } from '@/components/ui/feedback'
import { usePrefsStore } from '@/data/usePrefsStore'
import { chartSections, withoutDirectives } from '@/domain/chart'
import type { LibrarySong } from '@/domain/model'
import { dropWindowEntry } from '@/hooks/use-back-to-close'
import { decodeText } from '@/lib/textFile'
import { cn } from '@/lib/utils'
import { useLibraryStore } from '@/store/useLibraryStore'
import { ChartView } from './ChartView'
import { QUIET_BUTTON } from './field'
import { saveSong } from './saveSong'
import { sheetTexts as t } from './texts'

// It brings the sound engine with it, which reading a song does not need
const SmartChordStudioModal = dynamic(
  () =>
    import('@/components/ui-custom/SmartChordStudioModal').then((m) => ({
      default: m.SmartChordStudioModal,
    })),
  { ssr: false }
)

const VIEWS = [
  { id: 'chords', label: t.chords },
  { id: 'full', label: t.full },
  { id: 'write', label: t.write },
] as const
type View = (typeof VIEWS)[number]['id']

interface SongChartProps {
  song: LibrarySong
  /** How far the song is moved where it is shown */
  steps: number
  /** Among the rows of a program, where there is no room for a heading */
  isInRow?: boolean
}

/** The chart to read by section or whole, to write as text, or to work on in the chord studio. */
export function SongChart({ song, steps, isInRow = false }: SongChartProps) {
  const id = useId()
  const Heading = isInRow ? 'h3' : 'h2'
  const format = usePrefsStore((s) => s.format)
  const sections = chartSections(withoutDirectives(song.chart))
  const hasChords = sections.some((s) => s.chords.length)
  const hasLines = sections.some((s) => s.lines.length)
  // Without a chart, the place to write one is what is needed
  const [view, setView] = useState<View>(() => (hasChords ? 'chords' : hasLines ? 'full' : 'write'))
  const [studio, setStudio] = useState<'unused' | 'open' | 'closed'>('unused')
  // The chart belongs to the song, so it is written as it is, not as it is heard here
  const keyNote = steps ? t.writtenIn(song.original_key) : undefined

  // Reloading closes the studio, but leaves the step in the history it was opened with
  useEffect(dropWindowEntry, [])

  return (
    <section aria-labelledby={`${id}-heading`} className={cn(!isInRow && 'mt-9')}>
      <Heading id={`${id}-heading`} className={isInRow ? 'sr-only' : 'mb-3 text-[17px] font-extrabold'}>
        {t.chart}
      </Heading>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t.views} className="flex w-full rounded-full bg-[#ECE9E2] p-1 sm:w-auto">
          {VIEWS.map(({ id: viewId, label }) => (
            <button
              key={viewId}
              type="button"
              aria-pressed={view === viewId}
              onClick={() => setView(viewId)}
              className={cn(
                'h-11 flex-1 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-colors sm:flex-none',
                view === viewId ? 'bg-[#354659] text-[#FAF9F6]' : 'text-[#4A4944] hover:text-[#1A1A18]'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStudio('open')}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1F1F1D] px-5 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659] sm:w-auto"
        >
          <PencilLine aria-hidden="true" className="h-4 w-4" />
          {t.editChords}
        </button>
      </div>

      <div className="mt-5">
        {view === 'write' ? (
          <>
            {keyNote && <p className="mb-3 text-[15px] font-semibold text-[#354659]">{keyNote}</p>}
            <ChartText song={song} />
          </>
        ) : !hasLines ? (
          <p className="text-[15px] text-[#5C5A54]">{t.noChart}</p>
        ) : view === 'chords' && !hasChords ? (
          <p className="text-[15px] text-[#5C5A54]">{t.onlyWords}</p>
        ) : (
          <ChartView chart={song.chart} songKey={song.original_key} steps={steps} format={format} mode={view} />
        )}
      </div>

      {studio !== 'unused' && (
        <SmartChordStudioModal
          open={studio === 'open'}
          onOpenChange={(open) => setStudio(open ? 'open' : 'closed')}
          songId={song.id}
          boardId={null}
          keyNote={keyNote}
        />
      )}
    </section>
  )
}

function ChartText({ song }: { song: LibrarySong }) {
  const id = useId()
  const fileRef = useRef<HTMLInputElement>(null)

  const importFile = async (file: File) => {
    const chart = decodeText(new Uint8Array(await file.arrayBuffer()))
    if (chart === null || !chart.trim()) {
      showToast(chart === null ? t.notText(file.name) : t.emptyFile(file.name), { tone: 'error' })
      return
    }
    const chartNow = () => useLibraryStore.getState().songs.find((s) => s.id === song.id)?.chart ?? ''
    const put = () => {
      const before = chartNow()
      saveSong(song.id, { chart })
      showToast(t.imported(file.name), {
        action: before.trim()
          ? {
              label: t.undo,
              // Not over something written since
              onClick: () => chartNow() === chart && saveSong(song.id, { chart: before }),
            }
          : undefined,
      })
    }
    if (chartNow().trim()) {
      confirmChange({
        title: t.replaceTitle,
        description: t.replaceText(file.name),
        confirmLabel: t.replace,
        onConfirm: put,
      })
    } else put()
  }

  return (
    <div>
      <textarea
        aria-label={t.text}
        aria-describedby={`${id}-hint`}
        value={song.chart}
        onChange={(e) => saveSong(song.id, { chart: e.target.value })}
        placeholder={t.textExample}
        spellCheck={false}
        rows={Math.max(12, song.chart.split('\n').length + 1)}
        // Chords written above words need letters of one width to stand over the right ones
        className="block min-h-[320px] w-full resize-y rounded-2xl [field-sizing:content] border border-[#C9C6BC] bg-white p-4 font-mono text-[16px] leading-[1.6] placeholder:text-[#6C6961] sm:text-[15px]"
      />
      <p id={`${id}-hint`} className="mt-2.5 max-w-[68ch] text-[14px] leading-relaxed text-[#5C5A54]">
        {t.textHint}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept=".txt,.cho,.chordpro"
        hidden
        onChange={(e) => {
          const [file] = e.target.files ?? []
          e.target.value = ''
          if (file) void importFile(file)
        }}
      />
      <button type="button" onClick={() => fileRef.current?.click()} className={cn(QUIET_BUTTON, 'mt-3')}>
        <FileUp aria-hidden="true" className="h-4 w-4" />
        {t.import}
      </button>
    </div>
  )
}
