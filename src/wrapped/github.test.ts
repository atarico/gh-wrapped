import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGraph, fetchCommits, fetchProfile, withRetry, type Graph } from './github.js'
import { retrying, type Failure } from './http.js'

type Reply = Response | Error

const scripted = (...replies: Reply[]) => {
  const calls: RequestInit[] = []
  const fetcher = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    calls.push(init ?? {})
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)]
    if (reply instanceof Error) throw reply
    return reply!.clone()
  }) as typeof fetch
  return { fetcher, calls }
}

const ok = (data: unknown) => Response.json({ data })

const clock = () => {
  const slept: number[] = []
  let time = 0
  return { slept, now: () => time, sleep: async (ms: number) => void (time += ms, slept.push(ms)) }
}

const failure = async (run: () => Promise<unknown>) => (await run().then(() => assert.fail('expected a failure'), (error: Failure) => error))

test('returns the data on success, even next to errors', async () => {
  const { fetcher, calls } = scripted(Response.json({ data: { a: 1 }, errors: [{ message: 'partial' }] }))
  assert.deepEqual(await createGraph('t', fetcher)('q', { x: 1 }), { a: 1 })
  assert.ok(calls[0]?.signal instanceof AbortSignal)
  assert.equal(calls[0]?.body, JSON.stringify({ query: 'q', variables: { x: 1 } }))
})

test('reports the graphql errors when the response has no data', async () => {
  const { fetcher } = scripted(Response.json({ errors: [{ message: 'one' }, { message: 'two' }] }))
  assert.equal((await failure(() => createGraph('t', fetcher)('q', {}))).message, 'one; two')
  const empty = scripted(Response.json({}))
  assert.equal((await failure(() => createGraph('t', empty.fetcher)('q', {}))).message, 'GitHub 200')
})

test('keeps the status of an html error page', async () => {
  const { fetcher } = scripted(new Response('<html>Bad gateway</html>', { status: 502 }))
  const error = await failure(() => createGraph('t', fetcher)('q', {}))
  assert.equal(error.message, 'GitHub 502')
  assert.equal(error.status, 502)
})

test('keeps the message github sends with a rate limit', async () => {
  const { fetcher } = scripted(Response.json({ message: 'API rate limit exceeded' }, { status: 403, headers: { 'retry-after': '7' } }))
  const error = await failure(() => createGraph('t', fetcher)('q', {}))
  assert.equal(error.message, 'GitHub 403: API rate limit exceeded')
  assert.equal(error.waitMs, 7000)
})

test('reads the wait from the rate limit reset header', async () => {
  const { fetcher } = scripted(new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '130' } }))
  assert.equal((await failure(() => createGraph('t', fetcher, () => 100_000)('q', {}))).waitMs, 30_000)
})

test('turns a thrown fetch into a status zero failure', async () => {
  const { fetcher } = scripted(new TypeError('fetch failed'))
  const error = await failure(() => createGraph('t', fetcher)('q', {}))
  assert.equal(error.status, 0)
  assert.equal(error.message, 'fetch failed')
})

test('retries a 503 and then succeeds', async () => {
  const { fetcher, calls } = scripted(new Response('', { status: 503 }), ok({ v: 1 }))
  const time = clock()
  assert.deepEqual(await withRetry(createGraph('t', fetcher), time)('q', {}), { v: 1 })
  assert.equal(calls.length, 2)
  assert.deepEqual(time.slept, [500])
})

test('retries network errors and gateway errors at most twice', async () => {
  const { fetcher, calls } = scripted(new TypeError('fetch failed'), new Response('', { status: 504 }), new Response('', { status: 502 }), ok({}))
  const time = clock()
  assert.equal((await failure(() => withRetry(createGraph('t', fetcher), time)('q', {}))).status, 502)
  assert.equal(calls.length, 3)
  assert.deepEqual(time.slept, [500, 1000])
})

test('honors retry-after within the budget', async () => {
  const { fetcher } = scripted(new Response('', { status: 429, headers: { 'retry-after': '5' } }), ok({ v: 2 }))
  const time = clock()
  assert.deepEqual(await withRetry(createGraph('t', fetcher), time)('q', {}), { v: 2 })
  assert.deepEqual(time.slept, [5000])
})

