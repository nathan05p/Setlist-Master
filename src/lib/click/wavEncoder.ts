export interface WavEncodeOptions {
  bitDepth: 16 | 24
  channels?: 1 | 2
}

/**
 * Pure TypeScript PCM WAV encoder supporting 16-bit and 24-bit, mono or stereo.
 * Zero external dependencies — works identically for Click Export and Audio Recorder!
 */
export function encodeAudioBufferToWav(
  audioBuffer: AudioBuffer,
  options: WavEncodeOptions = { bitDepth: 16 }
): Blob {
  const numChannels = options.channels ?? Math.min(2, audioBuffer.numberOfChannels)
  const sampleRate = audioBuffer.sampleRate
  const bitDepth = options.bitDepth
  const bytesPerSample = bitDepth / 8
  const length = audioBuffer.length

  const channelData: Float32Array[] = []
  for (let ch = 0; ch < numChannels; ch++) {
    channelData.push(
      audioBuffer.getChannelData(Math.min(ch, audioBuffer.numberOfChannels - 1))
    )
  }

  const dataByteLength = length * numChannels * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataByteLength)
  const view = new DataView(buffer)

  // RIFF header
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataByteLength, true)
  writeAscii(view, 8, 'WAVE')

  // fmt chunk
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM format = 1
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true)
  view.setUint16(32, numChannels * bytesPerSample, true)
  view.setUint16(34, bitDepth, true)

  // data chunk
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataByteLength, true)

  let offset = 44
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channelData[ch][i]))
      if (bitDepth === 16) {
        const int16 = sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff)
        view.setInt16(offset, int16, true)
        offset += 2
      } else {
        // 24-bit signed little-endian PCM
        const int24 = sample < 0 ? Math.round(sample * 0x800000) : Math.round(sample * 0x7fffff)
        view.setUint8(offset, int24 & 0xff)
        view.setUint8(offset + 1, (int24 >> 8) & 0xff)
        view.setUint8(offset + 2, (int24 >> 16) & 0xff)
        offset += 3
      }
    }
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i))
  }
}

export function estimateWavSizeBytes(
  durationSec: number,
  sampleRate: number,
  bitDepth: 16 | 24,
  channels: 1 | 2
): number {
  return 44 + Math.ceil(durationSec * sampleRate) * channels * (bitDepth / 8)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
