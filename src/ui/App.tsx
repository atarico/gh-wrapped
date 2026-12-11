import { useEffect, useState } from 'react'
import { fontsReady } from '../render/fonts'
import { preloadImage } from '../render/images'
import { COPY, type Copy } from '../story/copy'
import type { Locale } from '../story/locale'
import { slideImages } from '../story/slides'
import { advance, complete, emptyProgress } from '../wrapped/progress'
import type { Progress } from '../wrapped/progress'
import type { Wrapped } from '../wrapped/types'
import { readEvents } from './events'
import { buddyShown, claim, owns, release } from './owner'
import { Gate } from './Gate'
import { storyFrom } from './source'
import { Story } from './Story'

type State =
  | { status: 'loading' }
  | { status: 'making'; progress: Progress }
  | { status: 'made'; login: string; progress: Progress }
  | { status: 'ready'; wrapped: Wrapped }
  | { status: 'missing'; login: string }
  | { status: 'failed' }
  | { status: 'forgetting' }
  | { status: 'deleted' }
  | { status: 'ask' }

const FLAG_MS = 1600

export type Boot = { locale: Locale; login: string; make: boolean; failed: boolean; forget: boolean }

const initial = ({ login, make, failed, forget }: Boot): State => {
  if (forget) return { status: 'forgetting' }
  if (make) return { status: 'making', progress: emptyProgress() }
  if (failed) return { status: 'failed' }
  return login ? { status: 'loading' } : { status: 'ask' }
}

const load = async (name: string): Promise<State> => {
  const encoded = encodeURIComponent(name)
  try {
    const [wrapped] = await Promise.all([
      storyFrom(`/api/story?u=${encoded}`).then((story) => story ?? storyFrom(`/data/${encoded}.json`)),
      fontsReady(),
    ])
    if (!wrapped) return { status: 'missing', login: name }
    await Promise.all(slideImages(wrapped).map(preloadImage))
    return { status: 'ready', wrapped }
  } catch {
    return { status: 'failed' }
  }
}

const make = async (onProgress: (progress: Progress) => void): Promise<State> => {
  const response = await fetch('/api/story', { method: 'POST' })
  if (!response.ok || !response.body) return { status: 'failed' }
  let progress = emptyProgress()
  let made: State | null = null
  let announce = (_state: State) => {}
  const ready = new Promise<State>((resolve) => (announce = resolve))
  const reading = readEvents(response.body, (event) => {
    if (made) return
    if (event.type === 'ready') {
      claim(event.login)
      made = { status: 'made', login: event.login, progress: complete(progress) }
      announce(made)
      return
    }
    progress = advance(progress, event)
    onProgress(progress)
  }).then((): State => ({ status: 'failed' }))
  return Promise.race([ready, reading])
}

const forgetStory = async (locale: Locale): Promise<State> => {
  try {
    const response = await fetch('/api/forget', { method: 'POST' })
    if (!response.ok) return { status: 'failed' }
    const { login } = (await response.json()) as { login?: string }
    if (login) release(login)
    history.replaceState(null, '', `/?lang=${locale}`)
    return { status: 'deleted' }
  } catch {
    return { status: 'failed' }
  }
}

let forgetting: Promise<State> | null = null

const forgetOnce = (locale: Locale) => (forgetting ??= forgetStory(locale))

const listeners = new Set<(progress: Progress) => void>()
let making: Promise<State> | null = null

const makeOnce = (onProgress: (progress: Progress) => void) => {
  listeners.add(onProgress)
  making ??= make((progress) => listeners.forEach((listener) => listener(progress)))
  return { result: making, release: () => listeners.delete(onProgress) }
}

const lineOf = (state: State, ui: Copy['ui']): string => {
  if (state.status === 'missing') return ui.missing(state.login)
  if (state.status === 'failed') return ui.failed
  if (state.status === 'deleted') return ui.deleted
  return state.status === 'making' || state.status === 'made' ? ui.making : ui.tagline
}

const moodOf = (state: State) => {
  if (state.status === 'making') return 'search'
  if (state.status === 'made') return 'done'
  if (state.status === 'missing' || state.status === 'failed') return 'sad'
  return 'greet'
}

export function App({ boot }: { boot: Boot }) {
  const { locale, login } = boot
  const { ui } = COPY[locale]
  const [state, setState] = useState<State>(() => initial(boot))

  useEffect(() => {
    let live = true
    const settle = (next: State) => live && setState(next)
    if (state.status === 'making') {
      const run = makeOnce((progress) => settle({ status: 'making', progress }))
      run.result.then(settle, () => settle({ status: 'failed' }))
      return () => {
        live = false
        run.release()
      }
    }
    if (state.status === 'forgetting') forgetOnce(locale).then(settle)
    if (state.status === 'loading') load(login).then(settle)
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    if (state.status !== 'made') return
    const open = setTimeout(() => location.replace(`/${state.login}?lang=${locale}`), buddyShown() ? FLAG_MS : 0)
    return () => clearTimeout(open)
  }, [state])

  if (state.status === 'ready') return <Story wrapped={state.wrapped} locale={locale} own={owns(state.wrapped.user.login)} />
  if (state.status === 'loading') return <main className="stage" />

  return <Gate ui={ui} locale={locale} line={lineOf(state, ui)} busy={state.status === 'making' || state.status === 'made' || state.status === 'forgetting'} mood={moodOf(state)} progress={state.status === 'making' || state.status === 'made' ? state.progress : null} />
}
