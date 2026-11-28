import { buildBeatPlan, buildDescriptiveFilename, ClickConfig } from './beatPlan'
import { triggerClickEvent } from './clickSynth'
import { encodeAudioBufferToWav, estimateWavSizeBytes } from './wavEncoder'
import { encodeAudioBufferToMp4 } from './mp4Encoder'

export type ClickExportFormat = 'wav' | 'm4a'

export interface ClickExportOptions {
  format: ClickExportFormat
  sampleRate: 44100 | 48000
  bitDepth: 16 | 24
  channels: 1 | 2
}

export interface ClickExportResult {
  blob: Blob
  url: string
  filename: string
  durationSeconds: number
  sizeBytes: number
}

export const MAX_EXPORT_SECONDS = 30 * 60 // 30 minutes safety limit

export function estimateExportInfo(config: ClickConfig, opts: ClickExportOptions) {
  const effectiveCfg: ClickConfig =
    config.lengthMode === 'infinite' ? { ...config, lengthMode: 'bars', bars: 32 } : config
  const plan = buildBeatPlan(effectiveCfg, MAX_EXPORT_SECONDS)
  const exceedsLimit = plan.totalDurationSeconds > MAX_EXPORT_SECONDS

  const estimatedBytes =
    opts.format === 'wav'
      ? estimateWavSizeBytes(plan.totalDurationSeconds, opts.sampleRate, opts.bitDepth, opts.channels)
      : Math.round((plan.totalDurationSeconds * 192_000) / 8)

  return {
    durationSeconds: plan.totalDurationSeconds,
    estimatedBytes,
    exceedsLimit,
    filename: buildDescriptiveFilename(effectiveCfg, opts.format),
  }
}

/**
 * Renders the click track completely OFFLINE using OfflineAudioContext
 * so exported audio timing is 100% sample-accurate and DAW-grid aligned.
 */
export async function exportClickTrack(
  config: ClickConfig,
  opts: ClickExportOptions,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<ClickExportResult> {
  const effectiveCfg: ClickConfig =
    config.lengthMode === 'infinite' ? { ...config, lengthMode: 'bars', bars: 32 } : config

  const plan = buildBeatPlan(effectiveCfg, MAX_EXPORT_SECONDS)
  if (plan.totalDurationSeconds > MAX_EXPORT_SECONDS) {
    throw new Error('Durata depășește limita de siguranță de 30 de minute. Redu numărul de măsuri sau durata.')
  }

  onProgress?.(0.08)

  const totalFrames = Math.max(1, Math.round(plan.totalDurationSeconds * opts.sampleRate))
  const OfflineCtx = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext
  const offlineCtx = new OfflineCtx(opts.channels, totalFrames, opts.sampleRate)

  const masterGain = offlineCtx.createGain()
  masterGain.gain.value = effectiveCfg.muted ? 0 : effectiveCfg.masterVolume
  masterGain.connect(offlineCtx.destination)

  for (const ev of plan.events) {
    triggerClickEvent(
      offlineCtx,
      masterGain,
      ev.time,
      effectiveCfg,
      ev.accentLevel,
      ev.subIndex,
      ev.isCountIn
    )
  }

  if (signal?.aborted) {
    throw new DOMException('Export anulat', 'AbortError')
  }

  onProgress?.(0.35)
  const renderedBuffer = await offlineCtx.startRendering()

  if (signal?.aborted) {
    throw new DOMException('Export anulat', 'AbortError')
  }

  onProgress?.(0.65)

  let blob: Blob
  if (opts.format === 'wav') {
    blob = encodeAudioBufferToWav(renderedBuffer, {
      bitDepth: opts.bitDepth,
      channels: opts.channels,
    })
    onProgress?.(1)
  } else {
    blob = await encodeAudioBufferToMp4(
      renderedBuffer,
      (p) => onProgress?.(0.65 + p * 0.35),
      signal
    )
  }

  const filename = buildDescriptiveFilename(effectiveCfg, opts.format)
  const url = URL.createObjectURL(blob)

  return {
    blob,
    url,
    filename,
    durationSeconds: plan.totalDurationSeconds,
    sizeBytes: blob.size,
  }
}

/**
 * Triggers download with iOS/Safari-safe fallback (Web Share API or new tab if download attr fails).
 */
export async function triggerAudioDownload(result: ClickExportResult) {
  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

  if (isIOS && typeof navigator.share === 'function') {
    try {
      const file = new File([result.blob], result.filename, { type: result.blob.type })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: result.filename })
        return
      }
    } catch {
      // fall through to anchor download / open
    }
  }

  const a = document.createElement('a')
  a.href = result.url
  a.download = result.filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
