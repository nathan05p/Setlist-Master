import { Muxer, ArrayBufferTarget } from 'mp4-muxer'

export async function isMp4AacSupported(sampleRate = 44100, channels = 1): Promise<boolean> {
  if (typeof window === 'undefined' || typeof (window as any).AudioEncoder === 'undefined') {
    return false
  }
  try {
    const res = await (window as any).AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2', // AAC-LC
      sampleRate,
      numberOfChannels: channels,
      bitrate: 192_000,
    })
    return Boolean(res?.supported)
  } catch {
    return false
  }
}

/**
 * Offline AAC-in-MP4 (.m4a) encoder using native WebCodecs AudioEncoder + mp4-muxer.
 */
export async function encodeAudioBufferToMp4(
  audioBuffer: AudioBuffer,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  if (typeof (window as any).AudioEncoder === 'undefined' || typeof (window as any).AudioData === 'undefined') {
    throw new Error(
      'Browserul tău nu suportă WebCodecs AudioEncoder (AAC/MP4). Folosește formatul WAV sau un browser modern (Chrome, Edge, Safari 16.4+).'
    )
  }

  const sampleRate = audioBuffer.sampleRate
  const numberOfChannels = Math.min(2, audioBuffer.numberOfChannels)
  const totalFrames = audioBuffer.length

  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    audio: {
      codec: 'aac',
      numberOfChannels,
      sampleRate,
    },
    fastStart: 'in-memory',
  })

  let encodeError: Error | null = null

  const encoder = new (window as any).AudioEncoder({
    output: (chunk: any, meta: any) => {
      muxer.addAudioChunk(chunk, meta)
    },
    error: (err: any) => {
      encodeError = err instanceof Error ? err : new Error(String(err))
    },
  })

  encoder.configure({
    codec: 'mp4a.40.2',
    sampleRate,
    numberOfChannels,
    bitrate: 192_000,
  })

  // Feed planar float32 chunks of 4096 frames
  const chunkFrames = 4096
  for (let offset = 0; offset < totalFrames; offset += chunkFrames) {
    if (signal?.aborted) {
      encoder.close()
      throw new DOMException('Export anulat', 'AbortError')
    }
    if (encodeError) throw encodeError

    const count = Math.min(chunkFrames, totalFrames - offset)
    const planarData = new Float32Array(count * numberOfChannels)
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const chData = audioBuffer.getChannelData(Math.min(ch, audioBuffer.numberOfChannels - 1))
      planarData.set(chData.subarray(offset, offset + count), ch * count)
    }

    const timestampUs = Math.round((offset / sampleRate) * 1_000_000)
    const audioData = new (window as any).AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: count,
      numberOfChannels,
      timestamp: timestampUs,
      data: planarData,
    })

    encoder.encode(audioData)
    audioData.close()

    if (onProgress) {
      onProgress(Math.min(0.95, offset / totalFrames))
    }

    // Yield periodically to keep UI smooth on mobile
    if ((offset / chunkFrames) % 16 === 0) {
      await new Promise((r) => setTimeout(r, 0))
    }
  }

  await encoder.flush()
  encoder.close()
  if (encodeError) throw encodeError

  muxer.finalize()
  onProgress?.(1)

  return new Blob([target.buffer], { type: 'audio/mp4' })
}
