import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateWrapped, type Sources } from './generate.js'
import { sampleOffsets } from './patches.js'
import type { Graph } from './github.js'
import type { Commit, Profile } from './types.js'

const profile: Profile = {
  id: 'u1',
  login: 'ada',
  name: 'Ada',
  avatarUrl: 'a',
  pullRequests: 0,
  reviews: 0,
  issues: 0,
  newRepos: 0,
  contributions: 10,
  privateContributions: 0,
  days: [1, 1],
  orgs: [],
  repos: ['ada/one', 'ada/two', 'ada/three'].map((name) => ({ name, commits: 1, createdAt: '2020-01-01T00:00:00Z', languages: [] })),
}

const commitFor = (repo: string, index: number): Commit => ({ repo, sha: `${repo.slice(4)}${index}`, message: 'work', at: Date.parse('2026-05-05T10:00:00Z') + index * 1000, additions: 1, deletions: 0 })

const fakeSources = (overrides: Partial<Sources> = {}): Sources => ({
  graph: () => (async () => ({})) as Graph,
  profile: async () => profile,
  stars: async () => ({ total: 0, gained: 0, top: null }),
  external: async () => ({ pulls: 0, repos: 0, top: null }),
  commits: async (_graph, repo) => [commitFor(repo, 0), commitFor(repo, 1)],
  achievements: async () => [],
  offsets: async () => [],
  now: () => new Date('2027-01-05T00:00:00Z'),
  ...overrides,
})

test('reports the stages in order and builds the wrapped from the sources', async () => {
  const events: string[] = []
  const { wrapped, commits, repos, samples } = await generateWrapped('token', 'ada', 2026, (stage, done, total) => events.push(`${stage} ${done}/${total}`), fakeSources())
  assert.deepEqual(events.slice(0, 8), ['profile 0/1', 'stars 0/1', 'external 0/1', 'achievements 0/1', 'profile 1/1', 'stars 1/1', 'external 1/1', 'achievements 1/1'])
  assert.deepEqual(events.slice(8), ['commits 0/3', 'commits 1/3', 'commits 2/3', 'commits 3/3', 'offsets 0/1', 'offsets 1/1'])
  assert.deepEqual({ commits, repos, samples }, { commits: 6, repos: 3, samples: 0 })
  assert.equal(wrapped.generatedAt, '2027-01-05T00:00:00.000Z')
  assert.equal(wrapped.totals.commits, 6)
})

test('hands the token to the graph factory and the window to the commit source', async () => {
  const seen: unknown[] = []
  await generateWrapped('secret', 'ada', 2026, undefined, fakeSources({
    graph: (token) => (seen.push(token), (async () => ({})) as Graph),
    commits: async (_graph, repo, author, window) => (seen.push([repo, author, window]), []),
  }))
  assert.equal(seen[0], 'secret')
  assert.deepEqual(seen[1], ['ada/one', 'u1', { since: '2025-12-31T12:00:00.000Z', until: '2027-01-01T12:00:00.000Z' }])
})

test('survives a repository, the achievements and the offsets failing', async () => {
  const { commits, samples } = await generateWrapped('t', 'ada', 2026, undefined, fakeSources({
    commits: async (_graph, repo) => {
      if (repo === 'ada/two') throw new Error('boom')
      return [commitFor(repo, 0)]
    },
    achievements: async () => {
      throw new Error('scrape failed')
    },
    offsets: async () => {
      throw new Error('patches failed')
    },
  }))
  assert.deepEqual({ commits, samples }, { commits: 2, samples: 0 })
})

test('one failing patch keeps the other offset samples', async () => {
  const fetcher = (async (input: RequestInfo | URL) => {
    if (String(input).includes('one0')) throw new TypeError('fetch failed')
    return new Response('Date: Mon, 1 Jan 2026 10:00:00 +0100\n')
  }) as typeof fetch
  const { samples, wrapped } = await generateWrapped('t', 'ada', 2026, undefined, fakeSources({ offsets: (commits, count) => sampleOffsets(commits, count, fetcher) }))
  assert.equal(samples, 5)
  assert.deepEqual(wrapped.offsets, [60])
})

test('fails when the profile cannot be read', async () => {
  await assert.rejects(generateWrapped('t', 'ada', 2026, undefined, fakeSources({ profile: async () => { throw new Error('No GitHub user named ada') } })), /No GitHub user/)
})
