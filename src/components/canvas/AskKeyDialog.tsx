'use client'

import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { chooseKey, stepsOf, transposeTo, type KeyTarget } from '@/data/songKey'
import { KEY_CHOICES } from '@/domain/key'

export interface AskKey {
  target: KeyTarget
  title: string
  /** The transposition asked for, made once the key is known */
  delta: number
}

const GROUPS = [
  { name: 'Majore', keys: KEY_CHOICES.slice(0, 12) },
  { name: 'Minore', keys: KEY_CHOICES.slice(12) },
]

/** Asks for the key of a song that has none, before it is transposed. */
export function AskKeyDialog({ ask, onClose }: { ask: AskKey | null; onClose: () => void }) {
  const choose = (key: string) => {
    if (!ask) return
    chooseKey(ask.target, key)
    transposeTo(ask.target, stepsOf(ask.target) + ask.delta)
    onClose()
  }

  return (
    <Dialog open={!!ask} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-sm:w-[calc(100vw-24px)]">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-lg font-extrabold leading-snug">
            În ce tonalitate este „{ask?.title}”?
          </DialogTitle>
          <DialogDescription>
            Alege tonalitatea în care se văd acordurile acum. Apoi piesa se transpune.
          </DialogDescription>
        </DialogHeader>
        {GROUPS.map(({ name, keys }) => (
          <div key={name} role="group" aria-label={name}>
            <p className="mb-2 text-[13px] font-semibold text-muted-foreground">{name}</p>
            <div className="grid grid-cols-6 gap-1.5">
              {keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => choose(key)}
                  className="h-11 rounded-xl border border-[#DFDDD5] bg-[#FAF9F6] text-sm font-bold text-[#354659] transition-colors hover:border-[#354659] hover:bg-[#354659] hover:text-white"
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        ))}
      </DialogContent>
    </Dialog>
  )
}