test('gives up when the wait would pass the budget', async () => {
  const { fetcher, calls } = scripted(new Response('', { status: 403, headers: { 'retry-after': '120' } }), ok({}))
  const time = clock()
  assert.equal((await failure(() => withRetry(createGraph('t', fetcher), { ...time, budgetMs: 60_000 })('q', {}))).status, 403)
  assert.equal(calls.length, 1)
  assert.deepEqual(time.slept, [])
})

test('never retries client errors or a 403 without a wait', async () => {
  for (const status of [401, 404, 403]) {
    const { fetcher, calls } = scripted(new Response('', { status }), ok({}))
    await failure(() => withRetry(createGraph('t', fetcher), clock())('q', {}))
    assert.equal(calls.length, 1, `status ${status}`)
  }
})

test('never retries a response that is ok but has no data', async () => {
  const { fetcher, calls } = scripted(Response.json({ errors: [{ message: 'bad query' }] }), ok({}))
  await failure(() => withRetry(createGraph('t', fetcher), clock())('q', {}))
  assert.equal(calls.length, 1)
})

const history = (hasNextPage: boolean) => ({
  repository: {
    defaultBranchRef: {
      target: {
        history: {
          pageInfo: { hasNextPage, endCursor: hasNextPage ? 'next' : null },
          nodes: [{ oid: 'abc', messageHeadline: 'work', authoredDate: '2026-01-02T03:04:05Z', additions: 2, deletions: 1 }],
        },
      },
    },
  },
})

test('reads every history page of a normal repository', async () => {
  let pages = 0
  const graph = (async () => history(++pages < 3)) as Graph
  const commits = await fetchCommits(graph, 'a/b', 'u1', { since: 's', until: 'u' })
  assert.equal(commits.length, 3)
  assert.deepEqual(commits[0], { repo: 'a/b', sha: 'abc', message: 'work', at: Date.parse('2026-01-02T03:04:05Z'), additions: 2, deletions: 1 })
})

test('keeps the calendar days up to the injected today', async () => {
  const days = ['2026-03-01', '2026-03-02', '2026-03-03'].map((date, index) => ({ date, contributionCount: index + 1 }))
  const graph = (async () => ({
    user: {
      id: 'u1',
      login: 'ada',
      name: null,
      avatarUrl: 'a',
      contributionsCollection: {
        totalPullRequestContributions: 0,
        totalPullRequestReviewContributions: 0,
        totalIssueContributions: 0,
        totalRepositoryContributions: 0,
        restrictedContributionsCount: 0,
        contributionCalendar: { totalContributions: 6, weeks: [{ contributionDays: days }] },
        pullRequestContributionsByRepository: [],
        issueContributionsByRepository: [],
        pullRequestReviewContributionsByRepository: [],
        commitContributionsByRepository: [],
      },
    },
  })) as Graph
  const profile = await fetchProfile(graph, 'ada', 2026, () => new Date('2026-03-02T12:00:00Z'))
  assert.deepEqual(profile.days, [1, 2])
  assert.equal(profile.name, 'ada')
})

test('reads every page of a repository history', async () => {
  const pages = 31
  const fake = (async (_query: string, variables: Record<string, unknown>) => {
    const page = variables.after === null ? 0 : Number(variables.after)
    const nodes = Array.from({ length: 100 }, (_, index) => ({ oid: `${page}-${index}`, messageHeadline: 'm', authoredDate: '2026-03-01T10:00:00Z', additions: 1, deletions: 0 }))
    return { repository: { defaultBranchRef: { target: { history: { nodes, pageInfo: { hasNextPage: page + 1 < pages, endCursor: String(page + 1) } } } } } }
  }) as Parameters<typeof fetchCommits>[0]
  const commits = await fetchCommits(fake, 'o/r', 'id', { since: '2026-01-01T00:00:00Z', until: '2027-01-01T00:00:00Z' } as unknown as Parameters<typeof fetchCommits>[3])
  assert.equal(commits.length, 3100)
})

test('stops retrying once the run deadline would pass', async () => {
  let calls = 0
  const attempt = async () => {
    calls++
    throw Object.assign(new Error('GitHub 503'), { status: 503 })
  }
  const clock = { at: 1_000 }
  const options = { now: () => clock.at, sleep: async (ms: number) => void (clock.at += ms), deadline: 1_100 }
  await assert.rejects(retrying(attempt, options))
  assert.equal(calls, 1)
})
