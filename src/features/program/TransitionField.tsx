import { useState } from 'react'
import { useProgramStore } from '@/data/useProgramStore'
import { threadTexts as t } from './texts'

interface TransitionFieldProps {
  programId: string
  itemId: string
  /** The row it comes after */
  title: string
  value: string
  /** Offers to write one, where there is none */
  canAdd: boolean
}

/** What happens between this row and the next one. It hangs from the thread and moves with its row. */
export function TransitionField({ programId, itemId, title, value, canAdd }: TransitionFieldProps) {
  // Asked for, or being written: emptied to be written again, it must not go away
  const [isAsked, setIsAsked] = useState(false)
  const isShown = !!value || isAsked
  if (!isShown && !canAdd) return null

  return (
    <div className="relative pb-1 pl-[33px] pr-2 sm:pl-[41px]">
      <span
        aria-hidden="true"
        className="absolute left-5 top-0 h-[23px] w-[18px] rounded-bl-[12px] border-b-[1.5px] border-l-[1.5px] border-[#B9B5A8] sm:left-6 sm:w-[22px]"
      />
      {isShown ? (
        <textarea
          aria-label={t.transition(title)}
          autoFocus={isAsked}
          rows={1}
          value={value}
          onChange={(e) =>
            useProgramStore
              .getState()
              .updateItem(programId, itemId, { transitionAfter: e.target.value.replace(/\n/g, ' ') })
          }
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            e.currentTarget.blur()
          }}
          onFocus={() => setIsAsked(true)}
          onBlur={() => setIsAsked(false)}
          placeholder={t.transitionExample}
          className="block min-h-[46px] w-full resize-none rounded-xl border border-transparent bg-transparent px-3 py-[10px] text-[16px] leading-[1.5] text-[#4A4944] transition-colors [field-sizing:content] placeholder:text-[#6C6961] hover:border-[#C9C6BC] focus:border-[#354659] focus:bg-white sm:text-[15px]"
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsAsked(true)}
          className="h-11 rounded-xl px-3 text-[15px] font-bold text-[#354659] transition-colors hover:bg-[#E6E3DB]"
        >
          {t.addTransition}
        </button>
      )}
    </div>
  )
}
