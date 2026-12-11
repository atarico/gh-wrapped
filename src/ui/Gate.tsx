import { AUTHOR } from '../project'
import { PALETTES } from '../render/theme'
import type { Cue } from '../mascot/companion'
import type { Copy } from '../story/copy'
import { STAGES, finished, fraction, started, type Progress } from '../wrapped/progress'
import { LOCALES, LOCALE_NAMES, withLocale, type Locale } from '../story/locale'
import { Buddy } from './Buddy'
import { Backdrop, demoDays } from './Backdrop'
import { Brand } from './Brand'
import { buddyShown } from './owner'
import { Star } from './Star'

const SAMPLES = [1, 2, 3]
const GRID_CELLS = 24
const GRID_TONES = 5
const GRID_STRIDE = 7
const GRID_SHIFT = 3
const TITLE_WIDTHS = [
  ['72%', '46%'],
  ['58%', '64%'],
  ['80%', '38%'],
] as const
const CAPTION_WIDTHS = [
  ['92%', '78%', '52%'],
  ['84%', '90%', '60%'],
  ['96%', '70%', '44%'],
] as const
const GHOST_PARTS = 1 + TITLE_WIDTHS[0].length + GRID_CELLS + CAPTION_WIDTHS[0].length
const PERCENT = 100
const BUDDY_HOME = 0.78
const showBuddy = buddyShown()
const DEMO = demoDays()
type Props = { ui: Copy['ui']; locale: Locale; line: string; busy: boolean; mood: Extract<Cue, string>; progress: Progress | null }

const toneOf = (index: number, card: number) => (index * GRID_STRIDE + card * GRID_SHIFT) % GRID_TONES

const wide = (width: string) => ({ '--w': width }) as React.CSSProperties

function GhostCard({ card, written }: { card: number; written: number }) {
  const on = (index: number) => (index < written ? '' : undefined)
  const titles = TITLE_WIDTHS[card] ?? TITLE_WIDTHS[0]
  const captions = CAPTION_WIDTHS[card] ?? CAPTION_WIDTHS[0]
  const gridAt = 1 + titles.length
  const captionAt = gridAt + GRID_CELLS
  return (
    <div className="ghost">
      <div className="ghost-head">
        <i className="ghost-avatar" data-on={on(0)} />
        <div className="ghost-lines">
          {titles.map((width, index) => (
            <i key={width} style={wide(width)} data-on={on(1 + index)} />
          ))}
        </div>
      </div>
      <div className="ghost-grid">
        {Array.from({ length: GRID_CELLS }, (_, index) => (
          <i key={index} data-tone={toneOf(index, card)} data-on={on(gridAt + index)} />
        ))}
      </div>
      <div className="ghost-lines">
        {captions.map((width, index) => (
          <i key={width + index} style={wide(width)} data-on={on(captionAt + index)} />
        ))}
      </div>
    </div>
  )
}

function Loading({ ui, progress }: { ui: Copy['ui']; progress: Progress }) {
  const percent = Math.round(fraction(progress) * PERCENT)
  const active = STAGES.find((stage) => started(progress[stage]) && !finished(progress[stage]))
  return (
    <div className="loading">
      <div className="gauge">
        <div
          className="gauge-track"
          role="progressbar"
          aria-label={ui.progress}
          aria-valuemin={0}
          aria-valuemax={PERCENT}
          aria-valuenow={percent}
        >
          <span className="gauge-fill" style={{ '--fill': percent / PERCENT } as React.CSSProperties} />
        </div>
        <span className="gauge-value" aria-hidden>
          {percent}%
        </span>
      </div>
      <ol className="stages">
        {STAGES.map((stage) => {
          const step = progress[stage]
          const state = finished(step) ? 'done' : started(step) ? 'active' : 'pending'
          return (
            <li key={stage} data-state={state} aria-current={state === 'active' ? 'step' : undefined}>
              <span className="stage-mark" aria-hidden />
              <span>{ui.stages[stage]}</span>
              {stage === 'commits' && step.total > 0 && <span className="stage-count">{ui.repos(step.done, step.total)}</span>}
            </li>
          )
        })}
      </ol>
      <p className="sr-only" role="status">
        {active ? ui.stages[active] : ''}
      </p>
    </div>
  )
}

export function Gate({ ui, locale, line, busy, mood, progress }: Props) {
  const filled = progress ? fraction(progress) * SAMPLES.length : 0
  return (
    <main className="stage gate">
      <Backdrop palette={PALETTES.github} days={DEMO} />
      <section>
        <div className="samples" aria-hidden>
          {SAMPLES.map((sample, card) =>
            progress ? (
              <GhostCard key={sample} card={card} written={Math.round(Math.min(1, Math.max(0, filled - card)) * GHOST_PARTS)} />
            ) : (
              <img key={sample} src={`/preview/${locale}-${sample}.jpg`} alt="" width={432} height={768} draggable={false} />
            ),
          )}
        </div>
        <h1>
          <Brand large />
        </h1>
        <p aria-live="polite">{line}</p>
        {progress && <Loading ui={ui} progress={progress} />}
        {!busy && (
          <>
            <a className="enter" href={`/api/auth/login?lang=${locale}`}>
              {ui.signIn}
            </a>
            <small>
              {ui.consent} {ui.notice(location.host)}
            </small>
            <nav className="languages" aria-label={ui.language}>
              {LOCALES.map((option) => (
                <a key={option} href={withLocale(option)} lang={option} aria-current={option === locale ? 'true' : undefined}>
                  {LOCALE_NAMES[option]}
                </a>
              ))}
            </nav>
            <Star label={ui.star} />
            <p className="credit">
              {ui.madeBy} <a href={AUTHOR.url} target="_blank" rel="noreferrer">@{AUTHOR.handle}</a> · {ui.notAffiliated}
            </p>
          </>
        )}
      </section>
      {showBuddy && <Buddy cue={{ id: mood, act: mood }} home={BUDDY_HOME} place="gate" />}
    </main>
  )
}
