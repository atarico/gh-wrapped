import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildWrapped } from './insights.js'
import type { Commit, OffsetSample, Profile } from './types.js'

const profile = (overrides: Partial<Profile> = {}): Profile => ({
  id: 'u1',
  login: 'ada',
  name: 'Ada',
  avatarUrl: 'https://example.test/a.png',
  pullRequests: 4,
  reviews: 2,
  issues: 1,
  newRepos: 1,
  contributions: 100,
  privateContributions: 25,
  days: [0, 1, 1, 0, 1, 1, 1, 0],
  orgs: [],
  repos: [],
  ...overrides,
})

const commit = (iso: string, overrides: Partial<Commit> = {}): Commit => ({
  repo: 'ada/one',
  sha: iso,
  message: 'feat: something',
  at: Date.parse(iso),
  additions: 1,
  deletions: 1,
  ...overrides,
})

const build = (commits: Commit[], samples: OffsetSample[] = [], extra: Partial<Profile> = {}, year = 2026) =>
  buildWrapped({
    year,
    profile: profile(extra),
    stars: { total: 0, gained: 0, top: null },
    external: { pulls: 0, repos: 0, top: null },
    achievements: [],
    commits,
    samples,
    now: () => new Date('2027-01-05T00:00:00Z'),
  })

test('keeps a commit that is in the year only by the local offset', () => {
  const late = commit('2025-12-31T23:30:00Z')
  const wrapped = build([late], [{ at: late.at, offset: 60 }])
  assert.equal(wrapped.totals.commits, 1)
  assert.equal(wrapped.firstCommit?.offset, 60)
  assert.equal(wrapped.clock.hours[0], 1)
})

test('drops a commit that leaves the year by the local offset', () => {
  const late = commit('2026-12-31T23:30:00Z')
  const wrapped = build([late], [{ at: late.at, offset: 60 }])
  assert.equal(wrapped.totals.commits, 0)
  assert.equal(wrapped.firstCommit, null)
})

test('reads every commit as UTC without offset samples', () => {
  const wrapped = build([commit('2025-12-31T23:30:00Z'), commit('2026-12-31T23:30:00Z')])
  assert.equal(wrapped.totals.commits, 1)
  assert.equal(wrapped.clock.hours[23], 1)
  assert.deepEqual(wrapped.offsets, [])
})

test('first commit skips merge commits but falls back to the first one', () => {
  const merge = commit('2026-02-01T10:00:00Z', { message: 'Merge pull request #1 from a/b' })
  const real = commit('2026-02-02T10:00:00Z', { message: 'fix: real work' })
  assert.equal(build([real, merge]).firstCommit?.message, 'fix: real work')
  assert.equal(build([merge]).firstCommit?.message, 'Merge pull request #1 from a/b')
})

test('computes the longest streak and where it starts', () => {
  const { calendar } = build([])
  assert.equal(calendar.longestStreak, 3)
  assert.equal(calendar.streakStart, 4)
  assert.equal(calendar.activeDays, 5)
  assert.deepEqual(calendar.bestDay, { index: 1, count: 1 })
})

test('weights languages by the commits made in each repository', () => {
  const repos = [
    { name: 'ada/one', commits: 3, createdAt: '2020-01-01T00:00:00Z', languages: [{ name: 'TypeScript', size: 100 }] },
    { name: 'ada/two', commits: 1, createdAt: '2020-01-01T00:00:00Z', languages: [{ name: 'Go', size: 50 }, { name: 'C', size: 50 }] },
  ]
  const commits = [
    ...[1, 2, 3].map((day) => commit(`2026-03-0${day}T10:00:00Z`)),
    commit('2026-03-04T10:00:00Z', { repo: 'ada/two' }),
  ]
  const { languages, topRepo, topRepos } = build(commits, [], { repos })
  assert.deepEqual(languages, {
    top: [
      { name: 'TypeScript', share: 0.75 },
      { name: 'Go', share: 0.125 },
      { name: 'C', share: 0.125 },
    ],
    count: 3,
  })
  assert.deepEqual(topRepo, { name: 'ada/one', commits: 3, share: 0.75 })
  assert.deepEqual(topRepos, [{ name: 'ada/one', commits: 3 }, { name: 'ada/two', commits: 1 }])
})

test('has a peak hour of zero and empty shares with no commits', () => {
  const { clock, topRepo, totals } = build([])
  assert.equal(clock.peakHour, 0)
  assert.equal(clock.nightShare, 0)
  assert.equal(clock.weekendShare, 0)
  assert.equal(topRepo, null)
  assert.equal(totals.privateShare, 0.25)
})

test('counts night and weekend commits in local time', () => {
  const night = commit('2026-03-07T23:00:00Z')
  const wrapped = build([night, commit('2026-03-09T12:00:00Z')], [{ at: night.at, offset: -60 }])
  assert.equal(wrapped.clock.nightShare, 0.5)
  assert.equal(wrapped.clock.weekendShare, 0.5)
  assert.equal(wrapped.clock.peakHour, 11)
})

test('stamps the generation time from the injected clock', () => {
  assert.equal(build([]).generatedAt, '2027-01-05T00:00:00.000Z')
})
