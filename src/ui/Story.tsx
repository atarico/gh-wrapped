import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { portraitFor, reactionFor } from '../mascot/reactions'
import { layoutSlide } from '../render/layout'
import { PALETTES } from '../render/theme'
import { shareCard } from '../share/card'
import { COPY } from '../story/copy'
import { LOCALES, LOCALE_NAMES, withLocale, type Locale } from '../story/locale'
import { buildSlides, slideText } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import { Backdrop } from './Backdrop'
import { Brand } from './Brand'
import { Buddy, BuddyToggle, useBuddy, type BuddyCue } from './Buddy'
import { Links } from './Links'
import { Pause } from './Pause'
import { Sheet } from './Sheet'
import { Sound } from './Sound'
import { Video } from './Video'

type Sharing = 'idle' | 'busy' | 'saved'

const DOWNLOAD = 'M8 2.5v7.5m0 0L5 7m3 3 3-3M3 13h10'
const SAVED = 'm3.5 8.5 3 3 6-7'
const BUDDY_HOME = 0.86
const SLIDE_MS = 7000
const HOLD_MS = 250
const INTERACTIVE = 'button, a, select, input, textarea, dialog'

export function Story({ wrapped, locale, own }: { wrapped: Wrapped; locale: Locale; own: boolean }) {
  const { ui } = COPY[locale]
  const label: Record<Sharing, string> = { idle: ui.share, busy: ui.rendering, saved: ui.saved }
  const slides = useMemo(() => buildSlides(wrapped, locale), [wrapped, locale])
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState<Sharing>('idle')
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [hidden, setHidden] = useState(() => document.hidden)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const holding = useRef(false)
  const [shareCue, setShareCue] = useState<BuddyCue | null>(null)
  const buddy = useBuddy()
  const slide = slides[index] ?? slides[0]
  const ops = useMemo(() => (slide ? layoutSlide(slide) : []), [slide])
  const palette = PALETTES[slide?.palette ?? 'violet']

  const move = useCallback(
    (step: number) => {
      setShareCue(null)
      setIndex((current) => Math.min(slides.length - 1, Math.max(0, current + step)))
    },
    [slides.length],
  )

  const togglePause = useCallback(() => setPaused((current) => !current), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('dialog')) return
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
      if (event.key === ' ' && !target?.closest(INTERACTIVE)) {
        event.preventDefault()
        togglePause()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [move, togglePause])

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => () => clearTimeout(holdTimer.current), [])

  const startHold = () => {
    holding.current = false
    clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => {
      holding.current = true
      setHeld(true)
    }, HOLD_MS)
  }

  const endHold = () => {
    clearTimeout(holdTimer.current)
    setHeld(false)
  }

  const tap = (step: number) => {
    if (holding.current) {
      holding.current = false
      return
    }
    move(step)
  }

  const holdHandlers = { onPointerDown: startHold, onPointerUp: endHold, onPointerCancel: endHold, onPointerLeave: endHold, onContextMenu: (event: React.SyntheticEvent) => event.preventDefault(), onMouseDown: (event: React.SyntheticEvent) => event.preventDefault() }
  const running = !paused && !held && !hidden

  if (!slide) return null

  const cue: BuddyCue = shareCue ?? { id: `slide:${slide.id}`, act: reactionFor(slide.id, wrapped, BUDDY_HOME) }

  const share = async () => {
    setSharing('busy')
    setShareCue({ id: `share:${Date.now()}`, act: 'work' })
    const outcome = await shareCard({
      ops,
      palette,
      days: wrapped.calendar.days,
      handle: wrapped.user.login,
      year: wrapped.year,
      name: slide.id,
      buddy: buddy.on ? portraitFor(slide.id, wrapped) : undefined,
    }).catch(() => 'idle' as const)
    setSharing(outcome === 'saved' ? 'saved' : 'idle')
    setShareCue({ id: `shared:${Date.now()}`, act: outcome === 'idle' ? [] : 'done' })
    if (outcome === 'saved') setTimeout(() => setSharing('idle'), 1800)
  }

  return (
    <main className="stage" style={{ '--accent': palette.accent } as React.CSSProperties}>
      <Backdrop palette={palette} days={wrapped.calendar.days} />
      <Sheet ops={ops} palette={palette} />
      <p className="sr-only" aria-live="polite">
        {slideText(slide)}
      </p>
      <ol className="progress" aria-label={ui.story(index + 1, slides.length)} data-running={running} style={{ '--slide-ms': `${SLIDE_MS}ms` } as React.CSSProperties}>
        {slides.map((item, position) => (
          <li key={item.id} data-state={position < index ? 'done' : position === index ? 'active' : 'todo'} onAnimationEnd={position === index ? () => move(1) : undefined} />
        ))}
      </ol>
      <button type="button" className="zone zone-back" aria-label={ui.previous} onClick={() => tap(-1)} {...holdHandlers} />
      <button type="button" className="zone zone-next" aria-label={ui.next} onClick={() => tap(1)} {...holdHandlers} />
      {buddy.on && <Buddy cue={cue} home={BUDDY_HOME} place="story" />}
      <footer className="actions">
        {own ? (
          <button type="button" className="share" disabled={sharing === 'busy'} onClick={share}>
            {label[sharing]}
          </button>
        ) : (
          <>
            <a className="share" href={`/?lang=${locale}`}>
              {ui.getYours}
            </a>
            <button type="button" className="round" aria-label={ui.download} disabled={sharing === 'busy'} onClick={share}>
              <svg viewBox="0 0 16 16" aria-hidden data-stroke>
                <path d={sharing === 'saved' ? SAVED : DOWNLOAD} />
              </svg>
            </button>
          </>
        )}
        <Links ui={ui} login={wrapped.user.login} year={wrapped.year} own={own} />
      </footer>
      <header className="bar">
        <Brand />
        <div>
          <Video ui={ui} slides={slides} wrapped={wrapped} buddy={buddy.on} onCue={setShareCue} />
          <BuddyToggle label={ui.mascot} on={buddy.on} onToggle={buddy.toggle} />
          <Pause label={ui.pause} paused={paused} onToggle={togglePause} />
          <Sound label={ui.sound} />
          <select className="language" aria-label={ui.language} value={locale} onChange={(event) => location.assign(withLocale(event.target.value as Locale))}>
            {LOCALES.map((option) => (
              <option key={option} value={option}>
                {LOCALE_NAMES[option]}
              </option>
            ))}
          </select>
        </div>
      </header>
    </main>
  )
}
