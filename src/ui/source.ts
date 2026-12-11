import type { Wrapped } from '../wrapped/types'

type Fetcher = (url: string) => Promise<Response>

export const storyFrom = async (url: string, get: Fetcher = fetch): Promise<Wrapped | null> => {
  try {
    const response = await get(url)
    const typed = response.headers.get('content-type')?.includes('json')
    return response.ok && typed ? ((await response.json()) as Wrapped) : null
  } catch {
    return null
  }
}
