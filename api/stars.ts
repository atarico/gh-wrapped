import { STARS_TIMEOUT, within } from '../server/timeout.js'
import { REPOSITORY } from '../src/project.js'

const KNOWN = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400'
const UNKNOWN = 'public, max-age=0, s-maxage=60'

const count = async (): Promise<number | null> => {
  const response = await fetch(REPOSITORY.api, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'gh-wrapped' }, signal: within(STARS_TIMEOUT) })
  if (!response.ok) return null
  const { stargazers_count: stars } = (await response.json()) as { stargazers_count?: number }
  return stars ?? null
}

export async function GET(): Promise<Response> {
  const stars = await count().catch(() => null)
  return new Response(JSON.stringify({ stars }), {
    headers: { 'content-type': 'application/json', 'cache-control': stars === null ? UNKNOWN : KNOWN },
  })
}
