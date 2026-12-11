import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleOffsets } from './patches.js'
import type { Commit } from './types.js'

const commits: Commit[] = [0, 1, 2, 3].map((index) => ({ repo: 'a/b', sha: `s${index}`, message: 'work', at: index * 1000, additions: 0, deletions: 0 }))

const patch = (tz: string) => new Response(`From x\nDate: Mon, 1 Jan 2026 10:00:00 ${tz}\n`)

const fetcherFor = (answer: (sha: string) => Response | Error): typeof fetch =>
  (async (input: RequestInfo | URL) => {
    const result = answer(/commit\/(\w+)\.patch/.exec(String(input))?.[1] ?? '')
    if (result instanceof Error) throw result
    return result
  }) as typeof fetch

test('keeps the other samples when one patch fetch throws', async () => {
  const fetcher = fetcherFor((sha) => (sha === 's1' ? new TypeError('fetch failed') : patch('+0100')))
  const samples = await sampleOffsets(commits, 4, fetcher)
  assert.deepEqual(samples, [
    { at: 0, offset: 60 },
    { at: 2000, offset: 60 },
    { at: 3000, offset: 60 },
  ])
})

test('keeps the other samples when one patch has no date or a failing status', async () => {
  const fetcher = fetcherFor((sha) => (sha === 's0' ? new Response('', { status: 404 }) : sha === 's1' ? new Response('nothing') : patch('-0300')))
  assert.deepEqual((await sampleOffsets(commits, 4, fetcher)).map((sample) => sample.offset), [-180, -180])
})

test('asks for the patch head with a timeout signal and skips merge commits', async () => {
  const seen: { url: string; signal: unknown }[] = []
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seen.push({ url: String(input), signal: init?.signal })
    return patch('+0000')
  }) as typeof fetch
  await sampleOffsets([...commits, { ...commits[0]!, sha: 'merged', message: 'Merge pull request #9 from a/b' }], 10, fetcher)
  assert.equal(seen.length, 4)
  assert.ok(seen.every(({ url, signal }) => url.startsWith('https://github.com/a/b/commit/s') && signal instanceof AbortSignal))
})
