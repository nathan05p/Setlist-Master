'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Chord, Note } from '@tonaljs/tonal'
import { Minus, PanelTop, Play, Plus, Square } from 'lucide-react'
import { showToast } from '@/components/ui/feedback'
import { programHref } from '@/features/shell/routes'
import { resolveChordText, resolveSelectionToNotes, type PlaybackMode } from '@/lib/audio/musicTheory'
import { INSTRUMENT_PRESETS, soundEngine, type InstrumentPreset } from '@/lib/audio/soundEngine'
import { cn } from '@/lib/utils'
import { Keyboard } from './Keyboard'
import { ProgramPicker } from './ProgramPicker'
import { putOnBoard } from './putOnBoard'
import { CHORDS, NAMES, SCALES, toolsTexts as t } from './texts'

type Mode = keyof typeof t.modes
const MODES = Object.keys(t.modes) as Mode[]
const ROOTS = Object.keys(NAMES)
const INSTRUMENT_NAMES: Record<InstrumentPreset, string> = {
  'warm-piano': 'Pian',
  'electric-piano': 'Pian electric',
  'soft-pad': 'Pad',
  'acoustic-pluck': 'Chitară',
}

const nice = (note: string) => note.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭')
const CHIP = 'h-10 rounded-full px-3.5 text-[14px] font-semibold transition-colors [@media(pointer:coarse)]:h-11'
const chip = (isOn: boolean) =>
  cn(CHIP, isOn ? 'bg-[#354659] text-[#FAF9F6]' : 'bg-[#ECE9E2] text-[#3A3935] hover:bg-[#DFDDD5]')

