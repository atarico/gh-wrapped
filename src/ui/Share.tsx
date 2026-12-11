import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { shareCard } from '../share/card'
import { canShareFiles, deliver, shareable } from '../share/deliver'
import { frameOf, videoInputOf, videoKeyOf } from '../share/frames'
import { ensureVideo, snapshot, subscribe } from '../share/prerender'
import { videoSupported } from '../share/support'
import { storyUrl } from '../project'
import type { Copy } from '../story/copy'
import type { Locale } from '../story/locale'
import type { Slide } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import type { BuddyCue } from './Buddy'
import { LINKEDIN_FEED, linkedinIntent, postText, xIntent } from './intents'
import { doneText, initialShare, labelOf, shareReducer, type Destination, type Scope } from './shareState'

type Props = {
  ui: Copy['ui']
  locale: Locale
  slides: Slide[]
  slide: Slide
  wrapped: Wrapped
  own: boolean
  buddy: boolean
  open: boolean
  onClose: () => void
  onCue: (cue: BuddyCue) => void
}

const TITLE = 'share-title'
const LEGEND = 'share-scope'
const IMAGE_TYPE = 'image/png'
const VIDEO_TYPE = 'video/mp4'
const SHARE = 'M8 10V2.5m0 0L5.2 5.3M8 2.5l2.8 2.8M3 9v3.5A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V9'
const CLOSE = 'm4 4 8 8m0-8-8 8'
const INSTAGRAM =
  'M5.5 2h5A3.5 3.5 0 0 1 14 5.5v5a3.5 3.5 0 0 1-3.5 3.5h-5A3.5 3.5 0 0 1 2 10.5v-5A3.5 3.5 0 0 1 5.5 2ZM8 5.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4ZM11.7 4.3h.01'
const LINKEDIN =
  'M2 5.7h2.6V14H2Zm1.3-4.2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM6.2 5.7h2.5v1.1c.4-.7 1.3-1.3 2.6-1.3 2.7 0 3.2 1.7 3.2 4V14h-2.6v-4c0-1 0-2.2-1.3-2.2S9 8.8 9 9.9V14H6.2Z'
const X = 'M12.6 1.5h2.2l-4.8 5.5 5.7 7.5h-4.5L7.7 9.9l-4 4.6H1.5l5.2-5.9L1.2 1.5h4.6l3.2 4.2Zm-.8 11.7h1.2L5 2.8H3.7Z'
const DOWNLOAD = 'M8 2.5v7.5m0 0L5 7m3 3 3-3M3 13h10'
const LINK =
  'M6.9 9.1a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.7.7M9.1 6.9a3 3 0 0 0-4.2 0L2.6 9.2a3 3 0 0 0 4.2 4.2l.7-.7'

const POPUP_FEATURES = 'noopener,noreferrer'

type Entry = { id: Destination; path: string; stroke: boolean }

const DESKTOP: Entry[] = [
  { id: 'instagram', path: INSTAGRAM, stroke: true },
  { id: 'linkedin', path: LINKEDIN, stroke: false },
  { id: 'x', path: X, stroke: false },
  { id: 'link', path: LINK, stroke: true },
  { id: 'download', path: DOWNLOAD, stroke: true },
]

const PHONE: Entry[] = [
  { id: 'native', path: SHARE, stroke: true },
  { id: 'linkedin', path: LINKEDIN, stroke: false },
  { id: 'x', path: X, stroke: false },
  { id: 'link', path: LINK, stroke: true },
]

export const ShareIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden data-stroke>
    <path d={SHARE} />
  </svg>
)

