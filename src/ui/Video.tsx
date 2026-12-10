import { useEffect, useRef, useState } from 'react'
import { portraitFor } from '../mascot/reactions'
import { layoutSlide } from '../render/layout'
import { PALETTES } from '../render/theme'
import { deliver, shareable } from '../share/deliver'
import type { Frame } from '../share/frame'
import { videoSupported } from '../share/support'
import type { Copy } from '../story/copy'
import type { Slide } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import type { BuddyCue } from './Buddy'

type Filming =
  | { status: 'idle' }
  | { status: 'busy'; percent: number }
  | { status: 'ready'; file: File }
  | { status: 'done'; outcome: 'shared' | 'saved' }

const PLAY = 'M4.5 3.2v9.6L12.5 8Z'
const DONE_MS = 1800
const FAILED_MS = 4000

export function Video({ ui, slides, wrapped, buddy, onCue }: { ui: Copy['ui']; slides: Slide[]; wrapped: Wrapped; buddy: boolean; onCue: (cue: BuddyCue) => void }) {
  const [supported, setSupported] = useState(false)
  const [filming, setFilming] = useState<Filming>({ status: 'idle' })
  const [failed, setFailed] = useState(false)
  const running = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const delivering = useRef(false)

  useEffect(() => {
    let mounted = true
    const stop = () => running.current?.abort()
    videoSupported().then((yes) => mounted && setSupported(yes))
    addEventListener('pagehide', stop)
    return () => {
      mounted = false
      removeEventListener('pagehide', stop)
      clearTimeout(timer.current)
      stop()
    }
  }, [])

  if (!supported) return null

  const later = (ms: number, action: () => void) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(action, ms)
  }

  const frames = (): Frame[] =>
    slides.map((slide) => ({
      ops: layoutSlide(slide),
      palette: PALETTES[slide.palette],
      days: wrapped.calendar.days,
      handle: wrapped.user.login,
      year: wrapped.year,
      buddy: buddy ? portraitFor(slide.id, wrapped) : undefined,
    }))

  const hand = async (file: File) => {
    if (delivering.current) return
    delivering.current = true
    const outcome = await deliver(file).finally(() => (delivering.current = false))
    if (outcome === 'cancelled') return
    setFilming({ status: 'done', outcome })
    later(DONE_MS, () => setFilming({ status: 'idle' }))
  }

  const film = async () => {
    const controller = new AbortController()
    running.current = controller
    clearTimeout(timer.current)
    setFailed(false)
    setFilming({ status: 'busy', percent: 0 })
    onCue({ id: `video:${Date.now()}`, act: 'work' })
    try {
      const { renderVideo } = await import('../share/video')
      const file = await renderVideo(
        { frames: frames(), name: `gh-wrapped-${wrapped.user.login}-${wrapped.year}` },
        { signal: controller.signal, onProgress: (amount) => setFilming({ status: 'busy', percent: Math.floor(amount * 100) }) },
      )
      controller.signal.throwIfAborted()
      onCue({ id: `filmed:${Date.now()}`, act: 'done' })
      if (shareable(file)) setFilming({ status: 'ready', file })
      else await hand(file)
    } catch {
      setFilming({ status: 'idle' })
      if (controller.signal.aborted) return
      setFailed(true)
      later(FAILED_MS, () => setFailed(false))
      onCue({ id: `failed:${Date.now()}`, act: [] })
    } finally {
      running.current = null
    }
  }

  const label = {
    idle: ui.video,
    busy: filming.status === 'busy' ? ui.videoProgress(filming.percent) : ui.video,
    ready: ui.shareVideo,
    done: filming.status === 'done' && filming.outcome === 'shared' ? ui.videoShared : ui.saved,
  }[filming.status]

  const status = failed ? ui.failed : { idle: '', busy: ui.rendering, ready: ui.videoReady, done: label }[filming.status]

  return (
    <>
      <button
        type="button"
        className="video"
        aria-label={filming.status === 'idle' ? ui.videoLabel : label}
        data-ready={filming.status === 'ready'}
        disabled={filming.status === 'busy' || filming.status === 'done'}
        onClick={() => (filming.status === 'ready' ? hand(filming.file) : film())}
      >
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d={PLAY} />
        </svg>
        {label}
      </button>
      <span className={failed ? 'notice' : 'sr-only'} aria-live="polite">
        {status}
      </span>
    </>
  )
}
