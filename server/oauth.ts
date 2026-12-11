import { EXCHANGE_TIMEOUT, within } from './timeout.js'

export const STATE_COOKIE = 'gh_wrapped_state'
export const TOKEN_COOKIE = 'gh_wrapped_token'
export const STATE_SECONDS = 600
export const TOKEN_SECONDS = 600

const AUTHORIZE = 'https://github.com/login/oauth/authorize'
const EXCHANGE = 'https://github.com/login/oauth/access_token'

export const setting = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

const callbackOf = (request: Request) => new URL('/api/auth/callback', request.url).toString()

export const authorizeUrl = (request: Request, state: string): string => {
  const url = new URL(AUTHORIZE)
  url.search = new URLSearchParams({ client_id: setting('GITHUB_CLIENT_ID'), redirect_uri: callbackOf(request), state }).toString()
  return url.toString()
}

export const tokenFrom = (payload: { access_token?: string; scope?: string }): string | null => {
  if (payload.scope) return null
  return payload.access_token ?? null
}

export const exchangeCode = async (request: Request, code: string, fetcher: typeof fetch = globalThis.fetch): Promise<string | null> => {
  const response = await fetcher(EXCHANGE, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: setting('GITHUB_CLIENT_ID'),
      client_secret: setting('GITHUB_CLIENT_SECRET'),
      code,
      redirect_uri: callbackOf(request),
    }),
    signal: within(EXCHANGE_TIMEOUT),
  })
  return tokenFrom((await response.json()) as { access_token?: string; scope?: string })
}
