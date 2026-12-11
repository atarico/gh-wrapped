import type { PaletteId } from '../render/theme'
import type { ArchetypeId, Wrapped } from '../wrapped/types'
import { COPY, type Copy } from './copy'
import type { TrailKind } from './copy/types'
import { capitalised, createFormat, firstName, localDay, localHour, monthTotals, type Format } from './format'
import { regionOf, type Locale } from './locale'

export type Block =
  | { kind: 'eyebrow'; text: string }
  | { kind: 'title'; text: string }
  | { kind: 'caption'; text: string }
  | { kind: 'commit'; message: string; sha: string; repo: string }
  | { kind: 'clock'; hours: number[]; peak: number; dial: string[] }
  | { kind: 'year'; year: number; days: number[]; months: string[] }
  | { kind: 'avatar'; url: string }
  | { kind: 'logo'; url: string }
  | { kind: 'badges'; items: { url: string; tier: number }[] }
  | { kind: 'months'; totals: number[]; peak: number; months: string[] }
  | { kind: 'ranking'; rows: { name: string; value?: string; image?: string }[] }
  | { kind: 'emblem'; archetype: ArchetypeId }

export type Slide = { id: string; palette: PaletteId; blocks: Block[] }

type Scene = { wrapped: Wrapped; copy: Copy; format: Format }

const TOP_ORGS = 5
const SHELF = 6
const KNOWN_PROJECT = 50
const DOMINANT = 0.6

const sentences = (...parts: string[]) => parts.reduce((text, part) => (text.endsWith('。') ? text + part : `${text} ${part}`))

const shortName = (repo: string) => (repo.split('/')[1] ?? repo).replace(/^-+/, '')

const introSlide = ({ wrapped, copy, format }: Scene): Slide => {
  const { user, totals, year } = wrapped
  const hidden = totals.privateShare > 0 ? format.percent(totals.privateShare) : null
  return {
    id: 'intro',
    palette: 'violet',
    blocks: [
      { kind: 'avatar', url: user.avatarUrl },
      { kind: 'eyebrow', text: `@${user.login}` },
      { kind: 'title', text: copy.intro.title(firstName(user.name), year) },
      { kind: 'caption', text: copy.intro.line(format.count(totals.contributions), hidden) },
    ],
  }
}

const firstSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { firstCommit: first, year } = wrapped
  if (!first) return []
  const started = wrapped.calendar.days.findIndex((count) => count > 0)
  const earlier = started >= 0 && started < localDay(first.at, first.offset, year)
  return [
    {
      id: 'first-commit',
      palette: 'ember',
      blocks: [
        { kind: 'eyebrow', text: localHour(first.at, first.offset) < 6 ? copy.first.early : copy.first.usual },
        { kind: 'title', text: copy.first.title(format.day(first.at, first.offset), format.time(first.at, first.offset)) },
        { kind: 'commit', message: first.message, sha: first.sha.slice(0, 7), repo: first.repo },
        { kind: 'caption', text: earlier ? copy.first.since(year, format.day(Date.UTC(year, 0, 1 + started), 0)) : copy.first.caption(year) },
      ],
    },
  ]
}

const yearSlide = ({ wrapped, copy, format }: Scene): Slide => {
  const { calendar, year } = wrapped
  return {
    id: 'year',
    palette: 'moss',
    blocks: [
      { kind: 'eyebrow', text: copy.year.eyebrow },
      { kind: 'title', text: copy.year.title(format.count(calendar.activeDays)) },
      { kind: 'year', year, days: calendar.days, months: format.monthsShort },
      { kind: 'caption', text: copy.year.caption(format.dayOfYear(year, calendar.bestDay.index), format.count(calendar.bestDay.count)) },
    ],
  }
}

const streakSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { calendar, year } = wrapped
  if (calendar.longestStreak < 3) return []
  const from = format.dayOfYear(year, calendar.streakStart)
  const to = format.dayOfYear(year, calendar.streakStart + calendar.longestStreak - 1)
  return [
    {
      id: 'streak',
      palette: 'ember',
      blocks: [
        { kind: 'eyebrow', text: copy.streak.eyebrow },
        { kind: 'title', text: copy.streak.title(format.count(calendar.longestStreak)) },
        { kind: 'caption', text: copy.streak.caption(from, to) },
      ],
    },
  ]
}

