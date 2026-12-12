import { clearCookie, readCookie, setCookie } from '../../server/cookies.js'
import { cookieFor, intentOfState } from '../../server/forget.js'
import { STATE_COOKIE, TOKEN_SECONDS, exchangeCode } from '../../server/oauth.js'

const home = (request: Request, params: Record<string, string>, cookies: string[]): Response => {
  const url = new URL('/', request.url)
  url.search = new URLSearchParams(params).toString()
  const headers = new Headers({ location: url.toString(), 'cache-control': 'no-store' })
  cookies.forEach((cookie) => headers.append('set-cookie', cookie))
  return new Response(null, { status: 302, headers })
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const state = params.get('state')
  const code = params.get('code')
  const expected = readCookie(request, STATE_COOKIE)
  const lang = state?.split('.')[1] ?? 'en'
  const cleared = [clearCookie(STATE_COOKIE)]
  if (!state || !code || state !== expected) return home(request, { failed: '1', lang }, cleared)

  const token = await exchangeCode(request, code).catch(() => null)
  if (!token) return home(request, { failed: '1', lang }, cleared)
  const intent = intentOfState(state)
  return home(request, { [intent]: '1', lang }, [...cleared, setCookie(cookieFor(intent), token, TOKEN_SECONDS)])
}
