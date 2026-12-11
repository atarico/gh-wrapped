import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo } from 'mediabunny'
import { paintBackdrop, settleOf } from '../render/paint'
import { CARD, type Palette } from '../render/theme'
import { sessionTrack } from '../sound/tracks'
import { paintFrame, surface, type Frame } from './frame'
import { PROFILES, VIDEO_SIZE } from './support'
import { FPS, beatOf, durationOf, framesOf, shotsOf, type Beat } from './timeline'

const VIDEO_BITRATE = 2_500_000
const SIZE_BUDGET = 22_000_000
const AUDIO_BITRATE = 128_000
const SAMPLE_RATE = 48_000
const CHANNELS = 2
const FADE_IN = 0.5
const FADE_OUT = 1.5
const YIELD_EVERY = 6

const VIDEO = { width: VIDEO_SIZE.width, height: VIDEO_SIZE.height, frameRate: FPS }
const AUDIO = { numberOfChannels: CHANNELS, sampleRate: SAMPLE_RATE, quality: new Quality({ bitrate: AUDIO_BITRATE }) }

export type VideoInput = { frames: Frame[]; name: string }

export type VideoOptions = { signal: AbortSignal; onProgress: (amount: number) => void; background?: boolean }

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
  const { file } = sessionTrack()
  const response = await fetch(file, { signal })
  if (!response.ok) throw new Error(`Could not load ${file}`)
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

const still = (palette: Palette, days: readonly number[]) => {
  const canvas = surface()
  paintBackdrop(canvas.getContext('2d') as CanvasRenderingContext2D, palette, days)
  return canvas
}

export const renderVideo = async ({ frames, name }: VideoInput, { signal, onProgress, background = false }: VideoOptions): Promise<File> => {
  const seconds = durationOf(frames.length)
  const quality = new Quality({ bitrate: bitrateFor(seconds) })
  const option = await encoding(quality)
  const audio = (await canEncodeAudio('aac', AUDIO)) ? await soundtrack(seconds, signal) : null
  const palettes = [...new Set(frames.map((frame) => frame.palette))]
  const images = palettes.map((palette) => still(palette, frames[0]?.days ?? []))
  const imageOf = (palette: Palette) => images[palettes.indexOf(palette)] ?? null
  const canvas = Object.assign(document.createElement('canvas'), { width: VIDEO_SIZE.width, height: VIDEO_SIZE.height })
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.setTransform(VIDEO_SIZE.width / CARD.width, 0, 0, VIDEO_SIZE.height / CARD.height, 0, 0)
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: 'avc', quality, ...option })
  const music = audio && new AudioBufferSource({ codec: 'aac', quality: AUDIO.quality })
  output.addVideoTrack(video, { frameRate: FPS })
  if (music) output.addAudioTrack(music)
  try {
    await output.start()
    if (music && audio) await music.add(audio)
    music?.close()
    const total = framesOf(frames.length)
    let slide = -1
    const settles = frames.map((frame) => settleOf(frame.ops))
    const settled = (beat: Beat) => beat.fade === 0 && (beat.index === 0 || beat.seconds >= (settles[beat.index] ?? Infinity))
    for (const [step, { frame: index, count }] of shotsOf(frames.length, settled).entries()) {
      signal.throwIfAborted()
      const beat = beatOf(index, frames.length)
      const frame = frames[beat.index] as Frame
      const next = frames[beat.index + 1]
      paintFrame(ctx, frame, imageOf(frame.palette), { seconds: beat.index === 0 ? undefined : beat.seconds, fade: beat.fade, next: next && { image: imageOf(next.palette), palette: next.palette } })
      await video.add(index / FPS, count / FPS, { keyFrame: beat.index !== slide })
      slide = beat.index
      if (step % YIELD_EVERY === 0) onProgress(index / total)
      if (background || step % YIELD_EVERY === 0) await pause()
    }
    video.close()
    await output.finalize()
  } catch (error) {
    await output.cancel()
    throw error
  }
  return new File([output.target.buffer as ArrayBuffer], `${name}.mp4`, { type: 'video/mp4' })
}