function Body({ ui, locale, slides, slide, wrapped, own, buddy, onClose, onCue }: Omit<Props, 'open'>) {
  const [supported, setSupported] = useState(false)
  const [scope, setScope] = useState<Scope>('slide')
  const [{ task, waiting, delivering }, dispatch] = useReducer(shareReducer, initialShare)
  const videoKey = videoKeyOf(wrapped, locale, buddy)
  const prepared = useSyncExternalStore(subscribe, snapshot)
  const ahead = prepared?.key === videoKey ? prepared : null
  const native = canShareFiles(scope === 'story' ? VIDEO_TYPE : IMAGE_TYPE)
  const busy = task.status === 'busy'
  const login = wrapped.user.login

  useEffect(() => {
    let mounted = true
    videoSupported().then((yes) => mounted && setSupported(yes))
    return () => {
      mounted = false
    }
  }, [])

  const hand = async (file: File, destination: Destination) => {
    if (delivering) return
    dispatch({ type: 'handing' })
    const outcome = await deliver(file).catch(() => 'cancelled' as const)
    if (outcome === 'cancelled') return dispatch({ type: 'declined' })
    dispatch({ type: 'delivered', text: doneText(ui, outcome, destination, scope) })
  }

  const rendered = (file: File, destination: Destination) => {
    onCue({ id: `rendered:${Date.now()}`, act: 'done' })
    const canShare = shareable(file)
    dispatch({ type: 'rendered', file, destination, shareable: canShare })
    if (!canShare) hand(file, destination)
  }

  useEffect(() => {
    if (!waiting) return
    if (ahead?.status === 'running') return dispatch({ type: 'progress', percent: ahead.percent })
    if (ahead?.status === 'ready') return rendered(ahead.file, waiting)
    dispatch({ type: ahead ? 'failed' : 'cancelled' })
    if (ahead) onCue({ id: `failed:${Date.now()}`, act: [] })
  }, [ahead])

  const produceSlide = async (destination: Destination) => {
    dispatch({ type: 'picked', destination, percent: null, wait: false })
    onCue({ id: `render:${Date.now()}`, act: 'work' })
    try {
      const outcome = await shareCard({ ...frameOf(slide, wrapped, buddy), name: slide.id })
      onCue({ id: `rendered:${Date.now()}`, act: 'done' })
      if (outcome === 'cancelled') return dispatch({ type: 'cancelled' })
      dispatch({ type: 'delivered', text: doneText(ui, outcome, destination, scope) })
    } catch {
      dispatch({ type: 'failed' })
      onCue({ id: `failed:${Date.now()}`, act: [] })
    }
  }

  const produceStory = (destination: Destination) => {
    dispatch({ type: 'picked', destination, percent: ahead?.status === 'running' ? ahead.percent : 0, wait: true })
    onCue({ id: `render:${Date.now()}`, act: 'work' })
    ensureVideo(videoKey, () => videoInputOf(slides, wrapped, buddy), { background: false })
  }

  const copyLink = async () => {
    const copied = await navigator.clipboard.writeText(storyUrl(login)).then(() => true, () => false)
    dispatch(copied ? { type: 'delivered', text: ui.copied } : { type: 'failed' })
  }

  const post = (destination: 'linkedin' | 'x') => {
    navigator.clipboard?.writeText(postText(ui, login, wrapped.year, own)).catch(() => undefined)
    window.open(destination === 'x' ? xIntent(ui, login, wrapped.year, own) : LINKEDIN_FEED, '_blank', POPUP_FEATURES)
  }

  const pick = (destination: Destination) => {
    if (destination === 'link') return copyLink()
    if (destination === 'linkedin' || destination === 'x') post(destination)
    if (scope === 'slide') return produceSlide(destination)
    if (ahead?.status === 'ready') return hand(ahead.file, destination)
    produceStory(destination)
  }

  const meter = task.status === 'busy' ? task.percent : scope === 'story' && ahead?.status === 'running' && task.status === 'idle' ? ahead.percent : null
  const note = { idle: '', busy: ui.rendering, ready: ui.videoReady, done: task.status === 'done' ? task.text : '', failed: ui.failed }[task.status]
  const scopes: [Scope, string][] = supported ? [['slide', ui.thisSlide], ['story', ui.wholeStory]] : [['slide', ui.thisSlide]]

  return (
    <div className="share-body">
      <header>
        <h1 id={TITLE}>{ui.share}</h1>
        <button type="button" className="round" aria-label={ui.close} onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden data-stroke>
            <path d={CLOSE} />
          </svg>
        </button>
      </header>
      {supported && (
        <fieldset className="scope" disabled={busy} aria-labelledby={LEGEND}>
          <legend id={LEGEND} className="sr-only">
            {ui.scope}
          </legend>
          {scopes.map(([id, label]) => (
            <label key={id}>
              <input type="radio" name="scope" value={id} checked={scope === id} onChange={() => setScope(id)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      )}
      <ul className="destinations" data-native={native}>
        {(native ? PHONE : DESKTOP).map(({ id, path, stroke }) => {
          const label = labelOf(ui, id, scope, native)
          const icon = (
            <svg viewBox="0 0 16 16" aria-hidden data-stroke={stroke}>
              <path d={path} />
            </svg>
          )
          const href = native ? (id === 'x' ? xIntent(ui, login, wrapped.year, own) : id === 'linkedin' ? linkedinIntent(login) : null) : null
          return (
            <li key={id} data-primary={id === 'native'}>
              {href ? (
                <a href={href} target="_blank" rel="noreferrer">
                  {icon}
                  <span>{label}</span>
                </a>
              ) : (
                <button type="button" disabled={busy} onClick={() => pick(id)}>
                  {icon}
                  <span>{label}</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {native && <p className="hint">{ui.pickApp}</p>}
      {meter !== null && (
        <div className="meter" role="progressbar" aria-label={ui.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={meter}>
          <i style={{ width: `${meter}%` }} />
          <b aria-hidden>{ui.videoProgress(meter)}</b>
        </div>
      )}
      {task.status === 'ready' && (
        <button type="button" className="share" onClick={() => hand(task.file, task.destination)}>
          {ui.shareNow}
        </button>
      )}
      <p className="note" role="status" data-failed={task.status === 'failed'}>
        {note}
      </p>
    </div>
  )
}

export function Share(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { open, onClose } = props

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog ref={dialog} className="share-dialog" aria-labelledby={TITLE} onClose={onClose} {...{ closedby: 'any' }}>
      {open && <Body {...props} />}
    </dialog>
  )
}
