'use client'

import { Download } from 'lucide-react'
import { downloadBackup } from '@/data/backup'
import { useProgramStore } from '@/data/useProgramStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { COPY_BUTTON, RestoreCopy } from './RestoreCopy'
import { settingsTexts as t } from './texts'

/** Takes all the data out into a file and puts it back from one. */
export function CopySettings() {
  const programCount = useProgramStore((s) => s.programs.length)
  const songCount = useLibraryStore((s) => s.songs.length)

  return (
    <section aria-labelledby="copy" className="mt-10">
      <h2 id="copy" className="text-[17px] font-extrabold">
        {t.copy}
      </h2>
      <div className="mt-1 max-w-[65ch] space-y-2 text-[14px] leading-relaxed text-[#5C5A54]">
        <p>
          {t.onDevice(programCount, songCount)} {t.inside}
        </p>
        <p>{t.outside}</p>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={() => downloadBackup()}
          className={`${COPY_BUTTON} bg-[#1F1F1D] text-[#FAF9F6] hover:bg-[#354659]`}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          {t.download}
        </button>
        <RestoreCopy programCount={programCount} onDownload={() => downloadBackup()} />
      </div>
    </section>
  )
}
