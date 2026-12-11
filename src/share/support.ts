import { FPS } from './timeline'

export const PROFILES = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']

export const VIDEO_SIZE = { width: 720, height: 1280 } as const

let checked: Promise<boolean> | null = null

const accepts = (codec: string) =>
  VideoEncoder.isConfigSupported({ codec, width: VIDEO_SIZE.width, height: VIDEO_SIZE.height, framerate: FPS }).then(
    ({ supported }) => supported === true,
    () => false,
  )

const firstAccepted = async () => {
  for (const codec of PROFILES) if (await accepts(codec)) return true
  return false
}

export const videoSupported = (): Promise<boolean> => (checked ??= typeof VideoEncoder === 'undefined' ? Promise.resolve(false) : firstAccepted())
