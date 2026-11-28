import { encodeAudioBufferToWav } from '@/lib/click/wavEncoder'
import { saveRecoveryRecording } from './audioStorage'

export interface RecorderMeterData {
  rms: number        // 0..1
  peak: number       // 0..1
  clipping: boolean
}

export interface RecorderOptions {
  deviceId?: string
  voiceProcessing: boolean // false = musical mode (echo/noise/AGC OFF for guitars/instruments!)
  monitor: boolean         // off by default (feedback warning)
  onMeter?: (data: RecorderMeterData) => void
  onWaveSample?: (amplitude: number) => void
}

const PCM_WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0]) {
      const copy = new Float32Array(input[0].length);
      copy.set(input[0]);
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`

/**
 * Musical-quality browser Audio Recorder.
 * Prefers uncompressed PCM via inline AudioWorklet -> 16-bit WAV.
 * Automatically falls back to MediaRecorder (WebM/Opus or MP4/AAC on Safari).
 * Always releases microphone tracks cleanly on Stop/Cancel.
 */
export class StudioAudioRecorder {
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private monitorGain: GainNode | null = null
  private workletNode: AudioWorkletNode | null = null
  private mediaRecorder: MediaRecorder | null = null

  private pcmChunks: Float32Array[] = []
  private mediaChunks: Blob[] = []
  private sampleRate = 48000
  private mode: 'worklet' | 'mediarecorder' = 'worklet'
  private isPaused = false
  private meterRaf: number | null = null
  private recoveryTimer: ReturnType<typeof setInterval> | null = null

  public async listInputDevices(): Promise<MediaDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return []
    const all = await navigator.mediaDevices.enumerateDevices()
    return all.filter((d) => d.kind === 'audioinput')
  }

  public async start(options: RecorderOptions): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        'Browserul sau conexiunea curentă nu permite accesul la microfon. Pe telefon (iOS/Safari), înregistrarea necesită conexiune HTTPS.'
      )
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: options.voiceProcessing,
      noiseSuppression: options.voiceProcessing,
      autoGainControl: options.voiceProcessing,
      ...(options.deviceId ? { deviceId: { exact: options.deviceId } } : {}),
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints })
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        throw new Error('Permisiunea pentru microfon a fost refuzată. Activează accesul la microfon din setările browserului și încearcă din nou.')
      }
      if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        throw new Error('Nu a fost găsit niciun microfon sau interfață audio conectată.')
      }
      if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        throw new Error('Microfonul este folosit deja de o altă aplicație. Închide aplicația respectivă și reîncearcă.')
      }
      throw new Error(err?.message || 'Nu am putut porni microfonul.')
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AudioCtx()
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume()
    }
    this.sampleRate = this.ctx.sampleRate

    const source = this.ctx.createMediaStreamSource(this.stream)
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 1024
    source.connect(this.analyser)

    // Optional live monitoring (disabled by default to prevent Larsen feedback)
    this.monitorGain = this.ctx.createGain()
    this.monitorGain.gain.value = options.monitor ? 0.6 : 0
    source.connect(this.monitorGain)
    this.monitorGain.connect(this.ctx.destination)

    this.pcmChunks = []
    this.mediaChunks = []
    this.isPaused = false

    // Try AudioWorklet PCM capture first for studio uncompressed WAV quality
    let workletOk = false
    if (this.ctx.audioWorklet) {
      try {
        const workletBlob = new Blob([PCM_WORKLET_CODE], { type: 'application/javascript' })
        const workletUrl = URL.createObjectURL(workletBlob)
        await this.ctx.audioWorklet.addModule(workletUrl)
        URL.revokeObjectURL(workletUrl)

        this.workletNode = new AudioWorkletNode(this.ctx, 'pcm-capture-processor')
        this.workletNode.port.onmessage = (ev: MessageEvent<Float32Array>) => {
          if (!this.isPaused) {
            this.pcmChunks.push(ev.data)
          }
        }
        source.connect(this.workletNode)
        this.mode = 'worklet'
        workletOk = true
      } catch {
        workletOk = false
      }
    }

    // Fallback to MediaRecorder (Safari / older browsers)
    if (!workletOk) {
      this.mode = 'mediarecorder'
      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/mp4',
        'audio/webm',
      ]
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
      this.mediaRecorder = new MediaRecorder(this.stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 256_000,
      })
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.mediaChunks.push(e.data)
      }
      this.mediaRecorder.start(1000)
    }

    // Real-time VU Meter & Live Waveform Loop
    const dataArray = new Float32Array(this.analyser.fftSize)
    let sampleTick = 0
    const pollMeter = () => {
      if (!this.analyser) return
      this.analyser.getFloatTimeDomainData(dataArray)
      let sumSq = 0
      let peak = 0
      for (let i = 0; i < dataArray.length; i++) {
        const v = Math.abs(dataArray[i])
        if (v > peak) peak = v
        sumSq += v * v
      }
      const rms = Math.sqrt(sumSq / dataArray.length)
      options.onMeter?.({
        rms: Math.min(1, rms * 2.4),
        peak: Math.min(1, peak),
        clipping: peak >= 0.96,
      })

      sampleTick++
      if (!this.isPaused && sampleTick % 4 === 0) {
        options.onWaveSample?.(Math.max(0.05, Math.min(1, peak * 1.4)))
      }

      this.meterRaf = requestAnimationFrame(pollMeter)
    }
    this.meterRaf = requestAnimationFrame(pollMeter)

    // Periodic IndexedDB recovery backup every 6 seconds
    this.recoveryTimer = setInterval(() => {
      if (!this.isPaused) {
        const snapshot = this.buildCurrentBlob()
        if (snapshot && snapshot.size > 200) {
          saveRecoveryRecording(snapshot)
        }
      }
    }, 6000)
  }

  public setMonitoring(enabled: boolean) {
    if (this.monitorGain && this.ctx) {
      this.monitorGain.gain.setTargetAtTime(enabled ? 0.6 : 0, this.ctx.currentTime, 0.02)
    }
  }

  public pause() {
    this.isPaused = true
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause()
    }
  }

  public resume() {
    this.isPaused = false
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume()
    }
  }

  private buildCurrentBlob(): Blob | null {
    if (this.mode === 'worklet') {
      const totalLen = this.pcmChunks.reduce((acc, c) => acc + c.length, 0)
      if (totalLen === 0) return null
      const merged = new Float32Array(totalLen)
      let offset = 0
      for (const chunk of this.pcmChunks) {
        merged.set(chunk, offset)
        offset += chunk.length
      }
      const OfflineCtx = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext
      const dummy = new OfflineCtx(1, totalLen, this.sampleRate)
      const buf = dummy.createBuffer(1, totalLen, this.sampleRate)
      buf.copyToChannel(merged, 0)
      return encodeAudioBufferToWav(buf, { bitDepth: 16, channels: 1 })
    }
    if (this.mediaChunks.length === 0) return null
    return new Blob(this.mediaChunks, {
      type: this.mediaRecorder?.mimeType || 'audio/webm',
    })
  }

  public async stop(): Promise<Blob> {
    if (this.mode === 'mediarecorder' && this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        if (!this.mediaRecorder) return resolve()
        this.mediaRecorder.onstop = () => resolve()
        this.mediaRecorder.stop()
      })
    }

    const finalBlob = this.buildCurrentBlob()
    this.cleanup()

    if (!finalBlob || finalBlob.size < 100) {
      throw new Error('Nu a fost capturat niciun semnal audio.')
    }
    return finalBlob
  }

  public cancel() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop()
      } catch {
        // ignore
      }
    }
    this.cleanup()
  }

  private cleanup() {
    if (this.meterRaf !== null) {
      cancelAnimationFrame(this.meterRaf)
      this.meterRaf = null
    }
    if (this.recoveryTimer) {
      clearInterval(this.recoveryTimer)
      this.recoveryTimer = null
    }
    if (this.workletNode) {
      try {
        this.workletNode.disconnect()
      } catch {
        // ignore
      }
      this.workletNode = null
    }
    if (this.stream) {
      // Strictly release all mic tracks so the OS mic indicator turns off immediately!
      this.stream.getTracks().forEach((t) => t.stop())
      this.stream = null
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
    this.analyser = null
    this.monitorGain = null
    this.mediaRecorder = null
    this.pcmChunks = []
    this.mediaChunks = []
  }
}
