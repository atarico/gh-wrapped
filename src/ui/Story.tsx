import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reactionFor } from '../mascot/reactions'
import { videoInputOf, videoKeyOf } from '../share/frames'
import { ensureVideo, stopPrerender } from '../share/prerender'
import { videoSupported } from '../share/support'
import { AUTHOR } from '../project'
import { bottomOf, layoutSlide } from '../render/layout'
import { CARD, PALETTES } from '../render/theme'
import { COPY } from '../story/copy'
import { LOCALES, LOCALE_NAMES, withLocale, type Locale } from '../story/locale'
import { buildSlides, slideText, thanksSlide } from '../story/slides'
import type { Wrapped } from '../wrapped/types'
import { Backdrop } from './Backdrop'
import { Brand } from './Brand'
import { Star } from './Star'
import { Buddy, BuddyToggle, useBuddy, type BuddyCue } from './Buddy'
import { Pause } from './Pause'
import { Forget } from './Forget'
import { Share, ShareIcon } from './Share'
import { Sheet } from './Sheet'
import { Sound } from './Sound'

const BUDDY_HOME = 0.86
const SLIDE_MS = 7000
const HOLD_MS = 250
const PREPARE_DELAY_MS = 1000
const INTERACTIVE = 'button, a, select, input, textarea, dialog'

export function Story({ wrapped, locale, own }: { wrapped: Wrapped; locale: Locale; own: boolean }) {
  const { ui, thanks } = COPY[locale]
  const slides = useMemo(() => buildSlides(wrapped, locale), [wrapped, locale])
  const shown = useMemo(() => [...slides, thanksSlide(locale, own)], [slides, locale, own])
  const [index, setIndex] = useState(0)
  const [shareOpen, setShareOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [hidden, setHidden] = useState(() => document.hidden)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const holding = useRef(false)
  const [shareCue, setShareCue] = useState<BuddyCue | null>(null)
  const buddy = useBuddy()
  const slide = shown[index] ?? shown[0]
  const card = slides[Math.min(index, slides.length - 1)] ?? slides[0]
  const outro = index >= slides.length
  const ops = useMemo(() => (slide ? layoutSlide(slide) : []), [slide])
  const palette = PALETTES[slide?.palette ?? 'github']

  const move = useCallback(
    (step: number) => {
      setShareCue(null)
      setIndex((current) => Math.min(shown.length - 1, Math.max(0, current + step)))
    },
    [shown.length],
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

  const videoKey = videoKeyOf(wrapped, locale, buddy.on)

  useEffect(() => {
    const stop = () => stopPrerender()
    addEventListener('pagehide', stop)
    return () => {
      removeEventListener('pagehide', stop)
      stop()
    }
  }, [videoKey])

  useEffect(() => {
    if (hidden) return
    let live = true
    const timer = setTimeout(async () => {
      if (!(await videoSupported()) || !live) return
      ensureVideo(videoKey, () => videoInputOf(slides, wrapped, buddy.on))
    }, PREPARE_DELAY_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [hidden, videoKey, slides, wrapped, buddy.on])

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
  const running = !paused && !held && !hidden && !shareOpen

  const closeShare = useCallback(() => setShareOpen(false), [])

  if (!slide || !card) return null

  const cue: BuddyCue = shareCue ?? { id: `slide:${slide.id}`, act: reactionFor(slide.id, wrapped, BUDDY_HOME) }

  return (
    <main className="stage" style={{ '--accent': palette.accent } as React.CSSProperties}>
      <Backdrop palette={palette} days={wrapped.calendar.days} />
      <Sheet ops={ops} palette={palette} />
      <p className="sr-only" aria-live="polite">
        {slideText(slide)}
      </p>
      <ol className="progress" aria-label={ui.story(index + 1, shown.length)} data-running={running} style={{ '--slide-ms': `${SLIDE_MS}ms` } as React.CSSProperties}>
        {shown.map((item, position) => (
          <li key={item.id} data-state={position < index ? 'done' : position === index ? 'active' : 'todo'} onAnimationEnd={position === index ? () => move(1) : undefined} />
        ))}
      </ol>
      <button type="button" className="zone zone-back" aria-label={ui.previous} onClick={() => tap(-1)} {...holdHandlers} />
      <button type="button" className="zone zone-next" aria-label={ui.next} onClick={() => tap(1)} {...holdHandlers} />
      {outro && (
        <nav className="thanks" aria-label={thanks.title} style={{ top: `${(bottomOf(ops) / CARD.width) * 100}cqw`, insetInline: `${(CARD.side / CARD.width) * 100}cqw` }}>
          <Star label={thanks.star} />
          <p>
            {ui.madeBy} @{AUTHOR.handle}
          </p>
          <div>
            <a href={AUTHOR.url} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={AUTHOR.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </div>
          {own && <Forget ui={ui} locale={locale} login={wrapped.user.login} />}
        </nav>
      )}
      {buddy.on && <Buddy cue={cue} home={BUDDY_HOME} place="story" />}
      <footer className="actions">
        {own ? (
          <button type="button" className="share" onClick={() => setShareOpen(true)}>
            <ShareIcon />
            {ui.share}
          </button>
        ) : (
          <>
            <a className="share" href={`/?lang=${locale}`}>
              {ui.getYours}
            </a>
            <button type="button" className="round" aria-label={ui.share} onClick={() => setShareOpen(true)}>
              <ShareIcon />
            </button>
          </>
        )}
      </footer>
      <Share ui={ui} locale={locale} slides={slides} slide={card} wrapped={wrapped} own={own} buddy={buddy.on} open={shareOpen} onClose={closeShare} onCue={setShareCue} />
      <header className="bar">
        <div>
          <Brand />
          <Star label={ui.star} compact />
        </div>
        <div>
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
