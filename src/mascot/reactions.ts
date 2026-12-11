import { localHour } from '../story/format'
import type { SlideId } from '../story/slides'
import { DAWN_HOUR, NIGHT_OWL_SHARE } from '../story/traits'
import type { Wrapped } from '../wrapped/types'
import { chain, cheer, doze, excited, finish, hop, look, love, smile, sprint, starry, walk, work, type Step } from './acts'
import type { Portrait } from './portrait'

const earlyBird = ({ firstCommit: first }: Wrapped) => first !== null && localHour(first.at, first.offset) < DAWN_HOUR

const nightOwl = (wrapped: Wrapped) => wrapped.clock.nightShare >= NIGHT_OWL_SHARE

type Reactions = Record<SlideId, (wrapped: Wrapped, home: number) => Step[]>

const REACTIONS: Reactions = {
  intro: () => [cheer],
  'first-commit': (wrapped) => [earlyBird(wrapped) ? doze : starry],
  year: (_, home) => [walk(home > 0.5 ? 0.1 : 0.9), look, walk(home)],
  streak: (_, home) => [sprint(home > 0.5 ? 0.08 : 0.92), walk(home)],
  month: () => [excited],
  clock: (wrapped) => [nightOwl(wrapped) ? doze : chain(look, smile)],
  languages: () => [work(4), smile],
  repos: () => [finish(4)],
  trail: () => [finish(4)],
  orgs: () => [love],
  external: () => [excited, finish(3)],
  stars: () => [starry],
  achievements: () => [starry],
  archetype: () => [hop(3, 5), finish(5)],
  thanks: () => [love],
}

export const reactionFor = (slide: SlideId, wrapped: Wrapped, home: number): Step[] => REACTIONS[slide](wrapped, home)

const ASLEEP: Portrait = { face: 'sleep', emote: 'sleep' }
const FLAG: Portrait = { face: 'proud', flag: true }
const STAR: Portrait = { face: 'proud', emote: 'star' }
const WORKING: Portrait = { face: 'focus', sparks: true }

const LOVING: Portrait = { face: 'love', emote: 'heart' }
const HAPPY: Portrait = { face: 'happy' }

const PORTRAITS: Record<SlideId, (wrapped: Wrapped) => Portrait> = {
  intro: () => LOVING,
  orgs: () => LOVING,
  'first-commit': (wrapped) => (earlyBird(wrapped) ? ASLEEP : STAR),
  streak: () => WORKING,
  languages: () => WORKING,
  month: () => ({ face: 'happy', emote: 'alert' }),
  clock: (wrapped) => (nightOwl(wrapped) ? ASLEEP : HAPPY),
  repos: () => FLAG,
  trail: () => FLAG,
  external: () => FLAG,
  archetype: () => FLAG,
  stars: () => STAR,
  achievements: () => STAR,
  year: () => HAPPY,
  thanks: () => HAPPY,
}

export const portraitFor = (slide: SlideId, wrapped: Wrapped): Portrait => PORTRAITS[slide](wrapped)
