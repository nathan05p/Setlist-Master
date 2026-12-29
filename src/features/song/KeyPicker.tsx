'use client'

import { useState } from 'react'
import { Popover } from '@base-ui/react/popover'
import { ChevronDown } from 'lucide-react'
import { KEY_CHOICES, semitonesBetween } from '@/domain/key'
import { cn } from '@/lib/utils'
import { keyTexts as t } from './texts'

const GROUPS = [
  { name: t.major, keys: KEY_CHOICES.slice(0, 12) },
  { name: t.minor, keys: KEY_CHOICES.slice(12) },
]

interface KeyPickerProps {
  /** '' when the key is unknown */
  value: string
  onPick: (key: string) => void
  /** What this key is, for the name of the button and of its window */
  label: string
  /** Only these, where the song can be moved but not turned from major to minor */
  keys?: string[]
}

/** A button with the key on it that opens all 24 keys, or the ones given. */
export function KeyPicker({ value, onPick, label, keys: only }: KeyPickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const groups = only ? [{ name: '', keys: only }] : GROUPS

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        aria-label={value ? `${label}: ${value}` : t.choose}
        className={cn(
          'inline-flex h-11 items-center justify-between gap-2 rounded-xl border bg-white pl-3.5 pr-3 font-bold transition-colors hover:border-[#354659]',
          value ? 'min-w-[88px] border-[#C9C6BC] text-[17px]' : 'border-[#354659] text-[15px] text-[#354659]'
        )}
      >
        {value || t.choose}
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[#5C5A54]" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" collisionPadding={12} className="z-50">
          <Popover.Popup className="w-[340px] max-w-[calc(100vw-24px)] origin-[var(--transform-origin)] rounded-2xl border border-[#DFDDD5] bg-[#FAF9F6] p-3 text-[#1A1A18] shadow-apple-card outline-none transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            {groups.map(({ name, keys }) => (
              <div key={name} role="group" aria-label={name || label} className="mt-3 first-of-type:mt-0">
                {name && (
                  <p aria-hidden="true" className="mb-1.5 px-1 text-[13px] font-semibold text-[#5C5A54]">
                    {name}
                  </p>
                )}
                <div className="grid grid-cols-6 gap-1.5">
                  {keys.map((key) => {
                    // The same key can be written in two ways, as C# and Db
                    const isCurrent = semitonesBetween(value, key) === 0
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          setIsOpen(false)
                          onPick(key)
                        }}
                        className={cn(
                          'h-11 rounded-xl text-[15px] font-bold transition-colors',
                          isCurrent ? 'bg-[#354659] text-[#FAF9F6]' : 'bg-[#ECE9E2] hover:bg-[#DFDDD5]'
                        )}
                      >
                        {key}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
