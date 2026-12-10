export const STATE_COOKIE = 'gh_wrapped_state'
export const TOKEN_COOKIE = 'gh_wrapped_token'
export const STATE_SECONDS = 600
export const TOKEN_SECONDS = 600

const AUTHORIZE = 'https://github.com/login/oauth/authorize'
const EXCHANGE = 'https://github.com/login/oauth/access_token'

const setting = (name: string): string => {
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

export const exchangeCode = async (request: Request, code: string): Promise<string | null> => {
  const response = await fetch(EXCHANGE, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: setting('GITHUB_CLIENT_ID'),
      client_secret: setting('GITHUB_CLIENT_SECRET'),
      code,
      redirect_uri: callbackOf(request),
    }),
  })
  const payload = (await response.json()) as { access_token?: string }
  return payload.access_token ?? null
}
