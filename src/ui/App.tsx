import { useEffect, useState } from 'react'
import { fontsReady } from '../render/fonts'
import { preloadImage } from '../render/images'
import { LOGIN } from '../project'
import { applyScript } from '../render/theme'
import { COPY } from '../story/copy'
import { detectLocale } from '../story/locale'
import { slideImages } from '../story/slides'
import { advance, complete, emptyProgress } from '../wrapped/progress'
import type { Progress, StoryEvent } from '../wrapped/progress'
import type { Wrapped } from '../wrapped/types'
import { buddyShown } from './Buddy'
import { claim, owns } from './owner'
import { Gate } from './Gate'
import { Story } from './Story'

type State =
  | { status: 'loading' }
  | { status: 'making'; progress: Progress }
  | { status: 'made'; login: string; progress: Progress }
  | { status: 'ready'; wrapped: Wrapped }
  | { status: 'missing'; login: string }
  | { status: 'failed' }
  | { status: 'ask' }

const FLAG_MS = 1600

const locale = detectLocale()
const { ui } = COPY[locale]
const params = new URLSearchParams(location.search)
const named = (params.get('u') ?? location.pathname.slice(1)).trim().toLowerCase()
const login = LOGIN.test(named) ? named : ''

document.documentElement.lang = locale
applyScript(locale)

const initial = (): State => {
  if (params.has('make')) return { status: 'making', progress: emptyProgress() }
  if (params.has('failed')) return { status: 'failed' }
  return login ? { status: 'loading' } : { status: 'ask' }
}

const storyFrom = async (url: string): Promise<Wrapped | null> => {
  const response = await fetch(url)
  const typed = response.headers.get('content-type')?.includes('json')
  return response.ok && typed ? ((await response.json()) as Wrapped) : null
}

const load = async (name: string): Promise<State> => {
  const encoded = encodeURIComponent(name)
  const [wrapped] = await Promise.all([
    storyFrom(`/api/story?u=${encoded}`).then((story) => story ?? storyFrom(`/data/${encoded}.json`)),
    fontsReady(),
  ])
  if (!wrapped) return { status: 'missing', login: name }
  await Promise.all(slideImages(wrapped).map(preloadImage))
  return { status: 'ready', wrapped }
}

const readEvents = async (body: ReadableStream<Uint8Array>, onEvent: (event: StoryEvent) => void): Promise<void> => {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const flush = (lines: string[]) => lines.filter((line) => line.trim() !== '').forEach((line) => onEvent(JSON.parse(line) as StoryEvent))
  for (;;) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    flush(lines)
    if (done) break
  }
  flush([buffer])
}

const make = async (onProgress: (progress: Progress) => void): Promise<State> => {
  const response = await fetch('/api/story', { method: 'POST' })
  if (!response.ok || !response.body) return { status: 'failed' }
  let progress = emptyProgress()
  let outcome: State = { status: 'failed' }
  await readEvents(response.body, (event) => {
    if (outcome.status !== 'failed') return
    if (event.type === 'ready') {
      claim(event.login)
      outcome = { status: 'made', login: event.login, progress: complete(progress) }
      return
    }
    progress = advance(progress, event)
    onProgress(progress)
  })
  return outcome
}

const lineOf = (state: State): string => {
  if (state.status === 'missing') return ui.missing(state.login)
  if (state.status === 'failed') return ui.failed
  return state.status === 'making' || state.status === 'made' ? ui.making : ui.tagline
}

const moodOf = (state: State) => {
  if (state.status === 'making') return 'search'
  if (state.status === 'made') return 'done'
  if (state.status === 'missing' || state.status === 'failed') return 'sad'
  return 'greet'
}

export function App() {
  const [state, setState] = useState<State>(initial)

  useEffect(() => {
    if (state.status === 'making') {
      const update = (progress: Progress) => setState({ status: 'making', progress })
      make(update).then(setState, () => setState({ status: 'failed' }))
    }
    if (state.status === 'loading') load(login).then(setState, () => setState({ status: 'missing', login }))
  }, [])

  useEffect(() => {
    if (state.status !== 'made') return
    const open = setTimeout(() => location.replace(`/${state.login}?lang=${locale}`), buddyShown() ? FLAG_MS : 0)
    return () => clearTimeout(open)
  }, [state])

  if (state.status === 'ready') return <Story wrapped={state.wrapped} locale={locale} own={owns(state.wrapped.user.login)} />
  if (state.status === 'loading') return <main className="stage" />

  return <Gate ui={ui} locale={locale} line={lineOf(state)} busy={state.status === 'making' || state.status === 'made'} mood={moodOf(state)} progress={state.status === 'making' || state.status === 'made' ? state.progress : null} />
}
