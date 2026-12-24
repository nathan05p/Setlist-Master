'use client'

import React from 'react'
import { Note } from '@tonaljs/tonal'
import { cn } from '@/lib/utils'

interface PianoKeyboardProps {
  /** Notes with octaves currently highlighted as sounding (e.g. ['C4', 'E4', 'G4']) */
  activeNotes: string[]
  /** Static preview notes of the current selection (shown with softer tint) */
  selectedNotes: string[]
  /** Starting octave of the keyboard window */
  baseOctave?: number
  /** Clicking a key plays it directly */
  onKeyPress?: (note: string) => void
}

const WHITE_PATTERN = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const BLACK_OFFSETS: Record<string, { note: string; leftPercent: number }> = {
  C: { note: 'C#', leftPercent: 65 },
  D: { note: 'Eb', leftPercent: 65 },
  F: { note: 'F#', leftPercent: 65 },
  G: { note: 'Ab', leftPercent: 65 },
  A: { note: 'Bb', leftPercent: 65 },
}

export function PianoKeyboard({
  activeNotes,
  selectedNotes,
  baseOctave = 3,
  onKeyPress,
}: PianoKeyboardProps) {
  // Normalize all notes to MIDI numbers so C#4 and Db4 match accurately!
  const activeMidis = new Set(activeNotes.map((n) => Note.midi(n)).filter((m): m is number => m !== null))
  const selectedMidis = new Set(
    selectedNotes.map((n) => Note.midi(n)).filter((m): m is number => m !== null)
  )

  // Compute smart 2-octave + top C window so highlighted notes are always visible
  const allMidis = [...Array.from(selectedMidis), ...Array.from(activeMidis)]
  let startOct = baseOctave
  if (allMidis.length > 0) {
    const minMidi = Math.min(...allMidis)
    const minOct = Math.floor(minMidi / 12) - 1
    startOct = Math.max(2, Math.min(5, minOct))
  }

  const octaves = [startOct, startOct + 1]
  const whiteKeys: { note: string; midi: number; label: string; black?: { note: string; midi: number; label: string } }[] = []

  octaves.forEach((oct) => {
    WHITE_PATTERN.forEach((w) => {
      const full = `${w}${oct}`
      const midi = Note.midi(full) ?? 60
      const blackDef = BLACK_OFFSETS[w]
      const blackFull = blackDef ? `${blackDef.note}${oct}` : undefined
      const blackMidi = blackFull ? Note.midi(blackFull) ?? 61 : undefined
      whiteKeys.push({
        note: full,
        midi,
        label: w === 'C' ? `C${oct}` : w,
        black:
          blackDef && blackFull && blackMidi !== undefined
            ? { note: blackFull, midi: blackMidi, label: blackDef.note }
            : undefined,
      })
    })
  })

  // Add closing C at the end of the 2-octave keyboard
  const topC = `C${startOct + 2}`
  whiteKeys.push({ note: topC, midi: Note.midi(topC) ?? 84, label: topC })

  const displayList =
    selectedNotes.length > 0
      ? selectedNotes.map((n) => Note.pitchClass(n) || n).join('  -  ')
      : 'Alege o notă, gamă sau acord'

  return (
    <div className="space-y-2.5">
      {/* Keyboard Container */}
      <div className="relative w-full h-36 sm:h-40 rounded-2xl bg-[#2F312E] p-2 shadow-inner border border-[#3B3E36] select-none overflow-x-auto">
        <div className="relative flex h-full min-w-[440px]">
          {whiteKeys.map((wk) => {
            const isActive = activeMidis.has(wk.midi)
            const isSelected = selectedMidis.has(wk.midi)

            const isBlackActive = wk.black ? activeMidis.has(wk.black.midi) : false
            const isBlackSelected = wk.black ? selectedMidis.has(wk.black.midi) : false

            return (
              <div key={wk.note} className="relative flex-1 h-full px-[1.5px]">
                {/* White Key */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault()
                    onKeyPress?.(wk.note)
                  }}
                  aria-label={`Notă ${wk.note}`}
                  className={cn(
                    'w-full h-full rounded-b-xl border border-[#D8DAD3] flex flex-col items-center justify-end pb-2 transition-all duration-100 active:scale-[0.98] touch-none',
                    isActive
                      ? 'bg-[#F55D3E] text-white border-[#E04D2F] shadow-[inset_0_-4px_12px_rgba(0,0,0,0.2)]'
                      : isSelected
                      ? 'bg-[#CBE6EE] text-[#1D5F72] border-[#76BED0]'
                      : 'bg-[#FAF9F6] text-[#878E88] hover:bg-white'
                  )}
                >
                  <span
                    className={cn(
                      'text-[10px] font-mono font-bold leading-none',
                      isActive
                        ? 'text-white scale-110'
                        : isSelected
                        ? 'text-[#1D5F72]'
                        : 'text-[#878E88]/80'
                    )}
                  >
                    {wk.label}
                  </span>
                </button>

                {/* Black Key */}
                {wk.black && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      onKeyPress?.(wk.black!.note)
                    }}
                    aria-label={`Notă ${wk.black.note}`}
                    style={{ left: '66%' }}
                    className={cn(
                      'absolute top-0 z-20 w-[68%] h-[60%] rounded-b-lg border flex flex-col items-center justify-end pb-1.5 transition-all duration-100 shadow-md active:scale-[0.97] touch-none',
                      isBlackActive
                        ? 'bg-[#F7CB15] text-[#2F312E] border-[#D4A20A]'
                        : isBlackSelected
                        ? 'bg-[#2E8FA8] text-white border-[#76BED0]'
                        : 'bg-[#262823] text-[#A4A8A0] border-[#1C1D1A] hover:bg-[#3B3E36]'
                    )}
                  >
                    <span className="text-[8px] font-mono font-bold leading-none">
                      {wk.black.label}
                    </span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Note List Pill Underneath */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#F4F3EE] border border-[#D8DAD3]">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#747A74]">
          Note:
        </span>
        <span className="font-mono text-xs font-extrabold text-[#2F312E] tracking-wide truncate">
          {displayList}
        </span>
      </div>
    </div>
  )
}
