import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo } from 'mediabunny'
import { paintStillBackdrop } from '../render/paint'
import { CARD, type Palette } from '../render/theme'
import { sessionTrack } from '../sound/tracks'
import { paintFrame, shaderFrame, surface, type Frame } from './frame'
import { PROFILES } from './support'
import { FPS, beatOf, durationOf, framesOf } from './timeline'

const VIDEO_BITRATE = 4_000_000
const SIZE_BUDGET = 22_000_000
const AUDIO_BITRATE = 128_000
const KEY_FRAME_SECONDS = 2
const SAMPLE_RATE = 48_000
const CHANNELS = 2
const FADE_IN = 0.5
const FADE_OUT = 1.5
const YIELD_EVERY = 6

const VIDEO = { width: CARD.width, height: CARD.height, frameRate: FPS }
const AUDIO = { numberOfChannels: CHANNELS, sampleRate: SAMPLE_RATE, quality: new Quality({ bitrate: AUDIO_BITRATE }) }

export type VideoInput = { frames: Frame[]; name: string }

export type VideoOptions = { signal: AbortSignal; onProgress: (amount: number) => void }

const pause = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => resolve()
    port2.postMessage(null)
  })

const bitrateFor = (seconds: number) => Math.min(VIDEO_BITRATE, Math.floor((SIZE_BUDGET * 8) / seconds) - AUDIO_BITRATE)

const encoding = async (quality: Quality) => {
  for (const option of [{}, ...PROFILES.map((fullCodecString) => ({ fullCodecString }))]) {
    if (await canEncodeVideo('avc', { ...VIDEO, quality, ...option })) return option
  }
  throw new Error('H.264 encoding is not available')
}

const soundtrack = async (seconds: number, signal: AbortSignal): Promise<AudioBuffer> => {
  const response = await fetch(sessionTrack.file, { signal })
  if (!response.ok) throw new Error(`Could not load ${sessionTrack.file}`)
  const context = new OfflineAudioContext(CHANNELS, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE)
  const source = new AudioBufferSourceNode(context, { buffer: await context.decodeAudioData(await response.arrayBuffer()), loop: true })
  const gain = new GainNode(context, { gain: 0 })
  gain.gain.setValueAtTime(0, 0)
  gain.gain.linearRampToValueAtTime(1, FADE_IN)
  gain.gain.setValueAtTime(1, seconds - FADE_OUT)
  gain.gain.linearRampToValueAtTime(0, seconds)
  source.connect(gain).connect(context.destination)
  source.start()
  return context.startRendering()
}

const still = (palette: Palette) => {
  const canvas = surface()
  paintStillBackdrop(canvas.getContext('2d') as CanvasRenderingContext2D, palette)
  return canvas
}

const release = (images: CanvasImageSource[]) => images.forEach((image) => image instanceof ImageBitmap && image.close())

const backdropsOf = async (palettes: Palette[], signal: AbortSignal): Promise<CanvasImageSource[]> => {
  const shaded: ImageBitmap[] = []
  for (const palette of palettes) {
    const image = signal.aborted ? null : await shaderFrame(palette)
    if (!image) {
      release(shaded)
      signal.throwIfAborted()
      return palettes.map(still)
    }
    shaded.push(image)
  }
  return shaded
}

export const renderVideo = async ({ frames, name }: VideoInput, { signal, onProgress }: VideoOptions): Promise<File> => {
  const seconds = durationOf(frames.length)
  const quality = new Quality({ bitrate: bitrateFor(seconds) })
  const option = await encoding(quality)
  const audio = (await canEncodeAudio('aac', AUDIO)) ? await soundtrack(seconds, signal) : null
  const palettes = [...new Set(frames.map((frame) => frame.palette))]
  const images = await backdropsOf(palettes, signal)
  const imageOf = (palette: Palette) => images[palettes.indexOf(palette)] ?? null
  const canvas = surface()
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: 'avc', quality, keyFrameInterval: KEY_FRAME_SECONDS, ...option })
  const music = audio && new AudioBufferSource({ codec: 'aac', quality: AUDIO.quality })
  output.addVideoTrack(video, { frameRate: FPS })
  if (music) output.addAudioTrack(music)
  try {
    await output.start()
    if (music && audio) await music.add(audio)
    music?.close()
    const total = framesOf(frames.length)
    for (let index = 0; index < total; index++) {
      signal.throwIfAborted()
      const beat = beatOf(index, frames.length)
      const frame = frames[beat.index] as Frame
      const next = frames[beat.index + 1]
      paintFrame(ctx, frame, imageOf(frame.palette), { seconds: beat.seconds, fade: beat.fade, next: next && { image: imageOf(next.palette), palette: next.palette } })
      await video.add(index / FPS, 1 / FPS)
      if (index % YIELD_EVERY === 0) {
        onProgress(index / total)
        await pause()
      }
    }
    video.close()
    await output.finalize()
  } catch (error) {
    await output.cancel()
    throw error
  } finally {
    release(images)
  }
  return new File([output.target.buffer as ArrayBuffer], `${name}.mp4`, { type: 'video/mp4' })
}
