import { PALETTES } from '../render/theme'
import type { Copy } from '../story/copy'
import type { Progress } from '../wrapped/progress'
import { LOCALES, LOCALE_NAMES, withLocale, type Locale } from '../story/locale'
import { Buddy, buddyShown } from './Buddy'
import { Backdrop, demoDays } from './Backdrop'
import { Brand } from './Brand'
import { Star } from './Star'

const SAMPLES = [1, 2, 3]
const BUDDY_HOME = 0.78
const showBuddy = buddyShown()
const DEMO = demoDays()
const AUTHOR = { handle: 'atarico', url: 'https://github.com/atarico' } as const

type Props = { ui: Copy['ui']; locale: Locale; line: string; busy: boolean; mood: 'greet' | 'work' | 'search' | 'done' | 'sad'; progress: Progress | null }

export function Gate({ ui, locale, line, busy, mood }: Props) {
  return (
    <main className="stage gate">
      <Backdrop palette={PALETTES.violet} days={DEMO} />
      <section>
        <div className="samples" aria-hidden>
          {SAMPLES.map((sample) => (
            <img key={sample} src={`/preview/${locale}-${sample}.jpg`} alt="" width={432} height={768} draggable={false} />
          ))}
        </div>
        <h1>
          <Brand large />
        </h1>
        <p aria-live="polite">{line}</p>
        {!busy && (
          <>
            <a className="enter" href={`/api/auth/login?lang=${locale}`}>
              {ui.signIn}
            </a>
            <small>{ui.consent}</small>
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
