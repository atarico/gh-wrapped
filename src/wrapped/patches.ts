import { timedFetch, type Fetcher } from './http.js'
import { authoredByHand, offsetFromHead, spread, withoutStrays } from './offsets.js'
import { pooled } from './pool.js'
import type { Commit, OffsetSample } from './types.js'

const HEAD_BYTES = 2048
const PARALLEL_PATCHES = 6

const readHead = async (url: string, fetcher: Fetcher): Promise<string> => {
  const response = await timedFetch(url, { headers: { range: `bytes=0-${HEAD_BYTES - 1}`, 'user-agent': 'gitwrapped' } }, fetcher)
  if (!response.ok || !response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  while (text.length < HEAD_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel().catch(() => undefined)
  return text
}

const offsetOf = async (commit: Commit, fetcher: Fetcher): Promise<OffsetSample | null> => {
  const head = await readHead(`https://github.com/${commit.repo}/commit/${commit.sha}.patch`, fetcher).catch(() => '')
  return offsetFromHead(head, commit.at)
}

export const sampleOffsets = async (commits: Commit[], count: number, fetcher: Fetcher = fetch): Promise<OffsetSample[]> => {
  const samples = await pooled(spread(authoredByHand(commits), count), PARALLEL_PATCHES, (commit) => offsetOf(commit, fetcher))
  return withoutStrays(samples.filter((sample): sample is OffsetSample => sample !== null))
}
