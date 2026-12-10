import type { VideoInput } from './video'

export type Prepared = { key: string; status: 'running'; percent: number } | { key: string; status: 'ready'; file: File } | { key: string; status: 'failed' }

let current: Prepared | null = null
let controller: AbortController | null = null
const listeners = new Set<() => void>()

const publish = (next: Prepared | null) => {
  current = next
  listeners.forEach((listener) => listener())
}

export const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const snapshot = () => current

export const stopPrerender = () => {
  if (!controller) return
  controller.abort()
  controller = null
  publish(null)
}

export const startPrerender = async (key: string, build: () => VideoInput) => {
  if (current?.key === key) return
  stopPrerender()
  const own = new AbortController()
  controller = own
  publish({ key, status: 'running', percent: 0 })
  try {
    const { renderVideo } = await import('./video')
    const file = await renderVideo(build(), {
      signal: own.signal,
      background: true,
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
