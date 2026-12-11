import { localHour } from '../story/format'
import type { Wrapped } from '../wrapped/types'
import { chain, cheer, doze, excited, finish, hop, look, love, smile, sprint, starry, walk, work, type Step } from './acts'
import type { Portrait } from './portrait'

const NIGHT_OWL = 0.25
const DAWN = 6

const earlyBird = ({ firstCommit: first }: Wrapped) => first !== null && localHour(first.at, first.offset) < DAWN

const nightOwl = (wrapped: Wrapped) => wrapped.clock.nightShare >= NIGHT_OWL

export const reactionFor = (slide: string, wrapped: Wrapped, home: number): Step[] => {
  switch (slide) {
    case 'intro':
      return [cheer]
    case 'first-commit':
      return [earlyBird(wrapped) ? doze : starry]
    case 'year':
      return [walk(home > 0.5 ? 0.1 : 0.9), look, walk(home)]
    case 'streak':
      return [sprint(home > 0.5 ? 0.08 : 0.92), walk(home)]
    case 'month':
      return [excited]
    case 'clock':
      return [nightOwl(wrapped) ? doze : chain(look, smile)]
    case 'languages':
      return [work(4), smile]
    case 'repos':
    case 'trail':
      return [finish(4)]
    case 'orgs':
      return [love]
    case 'external':
      return [excited, finish(3)]
    case 'stars':
    case 'achievements':
      return [starry]
    case 'archetype':
      return [hop(3, 5), finish(5)]
    case 'thanks':
      return [love]
    default:
      return [smile]
  }
}

const ASLEEP: Portrait = { face: 'sleep', emote: 'sleep' }
const FLAG: Portrait = { face: 'proud', flag: true }
const STAR: Portrait = { face: 'proud', emote: 'star' }
const WORKING: Portrait = { face: 'focus', sparks: true }

export const portraitFor = (slide: string, wrapped: Wrapped): Portrait => {
  switch (slide) {
    case 'intro':
    case 'orgs':
      return { face: 'love', emote: 'heart' }
    case 'first-commit':
      return earlyBird(wrapped) ? ASLEEP : STAR
    case 'streak':
    case 'languages':
      return WORKING
    case 'month':
      return { face: 'happy', emote: 'alert' }
    case 'clock':
      return nightOwl(wrapped) ? ASLEEP : { face: 'happy' }
    case 'repos':
    case 'trail':
    case 'external':
    case 'archetype':
      return FLAG
    case 'stars':
    case 'achievements':
      return STAR
    default:
      return { face: 'happy' }
  }
}