const monthSlide = ({ wrapped, copy, format }: Scene): Slide => {
  const totals = monthTotals(wrapped.year, wrapped.calendar.days)
  const most = Math.max(...totals)
  const peak = totals.indexOf(most)
  const others = Math.max(1, totals.filter((value) => value > 0).length - 1)
  const typical = Math.round((totals.reduce((sum, value) => sum + value, 0) - most) / others)
  const month = format.month(peak)
  return {
    id: 'month',
    palette: 'coral',
    blocks: [
      { kind: 'eyebrow', text: copy.month.eyebrow },
      { kind: 'title', text: copy.month.title(capitalised(month)) },
      { kind: 'months', totals, peak, months: format.monthsNarrow },
      { kind: 'caption', text: copy.month.caption(format.count(most), month, format.count(typical)) },
    ],
  }
}

const clockSlide = ({ wrapped, copy, format }: Scene): Slide => {
  const { clock, calendar } = wrapped
  const line =
    clock.nightShare >= 0.25
      ? copy.clock.night(format.percent(clock.nightShare))
      : clock.weekendShare >= 0.3
        ? copy.clock.weekend(format.percent(clock.weekendShare))
        : copy.clock.steady(format.count(calendar.activeDays))
  return {
    id: 'clock',
    palette: 'tide',
    blocks: [
      { kind: 'eyebrow', text: copy.clock.eyebrow },
      { kind: 'title', text: copy.clock.title(format.hour(clock.peakHour)) },
      { kind: 'clock', hours: clock.hours, peak: clock.peakHour, dial: format.dial },
      { kind: 'caption', text: line },
    ],
  }
}

const languageSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { top, count } = wrapped.languages
  const [first] = top
  if (!first) return []
  const dominant = first.share >= DOMINANT
  return [
    {
      id: 'languages',
      palette: 'orchid',
      blocks: [
        { kind: 'eyebrow', text: copy.languages.eyebrow },
        { kind: 'title', text: dominant ? copy.languages.dominant(first.name) : copy.languages.many(format.count(count)) },
        { kind: 'ranking', rows: top.map((language) => ({ name: language.name, value: format.percent(language.share) })) },
        {
          kind: 'caption',
          text: dominant
            ? copy.languages.dominantLine(format.percent(first.share), first.name, format.count(count - 1))
            : copy.languages.manyLine(format.count(count)),
        },
      ],
    },
  ]
}

const repoSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { topRepos, totals } = wrapped
  const [first] = topRepos
  if (!first) return []
  return [
    {
      id: 'repos',
      palette: 'tide',
      blocks: [
        { kind: 'eyebrow', text: copy.repos.eyebrow },
        { kind: 'title', text: copy.repos.title(shortName(first.name)) },
        { kind: 'ranking', rows: topRepos.map((repo) => ({ name: shortName(repo.name), value: format.count(repo.commits) })) },
        { kind: 'caption', text: copy.repos.caption(format.count(first.commits), first.name, format.count(totals.repos)) },
      ],
    },
  ]
}

const trailSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { totals } = wrapped
  const amounts: Record<TrailKind, number> = { issues: totals.issues, pulls: totals.pullRequests, reviews: totals.reviews }
  const rows = (Object.keys(amounts) as TrailKind[])
    .map((kind) => ({ kind, amount: amounts[kind] }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const [first] = rows
  if (!first || rows.length < 2) return []
  return [
    {
      id: 'trail',
      palette: 'ice',
      blocks: [
        { kind: 'eyebrow', text: copy.trail.eyebrow },
        { kind: 'title', text: copy.trail.title(format.count(first.amount), first.kind) },
        { kind: 'ranking', rows: rows.map((row) => ({ name: copy.trail.rows[row.kind], value: format.count(row.amount) })) },
        { kind: 'caption', text: copy.trail.caption },
      ],
    },
  ]
}

const orgSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { orgs } = wrapped
  const [first] = orgs
  if (!first) return []
  return [
    {
      id: 'orgs',
      palette: 'violet',
      blocks: [
        { kind: 'eyebrow', text: copy.orgs.eyebrow },
        { kind: 'title', text: orgs.length === 1 ? copy.orgs.single(first.name) : copy.orgs.many(format.count(orgs.length)) },
        { kind: 'ranking', rows: orgs.slice(0, TOP_ORGS).map((org) => ({ name: org.name, image: org.avatarUrl })) },
        { kind: 'caption', text: copy.orgs.caption(first.name) },
      ],
    },
  ]
}

const externalSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { external } = wrapped
  const { top } = external
  if (!top || top.stars < KNOWN_PROJECT) return []
  const reach = external.repos > 1 ? copy.external.many(format.count(external.pulls), format.count(external.repos)) : copy.external.one(top.pulls)
  return [
    {
      id: 'external',
      palette: 'moss',
      blocks: [
        { kind: 'eyebrow', text: copy.external.eyebrow },
        { kind: 'logo', url: top.avatarUrl },
        { kind: 'title', text: copy.external.title(shortName(top.name)) },
        { kind: 'caption', text: sentences(copy.external.caption(format.count(top.stars), top.name), reach) },
      ],
    },
  ]
}

const starSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { stars, year } = wrapped
  if (stars.total === 0) return []
  const lead = stars.top ? [copy.stars.lead(shortName(stars.top.name), format.count(stars.top.stars))] : []
  return [
    {
      id: 'stars',
      palette: 'coral',
      blocks: [
        { kind: 'eyebrow', text: copy.stars.eyebrow },
        { kind: 'title', text: stars.gained > 0 ? copy.stars.gained(format.count(stars.gained), year) : copy.stars.total(format.count(stars.total)) },
        { kind: 'caption', text: sentences(copy.stars.caption(format.count(stars.total)), ...lead) },
      ],
    },
  ]
}

const achievementSlides = ({ wrapped, copy, format }: Scene): Slide[] => {
  const { achievements } = wrapped
  if (achievements.length === 0) return []
  const shelf = achievements.slice(0, SHELF)
  const best = [...achievements].sort((a, b) => b.tier - a.tier)[0]
  const names = copy.achievements.shelf(format.list(shelf.map((badge) => badge.name)))
  return [
    {
      id: 'achievements',
      palette: 'gold',
      blocks: [
        { kind: 'eyebrow', text: copy.achievements.eyebrow },
        { kind: 'title', text: copy.achievements.title(achievements.length) },
        { kind: 'badges', items: shelf.map((badge) => ({ url: badge.imageUrl, tier: badge.tier })) },
        { kind: 'caption', text: best && best.tier > 1 ? sentences(names, copy.achievements.highest(best.name, best.tier)) : names },
      ],
    },
  ]
}

const archetypeLine = ({ wrapped, copy, format }: Scene): string => {
  const { totals, topRepo, clock, calendar, archetype } = wrapped
  const lines: Record<ArchetypeId, () => string> = {
    starter: () => copy.archetype.starter(format.count(totals.repos), format.percent(topRepo?.share ?? 0)),
    finisher: () => copy.archetype.finisher(format.percent(topRepo?.share ?? 0), topRepo?.name ?? ''),
    night: () => copy.archetype.night(format.percent(clock.nightShare)),
    weekender: () => copy.archetype.weekender(format.percent(clock.weekendShare)),
    reviewer: () => copy.archetype.reviewer(format.count(totals.reviews)),
    gardener: () => copy.archetype.gardener(format.count(calendar.activeDays)),
  }
  return lines[archetype.id]()
}

const archetypeSlide = (scene: Scene): Slide => ({
  id: 'archetype',
  palette: 'rose',
  blocks: [
    { kind: 'eyebrow', text: scene.copy.archetype.eyebrow },
    { kind: 'title', text: scene.copy.archetype.titles[scene.wrapped.archetype.id] },
    { kind: 'emblem', archetype: scene.wrapped.archetype.id },
    { kind: 'caption', text: archetypeLine(scene) },
  ],
})

export const buildSlides = (wrapped: Wrapped, locale: Locale): Slide[] => {
  const scene: Scene = { wrapped, copy: COPY[locale], format: createFormat(locale, regionOf(locale)) }
  return [
    introSlide(scene),
    ...firstSlides(scene),
    yearSlide(scene),
    ...streakSlides(scene),
    monthSlide(scene),
    clockSlide(scene),
    ...languageSlides(scene),
    ...repoSlides(scene),
    ...trailSlides(scene),
    ...orgSlides(scene),
    ...externalSlides(scene),
    ...starSlides(scene),
    ...achievementSlides(scene),
    archetypeSlide(scene),
  ]
}

export const thanksSlide = (locale: Locale, own: boolean): Slide => {
  const { thanks } = COPY[locale]
  return {
    id: 'thanks',
    palette: 'violet',
    blocks: [
      { kind: 'eyebrow', text: thanks.eyebrow },
      { kind: 'title', text: thanks.title },
      { kind: 'caption', text: own ? thanks.own : thanks.visitor },
    ],
  }
}

export const slideImages = (wrapped: Wrapped): string[] => [
  wrapped.user.avatarUrl,
  ...(wrapped.external.top ? [wrapped.external.top.avatarUrl] : []),
  ...wrapped.achievements.slice(0, SHELF).map((badge) => badge.imageUrl),
  ...wrapped.orgs.slice(0, TOP_ORGS).map((org) => org.avatarUrl),
]

export const slideText = (slide: Slide): string =>
  slide.blocks
    .map((block) => ('text' in block ? block.text : block.kind === 'commit' ? block.message : ''))
    .filter(Boolean)
    .join('. ')
