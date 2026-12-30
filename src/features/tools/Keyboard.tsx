'use client'

import { useEffect, useRef } from 'react'
import { Note } from '@tonaljs/tonal'
import { cn } from '@/lib/utils'

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

interface KeyboardProps {
  /** The C the keys start from */
  from: number
  octaves: number
  /** What is written on each key that belongs to the choice */
  marks: Map<number, string>
  sounding: Set<number>
  onPress: (midi: number) => void
}

/** The keys of a piano. The ones of the choice carry their name, the ones heard now light up. */
export function Keyboard({ from, octaves, marks, sounding, onPress }: KeyboardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const keys = Array.from({ length: octaves * 12 + 1 }, (_, i) => from + i)
  const whites = keys.filter((midi) => !isBlack(midi))
  const width = 100 / whites.length
  const first = marks.size ? Math.min(...marks.keys()) : null

  // On a phone not all the keys fit, so the first of the choice is brought in sight
  useEffect(() => {
    const box = ref.current
    if (!box || first === null || box.scrollWidth <= box.clientWidth) return
    const at = whites.findIndex((midi) => midi >= first)
    box.scrollTo({ left: (at / whites.length) * box.scrollWidth - 24, behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, from])

  const key = (midi: number) => ({
    type: 'button' as const,
    'aria-label': Note.fromMidi(midi),
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      onPress(midi)
    },
    // The pointer has already played it; this is for the keyboard
    onClick: (e: React.MouseEvent) => e.detail === 0 && onPress(midi),
  })
  const label = (midi: number, isDark: boolean) =>
    marks.has(midi) && (
      <span
        className={cn(
          'pointer-events-none flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[13px] font-extrabold transition-transform duration-200 motion-reduce:transition-none',
          sounding.has(midi) ? 'scale-110 bg-[#D9CCA8] text-[#1A1A18]' : isDark ? 'bg-[#8BA5BE] text-[#1A1A18]' : 'bg-[#354659] text-[#FAF9F6]'
        )}
      >
        {marks.get(midi)}
      </span>
    )

  return (
    <div ref={ref} className="overflow-x-auto rounded-[18px] bg-[#141413] p-2.5 pt-3 [scrollbar-width:none]">
      <div className="relative flex h-[190px] min-w-[560px] select-none sm:h-[220px]">
        {whites.map((midi) => (
          <button
            key={midi}
            {...key(midi)}
            className={cn(
              'relative flex flex-1 items-end justify-center rounded-b-[10px] border-x border-[#141413] pb-3 transition-[background-color,transform] duration-150 active:translate-y-0.5 motion-reduce:transition-none',
              sounding.has(midi) ? 'bg-[#F1E9D3]' : marks.has(midi) ? 'bg-[#E6EBF0]' : 'bg-[#FAF9F6] hover:bg-white'
            )}
          >
            {label(midi, false) ||
              (midi % 12 === 0 && (
                <span className="pointer-events-none text-[12px] font-semibold text-[#8A877E]">{Note.fromMidi(midi)}</span>
              ))}
          </button>
        ))}
        {keys.filter(isBlack).map((midi) => {
          const before = whites.filter((white) => white < midi).length
          return (
            <button
              key={midi}
              {...key(midi)}
              style={{ left: `${before * width - width * 0.31}%`, width: `${width * 0.62}%` }}
              className={cn(
                'absolute top-0 flex h-[60%] items-end justify-center rounded-b-[8px] pb-2 shadow-[0_6px_10px_-4px_rgba(0,0,0,0.6)] transition-[background-color,transform] duration-150 active:translate-y-0.5 motion-reduce:transition-none',
                sounding.has(midi) ? 'bg-[#5A4C2A]' : marks.has(midi) ? 'bg-[#354659]' : 'bg-[#262623] hover:bg-[#33332F]'
              )}
            >
              {label(midi, true)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
