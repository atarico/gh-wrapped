import type { Stage } from '../../wrapped/progress'
import type { ArchetypeId } from '../../wrapped/types'

export type TrailKind = 'issues' | 'pulls' | 'reviews'

export type Copy = {
  ui: {
    share: string
    rendering: string
    saved: string
    close: string
    scope: string
    thisSlide: string
    wholeStory: string
    shareNow: string
    shareVideo: string
    shareImage: string
    pickApp: string
    postLinkedin: string
    postX: string
    linkedinVideo: string
    linkedinImage: string
    xVideo: string
    xImage: string
    savedInstagram: string
    shared: string
    previous: string
    next: string
    language: string
    story: (index: number, total: number) => string
    tagline: string
    signIn: string
    consent: string
    notice: (host: string) => string
    deleted: string
    forget: { open: string; title: string; body: (address: string) => string; cancel: string; confirm: string }
    sound: string
    pause: string
    mascot: string
    madeBy: string
    notAffiliated: string
    getYours: string
    videoProgress: (percent: number) => string
    videoReady: string
    copyLink: string
    star: string
    download: string
    copied: string
    shareText: (year: number) => string
    making: string
    progress: string
    stages: Record<Stage, string>
    repos: (done: number, total: number) => string
    failed: string
    missing: (login: string) => string
  }
  intro: { title: (name: string, year: number) => string; line: (contributions: string, hidden: string | null) => string }
  first: { early: string; usual: string; title: (day: string, time: string) => string; caption: (year: number) => string; since: (year: number, day: string) => string }
  year: { eyebrow: string; title: (days: string) => string; caption: (day: string, contributions: string) => string }
  streak: { eyebrow: string; title: (days: string) => string; caption: (from: string, to: string) => string }
  month: { eyebrow: string; title: (month: string) => string; caption: (most: string, month: string, typical: string) => string }
  clock: {
    eyebrow: string
    title: (hour: string) => string
    night: (share: string) => string
    weekend: (share: string) => string
    steady: (days: string) => string
  }
  languages: {
    eyebrow: string
    dominant: (name: string) => string
    many: (total: string) => string
    dominantLine: (share: string, name: string, others: string) => string
    manyLine: (total: string) => string
  }
  repos: { eyebrow: string; title: (name: string) => string; caption: (commits: string, repo: string, repos: string) => string }
  trail: { eyebrow: string; rows: Record<TrailKind, string>; title: (amount: string, kind: TrailKind) => string; caption: string }
  orgs: { eyebrow: string; single: (name: string) => string; many: (total: string) => string; caption: (name: string) => string }
  external: {
    eyebrow: string
    title: (name: string) => string
    caption: (stars: string, repo: string) => string
    many: (pulls: string, repos: string) => string
    one: (pulls: number) => string
  }
  stars: {
    eyebrow: string
    gained: (stars: string, year: number) => string
    total: (stars: string) => string
    caption: (total: string) => string
    lead: (name: string, stars: string) => string
  }
  achievements: { eyebrow: string; title: (total: number) => string; shelf: (names: string) => string; highest: (name: string, tier: number) => string }
  archetype: {
    eyebrow: string
    titles: Record<ArchetypeId, string>
    starter: (repos: string, share: string) => string
    finisher: (share: string, repo: string) => string
    night: (share: string) => string
    weekender: (share: string) => string
    reviewer: (reviews: string) => string
    gardener: (days: string) => string
  }
  thanks: { eyebrow: string; title: string; own: string; visitor: string; star: string }
}
