import { downloadRawCopy } from '@/data/rawCopy'
import { RestoreCopy } from '@/features/more/RestoreCopy'
import { shellTexts as t } from './texts'

const BUTTON = 'h-11 rounded-full px-6 text-[14px] font-bold transition-colors'

/** Shown instead of any screen when the saved data cannot be opened. */
export function DataFailure({ message }: { message: string }) {
  return (
    <main className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div role="alert">
        <h1 className="text-[clamp(1.6rem,3vw,2.1rem)] font-extrabold tracking-[-0.03em]">
          {t.failedTitle}
        </h1>
        <p className="mx-auto mt-2 max-w-[52ch] text-[15px] leading-relaxed text-[#5C5A54]">
          {message} {t.failedHint}
        </p>
      </div>
      <div className="mt-6 flex max-w-[65ch] flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={downloadRawCopy}
          className={`${BUTTON} bg-[#1F1F1D] text-[#FAF9F6] hover:bg-[#354659]`}
        >
          {t.download}
        </button>
        <RestoreCopy programCount={null} onDownload={downloadRawCopy} />
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${BUTTON} bg-[#ECE9E2] text-[#1F1F1D] hover:bg-[#DFDDD5]`}
        >
          {t.retry}
        </button>
      </div>
    </main>
  )
}
