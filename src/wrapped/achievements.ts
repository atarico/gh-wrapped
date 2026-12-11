import { timedFetch, type Fetcher } from './http.js'
import type { Achievement } from './types.js'

const BADGE =
  /<a href="[^"]*achievement=([a-z0-9-]+)[^"]*"[^>]*><img src="([^"]+)"[^>]*alt="Achievement: ([^"]+)"[^>]*class="achievement-badge-sidebar"[^>]*\/>(?:<span[^>]*>x(\d+)<\/span>)?/g

export const fetchAchievements = async (login: string, fetcher: Fetcher = fetch): Promise<Achievement[]> => {
  const response = await timedFetch(`https://github.com/${login}?tab=achievements`, { headers: { 'user-agent': 'gitwrapped' } }, fetcher)
  if (!response.ok) return []
  const found = new Map<string, Achievement>()
  for (const [, id, imageUrl, name, tier] of (await response.text()).matchAll(BADGE)) {
    if (id && imageUrl && name && !found.has(id)) found.set(id, { id, name, imageUrl, tier: Number(tier ?? 1) })
  }
  return [...found.values()]
}
