import { AVATAR_TIMEOUT, within } from './timeout.js'

const ORIGIN = 'https://avatars.githubusercontent.com'
const SIZE = '&s=144'
const PLACEHOLDER = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#30363d"/></svg>').toString('base64')}`

const allowed = (value: string): boolean => {
  try {
    return new URL(value).origin === ORIGIN
  } catch {
    return false
  }
}

export const embeddedAvatar = async (avatarUrl: string, fetcher: typeof fetch = globalThis.fetch): Promise<string> => {
  const url = `${avatarUrl}${SIZE}`
  if (!allowed(url)) return PLACEHOLDER
  try {
    const response = await fetcher(url, { signal: within(AVATAR_TIMEOUT) })
    if (!response.ok || (response.url && !allowed(response.url))) return PLACEHOLDER
    const type = response.headers.get('content-type') ?? 'image/jpeg'
    if (!type.startsWith('image/')) return PLACEHOLDER
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
  } catch {
    return PLACEHOLDER
  }
}