/** A note, a scale or a chord to hear and to see on the keys; or the name of the keys pressed. */
export function PianoTool() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('chord')
  const [root, setRoot] = useState('C')
  const [octave, setOctave] = useState(4)
  const [scale, setScale] = useState('major')
  const [type, setType] = useState('')
  const [bass, setBass] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [isApart, setIsApart] = useState(false)
  const [run, setRun] = useState<'scale-up' | 'scale-down' | 'scale-updown'>('scale-up')
  const [instrument, setInstrument] = useState<InstrumentPreset>('warm-piano')
  const [sounding, setSounding] = useState<string[]>([])
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    soundEngine.setListeners(setSounding, setIsPlaying)
    return () => {
      soundEngine.stop()
      soundEngine.setListeners(null, null)
    }
  }, [])

  const choice = useMemo(() => {
    if (mode === 'find') {
      const notes = [...picked].sort((a, b) => a - b).map((midi) => Note.fromMidi(midi))
      const [name] = notes.length > 1 ? Chord.detect(notes) : []
      return {
        name: name ? nice(name.replace(/M(?=$|\/)/, '')) : '',
        notes,
        names: notes.map((note) => Note.pitchClass(note)),
      }
    }
    if (mode === 'chord') {
      const { notes, displayNames } = resolveChordText(`${root}${type}${bass ? `/${bass}` : ''}`, octave)
      const label = CHORDS.flatMap((g) => g.types).find(([id]) => id === type)![1]
      return { name: `${nice(root)}${type && label}${bass ? `/${nice(bass)}` : ''}`, notes, names: displayNames }
    }
    const { notes, displayNames } = resolveSelectionToNotes({ kind: mode, root, octave, scaleType: scale, chordType: type })
    const label = SCALES.flatMap((g) => g.scales).find(([id]) => id === scale)![1]
    return { name: mode === 'note' ? `${nice(root)}${octave}` : `${nice(root)} ${label.toLowerCase()}`, notes, names: displayNames }
  }, [mode, root, octave, scale, type, bass, picked])

  const play = (notes: string[], as: Mode = mode) => {
    soundEngine.stop()
    soundEngine.setInstrument(instrument)
    const how: PlaybackMode = as === 'scale' ? run : isApart && as !== 'note' ? 'arp-up' : 'simultaneous'
    void soundEngine.playNotes(notes, how, as === 'scale' ? 150 : 110)
  }

  // What was chosen is heard at once; not the first one, before anything was pressed
  const [isTouched, setIsTouched] = useState(false)
  const touch = (change: () => void) => {
    change()
    setIsTouched(true)
  }
  useEffect(() => {
    if (isTouched && mode !== 'find') play(choice.notes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, octave, scale, type, bass, instrument])

  const press = (midi: number) => {
    soundEngine.setInstrument(instrument)
    void soundEngine.playSingleNote(Note.fromMidi(midi))
    if (mode === 'find') {
      setPicked((all) => (all.includes(midi) ? all.filter((m) => m !== midi) : [...all, midi]))
    } else if (mode === 'note') {
      setRoot(ROOTS[midi % 12])
      setOctave(Math.floor(midi / 12) - 1)
    }
  }

  const midis = choice.notes.map((note) => Note.midi(note)!)
  const marks = new Map(midis.map((midi, i) => [midi, nice(choice.names[i] ?? '')]))
  const start = mode === 'find' || !midis.length ? 48 : Math.min(Math.floor(Math.min(...midis) / 12) * 12, 84)
  const canPut = choice.notes.length > 1 && !!choice.name

  return (
    <section aria-label={t.piano} className="overflow-hidden rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6]">
      <div className="bg-[#1F1F1D] p-4 text-[#FAF9F6] sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0" aria-live="polite">
            <p className="min-h-[1.15em] text-[clamp(1.9rem,4vw,2.75rem)] font-extrabold leading-[1.15] tracking-[-0.035em]">
              {choice.name || (picked.length > 1 ? '?' : t.modes[mode])}
            </p>
            <p className={cn('mt-1 text-[15px] text-[#C8C5BA]', choice.name && '[word-spacing:0.5em]')}>
              {mode === 'find' && !choice.name
                ? picked.length > 1
                  ? t.unknown
                  : t.findHint
                : choice.names.map(nice).join('  ')}
            </p>
          </div>
          <div className="flex gap-2">
            {mode === 'find' && picked.length > 0 && (
              <button type="button" onClick={() => setPicked([])} className="h-12 rounded-full px-5 text-[15px] font-bold text-[#C8C5BA] transition-colors hover:text-[#FAF9F6]">
                {t.clear}
              </button>
            )}
            <button
              type="button"
              disabled={!choice.notes.length}
              onClick={() => (isPlaying ? soundEngine.stop() : play(choice.notes))}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#FAF9F6] px-6 text-[15px] font-bold text-[#1F1F1D] transition-colors hover:bg-[#D9CCA8] disabled:opacity-40"
            >
              {isPlaying ? <Square aria-hidden="true" className="h-3.5 w-3.5 fill-current" /> : <Play aria-hidden="true" className="h-4 w-4 fill-current" />}
              {isPlaying ? t.stop : t.play}
            </button>
          </div>
        </div>
        <Keyboard from={start} octaves={2} marks={marks} sounding={new Set(sounding.map((note) => Note.midi(note)!))} onPress={press} />
      </div>

      <div className="space-y-6 p-4 sm:p-6">
        <div role="group" aria-label={t.modesLabel} className="flex max-w-full overflow-x-auto rounded-full bg-[#ECE9E2] p-1 [scrollbar-width:none] sm:w-fit">
          {MODES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => {
                soundEngine.stop()
                setMode(id)
              }}
              className={cn(
                'h-11 flex-1 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-colors sm:px-5',
                mode === id ? 'bg-[#1F1F1D] text-[#FAF9F6]' : 'text-[#4A4944] hover:text-[#1A1A18]'
              )}
            >
              {t.modes[id]}
            </button>
          ))}
        </div>

        {mode !== 'find' && (
          <div role="group" aria-label={t.roots} className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {ROOTS.map((note) => (
              <button
                key={note}
                type="button"
                aria-pressed={root === note}
                aria-label={`${nice(note)}, ${NAMES[note]}`}
                onClick={() => touch(() => setRoot(note))}
                className={cn(
                  'flex h-[54px] flex-col items-center justify-center rounded-[14px] transition-colors',
                  root === note ? 'bg-[#354659] text-[#FAF9F6]' : 'bg-[#F0EDE6] hover:bg-[#DFDDD5]'
                )}
              >
                <span className="text-[17px] font-extrabold leading-tight">{nice(note)}</span>
                <span className={cn('text-[12px]', root === note ? 'text-[#DCE3EA]' : 'text-[#5C5A54]')}>{NAMES[note]}</span>
              </button>
            ))}
          </div>
        )}

        {mode === 'chord' && (
          <>
            <Choices groups={CHORDS.map((g) => ({ group: g.group, options: g.types }))} value={type} onChoose={(id) => touch(() => setType(id))} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex items-center gap-2 text-[14px] text-[#5C5A54]">
                {t.bass}
                <select
                  value={bass}
                  onChange={(e) => touch(() => setBass(e.target.value))}
                  className="h-11 rounded-xl border border-[#C9C6BC] bg-white px-3 text-[15px] font-bold text-[#1A1A18]"
                >
                  <option value="">{t.sameBass}</option>
                  {ROOTS.filter((note) => note !== root).map((note) => (
                    <option key={note} value={note}>
                      {nice(note)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        {mode === 'scale' && (
          <Choices groups={SCALES.map((g) => ({ group: g.group, options: g.scales }))} value={scale} onChoose={(id) => touch(() => setScale(id))} />
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#DFDDD5] pt-5">
          {mode !== 'find' && (
            <div className="flex items-center">
              <button type="button" aria-label={t.lower} disabled={octave <= 2} onClick={() => touch(() => setOctave(octave - 1))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#ECE9E2] disabled:opacity-35">
                <Minus aria-hidden="true" className="h-4 w-4" />
              </button>
              <span className="min-w-[74px] text-center text-[14px] font-semibold tabular-nums">{t.octave(octave)}</span>
              <button type="button" aria-label={t.higher} disabled={octave >= 6} onClick={() => touch(() => setOctave(octave + 1))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#ECE9E2] disabled:opacity-35">
                <Plus aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          )}
          {mode !== 'note' && (
            <div role="group" aria-label={t.how} className="flex flex-wrap gap-1.5">
              {mode === 'scale'
                ? ([['scale-up', t.up], ['scale-down', t.down], ['scale-updown', t.upDown]] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={run === id} onClick={() => setRun(id)} className={chip(run === id)}>
                      {label}
                    </button>
                  ))
                : [false, true].map((apart) => (
                    <button key={String(apart)} type="button" aria-pressed={isApart === apart} onClick={() => setIsApart(apart)} className={chip(isApart === apart)}>
                      {apart ? t.apart : t.together}
                    </button>
                  ))}
            </div>
          )}
          <label className="flex items-center gap-2 text-[14px] text-[#5C5A54]">
            {t.instrument}
            <select
              value={instrument}
              onChange={(e) => touch(() => setInstrument(e.target.value as InstrumentPreset))}
              className="h-11 rounded-xl border border-[#C9C6BC] bg-white px-3 text-[15px] font-semibold text-[#1A1A18]"
            >
              {INSTRUMENT_PRESETS.map(({ id }) => (
                <option key={id} value={id}>
                  {INSTRUMENT_NAMES[id]}
                </option>
              ))}
            </select>
          </label>
          {canPut && (
            <ProgramPicker
              label={t.toBoard}
              icon={<PanelTop aria-hidden="true" className="h-4 w-4" />}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C9C6BC] px-5 text-[14px] font-bold transition-colors hover:border-[#354659] sm:ml-auto"
              onPick={(program) => {
                putOnBoard(program.id, choice.name, choice.names.map(nice).join('  '))
                showToast(t.onBoard(choice.name, program.title), {
                  action: { label: t.open, onClick: () => router.push(programHref(program.id, 'tabla')) },
                })
              }}
            />
          )}
        </div>
      </div>
    </section>
  )
}

interface ChoicesProps {
  groups: { group: string; options: [id: string, label: string][] }[]
  value: string
  onChoose: (id: string) => void
}

/** From the usual ones to the rare ones, each family on its row */
function Choices({ groups, value, onChoose }: ChoicesProps) {
  return (
    <div className="space-y-3">
      {groups.map(({ group, options }) => (
        <div key={group} role="group" aria-label={group} className="sm:flex sm:items-start sm:gap-4">
          <p className="mb-1.5 text-[14px] text-[#5C5A54] sm:mb-0 sm:w-[96px] sm:shrink-0 sm:pt-2.5">{group}</p>
          <div className="flex flex-wrap gap-1.5">
            {options.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={value === id} onClick={() => onChoose(id)} className={chip(value === id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
