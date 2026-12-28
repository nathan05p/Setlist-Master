'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Play, Sliders, Square, Trash2, Upload } from 'lucide-react'
import { confirmDelete, showToast } from '@/components/ui/feedback'
import { moreHref } from '@/features/shell/routes'
import { playMetronomeTick } from '@/lib/landingSetlist'
import { cn } from '@/lib/utils'
import { useHubStore, type HubAudioAsset } from '@/store/useHubStore'
import { audioTexts as t } from './texts'

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function AudioSection() {
  const { audioAssets, addAudioAsset, removeAudioAsset } = useHubStore()
  const [playingId, setPlayingId] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const clickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const stop = useCallback(() => {
    audioRef.current?.pause()
    audioRef.current = null
    if (clickTimerRef.current) clearInterval(clickTimerRef.current)
    clickTimerRef.current = null
    setPlayingId(null)
  }, [])

  useEffect(() => stop, [stop])

  const toggle = (asset: HubAudioAsset) => {
    const wasPlaying = playingId === asset.id
    stop()
    if (wasPlaying) return
    setPlayingId(asset.id)
    if (asset.dataUrl) {
      const audio = new Audio(asset.dataUrl)
      audioRef.current = audio
      audio.play().catch((error: DOMException) => {
        // Pausing before playback starts also rejects; that is not a missing file
        if (error.name === 'AbortError') return
        setPlayingId(null)
        showToast(t.gone, { tone: 'error' })
      })
      audio.onended = () => setPlayingId(null)
      return
    }
    // Samples have no file, so they play their tempo
    let step = 0
    playMetronomeTick(true)
    clickTimerRef.current = setInterval(
      () => {
        step = (step + 1) % 4
        playMetronomeTick(step === 0)
      },
      Math.max(280, Math.round(60000 / (asset.bpm || 96)))
    )
  }

  const upload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const url = URL.createObjectURL(file)
    const probe = new Audio()
    probe.onloadedmetadata = () => {
      addAudioAsset({
        title: file.name.replace(/\.[^/.]+$/, ''),
        kind: 'stem',
        bpm: 0,
        songKey: '',
        durationSec: Number.isFinite(probe.duration) ? probe.duration : 0,
        instrument: t.instrument,
        dataUrl: url,
      })
      showToast(t.available(file.name))
    }
    probe.onerror = () => {
      URL.revokeObjectURL(url)
      showToast(t.unreadable(file.name), { tone: 'error' })
    }
    probe.src = url
  }

  const askToRemove = (asset: HubAudioAsset) =>
    confirmDelete({
      title: t.confirmTitle(asset.title),
      description: t.confirmText,
      onConfirm: () => {
        if (playingId === asset.id) stop()
        if (asset.dataUrl?.startsWith('blob:')) URL.revokeObjectURL(asset.dataUrl)
        removeAudioAsset(asset.id)
      },
    })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">{t.title}</h1>
        <div className="flex items-center gap-2">
          <input ref={inputRef} type="file" accept="audio/*" onChange={upload} className="hidden" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1F1F1D] px-5 text-[13px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
          >
            <Upload aria-hidden="true" className="h-4 w-4" />
            {t.upload}
          </button>
          <Link
            href={moreHref('opendaw')}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ECE9E2] px-5 text-[13px] font-bold transition-colors hover:bg-[#DFDDD5]"
          >
            <Sliders aria-hidden="true" className="h-4 w-4" />
            {t.openDaw}
          </Link>
        </div>
      </div>

      {audioAssets.length === 0 ? (
        <p className="text-[15px] text-[#5C5A54]">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-[#DFDDD5] overflow-hidden rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6]">
          {audioAssets.map((asset) => {
            const isPlaying = playingId === asset.id
            const facts = [
              t.kinds[asset.kind],
              asset.bpm > 0 && `${asset.bpm} BPM`,
              asset.songKey,
              asset.durationSec > 0 && formatDuration(asset.durationSec),
              !asset.dataUrl && t.sample,
            ].filter(Boolean)
            return (
              <li key={asset.id} className="flex items-center justify-between gap-3 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-4">
                  <button
                    type="button"
                    aria-label={
                      isPlaying
                        ? t.stop(asset.title)
                        : asset.dataUrl
                          ? t.play(asset.title)
                          : t.playTempo(asset.title)
                    }
                    onClick={() => toggle(asset)}
                    className={cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#FAF9F6] transition-colors',
                      isPlaying ? 'bg-[#354659]' : 'bg-[#1F1F1D] hover:bg-[#354659]'
                    )}
                  >
                    {isPlaying ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold">{asset.title}</p>
                    <p className="mt-0.5 text-[13px] text-[#5C5A54]">{facts.join(' · ')}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href={moreHref('opendaw')}
                    className="hidden h-11 items-center rounded-full bg-[#ECE9E2] px-4 text-[13px] font-bold transition-colors hover:bg-[#354659] hover:text-[#FAF9F6] sm:inline-flex"
                  >
                    {t.openInDaw}
                  </Link>
                  <button
                    type="button"
                    onClick={() => askToRemove(asset)}
                    aria-label={t.remove(asset.title)}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-[#6C6961] hover:text-[#A33E2F]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
