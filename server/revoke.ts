import { setting } from './oauth.js'
import { REVOKE_TIMEOUT, within } from './timeout.js'

export const revokeToken = async (token: string, fetcher: typeof fetch = globalThis.fetch): Promise<void> => {
  try {
    const id = setting('GITHUB_CLIENT_ID')
    const secret = setting('GITHUB_CLIENT_SECRET')
    await fetcher(`https://api.github.com/applications/${id}/token`, {
      method: 'DELETE',
      headers: {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'content-type': 'application/json',
        authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      },
      body: JSON.stringify({ access_token: token }),
      signal: within(REVOKE_TIMEOUT),
    })
  } catch {
    return
  }
}
