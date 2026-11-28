import { encodeAudioBufferToWav } from '@/lib/click/wavEncoder'

/**
 * Decodes any browser-supported audio/video Blob (WAV, MP3, M4A, MP4, WebM, OGG, FLAC)
 * into a Web Audio `AudioBuffer`, verifying the file is genuinely valid audio.
 */
export async function decodeBlobToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer()
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
  const ctx = new AudioCtx()
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0))
    return decoded
  } finally {
    ctx.close().catch(() => {})
  }
}

/**
 * Extracts normalized visual waveform peak bars (0.06 .. 1.0) once upon record/upload
 * so canvas cards never need to re-decode audio just to render waveforms.
 */
export function extractWaveformPeaks(audioBuffer: AudioBuffer, barCount = 88): number[] {
  const channel = audioBuffer.getChannelData(0)
  const blockSize = Math.max(1, Math.floor(channel.length / barCount))
  const rawPeaks: number[] = []
  let globalMax = 0.001

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize
    const end = Math.min(channel.length, start + blockSize)
    let peak = 0
    // Stride for speed on long tracks while preserving transients
    const stride = Math.max(1, Math.floor((end - start) / 256))
    for (let j = start; j < end; j += stride) {
      const abs = Math.abs(channel[j])
      if (abs > peak) peak = abs
    }
    rawPeaks.push(peak)
    if (peak > globalMax) globalMax = peak
  }

  return rawPeaks.map((p) => Math.max(0.06, Math.min(1, p / globalMax)))
}

export interface AudioEditParams {
  trimStartSec: number
  trimEndSec: number
  fadeInSec: number
  fadeOutSec: number
  normalize: boolean
}

/**
 * Applies non-destructive Trim, Fade In/Out, and Peak Normalization (-1 dBFS)
 * and renders a clean 16-bit WAV Blob + fresh peaks.
 */
export function processAudioEditsToWav(
  sourceBuffer: AudioBuffer,
  params: AudioEditParams
): { blob: Blob; duration: number; peaks: number[] } {
  const sr = sourceBuffer.sampleRate
  const numChannels = Math.min(2, sourceBuffer.numberOfChannels)
  const startSample = Math.max(0, Math.floor(params.trimStartSec * sr))
  const endSample = Math.min(sourceBuffer.length, Math.max(startSample + 1, Math.floor(params.trimEndSec * sr)))
  const outLen = endSample - startSample

  const OfflineCtx = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext
  const tempCtx = new OfflineCtx(numChannels, outLen, sr)
  const outBuffer = tempCtx.createBuffer(numChannels, outLen, sr)

  // Find peak if normalizing
  let maxPeak = 0.0001
  if (params.normalize) {
    for (let ch = 0; ch < numChannels; ch++) {
      const src = sourceBuffer.getChannelData(ch)
      for (let i = startSample; i < endSample; i++) {
        const a = Math.abs(src[i])
        if (a > maxPeak) maxPeak = a
      }
    }
  }
  const normGain = params.normalize ? Math.min(8, 0.89 / maxPeak) : 1
  const fadeInSamples = Math.min(Math.floor(params.fadeInSec * sr), Math.floor(outLen / 2))
  const fadeOutSamples = Math.min(Math.floor(params.fadeOutSec * sr), Math.floor(outLen / 2))

  for (let ch = 0; ch < numChannels; ch++) {
    const src = sourceBuffer.getChannelData(ch)
    const dst = outBuffer.getChannelData(ch)
    for (let i = 0; i < outLen; i++) {
      let v = src[startSample + i] * normGain
      if (fadeInSamples > 0 && i < fadeInSamples) {
        v *= i / fadeInSamples
      }
      if (fadeOutSamples > 0 && i >= outLen - fadeOutSamples) {
        v *= (outLen - 1 - i) / fadeOutSamples
      }
      dst[i] = Math.max(-1, Math.min(1, v))
    }
  }

  const blob = encodeAudioBufferToWav(outBuffer, { bitDepth: 16, channels: numChannels as 1 | 2 })
  const peaks = extractWaveformPeaks(outBuffer, 88)
  return {
    blob,
    duration: outLen / sr,
    peaks,
  }
}

export function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
