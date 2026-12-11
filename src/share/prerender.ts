import type { VideoInput, VideoOptions } from './video'

type Prepared = { key: string; status: 'running'; percent: number } | { key: string; status: 'ready'; file: File } | { key: string; status: 'failed' }

type Priority = 'background' | 'foreground'

export type Render = (input: VideoInput, options: VideoOptions) => Promise<File>

export const createVideoStore = (render: Render) => {
  let current: Prepared | null = null
  let controller: AbortController | null = null
  let priority: Priority = 'background'
  let pending: Promise<void> = Promise.resolve()
  const listeners = new Set<() => void>()

  const publish = (next: Prepared | null) => {
    current = next
    listeners.forEach((listener) => listener())
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }

  const snapshot = () => current

  const stop = () => {
    if (!controller) return
    controller.abort()
    controller = null
    publish(null)
  }

  const run = async (key: string, build: () => VideoInput, background: boolean) => {
    stop()
    const own = new AbortController()
    controller = own
    priority = background ? 'background' : 'foreground'
    publish({ key, status: 'running', percent: 0 })
    try {
      const file = await render(build(), {
        signal: own.signal,
        background,
        onProgress: (amount) => controller === own && publish({ key, status: 'running', percent: Math.floor(amount * 100) }),
      })
      own.signal.throwIfAborted()
      controller = null
      publish({ key, status: 'ready', file })
    } catch {
      if (controller !== own) return
      controller = null
      publish({ key, status: 'failed' })
    }
  }

  const ensure = (key: string, build: () => VideoInput, { background = true }: { background?: boolean } = {}): Promise<void> => {
    if (current?.key !== key) return (pending = run(key, build, background))
    if (current.status === 'failed' && !background) return (pending = run(key, build, false))
    if (!background) priority = 'foreground'
    return pending
  }

  return { subscribe, snapshot, stop, ensure, priority: () => priority }
}

export const { subscribe, snapshot, stop: stopPrerender, ensure: ensureVideo } = createVideoStore(async (input, options) => (await import('./video')).renderVideo(input, options))
