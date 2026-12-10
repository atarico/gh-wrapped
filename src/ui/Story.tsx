import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { Sheet } from './Sheet'
import { Sound } from './Sound'
import { Video } from './Video'

type Sharing = 'idle' | 'busy' | 'saved'

const DOWNLOAD = 'M8 2.5v7.5m0 0L5 7m3 3 3-3M3 13h10'
const SAVED = 'm3.5 8.5 3 3 6-7'
const BUDDY_HOME = 0.86

export function Story({ wrapped, locale, own }: { wrapped: Wrapped; locale: Locale; own: boolean }) {
  const { ui } = COPY[locale]
  const label: Record<Sharing, string> = { idle: ui.share, busy: ui.rendering, saved: ui.saved }
  const slides = useMemo(() => buildSlides(wrapped, locale), [wrapped, locale])
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState<Sharing>('idle')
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === ' ') move(1)
      if (event.key === 'ArrowLeft') move(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [move])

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
      <ol className="progress" aria-label={ui.story(index + 1, slides.length)}>
        {slides.map((item, position) => (
          <li key={item.id} data-done={position <= index} />
        ))}
      </ol>
      <button type="button" className="zone zone-back" aria-label={ui.previous} onClick={() => move(-1)} />
      <button type="button" className="zone zone-next" aria-label={ui.next} onClick={() => move(1)} />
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
