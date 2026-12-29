'use client'

import { usePrefsStore } from '@/data/usePrefsStore'
import type { DisplayFormat } from '@/domain/model'
import { formatChord, parseChord } from '@/lib/chordEngine'
import { cn } from '@/lib/utils'
import { AccountPanel } from './AccountPanel'
import { CopySettings } from './CopySettings'
import { settingsTexts as t } from './texts'

const FORMATS: DisplayFormat[] = ['letters', 'nashville', 'solfege']
const EXAMPLE = ['D', 'A/C#', 'Bm', 'G'].map((chord) => parseChord(chord)!)

export function SettingsSection() {
  return (
    <>
      <h1 className="mb-6 text-[28px] font-extrabold tracking-[-0.03em]">{t.title}</h1>
      <AccountPanel />
      <NotationSettings />
      <CopySettings />
    </>
  )
}

function NotationSettings() {
  const { format, set } = usePrefsStore()

  return (
    <section aria-labelledby="notation" className="mt-9">
      <h2 id="notation" className="text-[17px] font-extrabold">
        {t.notation}
      </h2>
      <p className="mt-1 max-w-[65ch] text-[14px] leading-relaxed text-[#5C5A54]">{t.notationHint}</p>
      <div
        role="group"
        aria-labelledby="notation"
        className="mt-3 flex w-full rounded-full bg-[#ECE9E2] p-1 sm:w-fit"
      >
        {FORMATS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={format === id}
            onClick={() => set({ format: id })}
            className={cn(
              'h-11 flex-1 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-colors sm:flex-none',
              format === id ? 'bg-[#354659] text-[#FAF9F6]' : 'text-[#4A4944] hover:text-[#1A1A18]'
            )}
          >
            {t.formats[id]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-[#4A4944]">
        {t.example(EXAMPLE.map((chord) => formatChord(chord, 0, 'D', format)).join('  ·  '))}
      </p>
    </section>
  )
}
